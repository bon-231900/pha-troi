import http from 'node:http';
import { URL } from 'node:url';
import { WebSocket, WebSocketServer } from 'ws';
import { SignConfig, WebcastEvent } from 'tiktok-live-connector';
import { TikTokConnectionWrapper, getGlobalConnectionCount } from './connectionWrapper.js';
import { EventNormalizer } from './eventNormalizer.js';
import { TikTokLiveSimulator } from './simulator.js';
import type {
  RawTikTokChatPayload,
  RawTikTokGiftPayload,
  RawTikTokLikePayload,
  RawTikTokSocialPayload,
  TikTokBridgeEvent,
} from './types.js';

interface CliConfig {
  port: number;
  room?: string;
  demo: boolean;
}

function parseCliArgs(argv: string[]): CliConfig {
  let port = Number(process.env.PORT || 8788);
  let room: string | undefined = process.env.TIKTOK_ROOM?.trim() || undefined;
  let demo = process.env.DEMO_MODE === '1' || process.env.DEMO_MODE === 'true';

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--demo' || arg === '-d') {
      demo = true;
    } else if ((arg === '--room' || arg === '-r') && argv[i + 1]) {
      room = argv[i + 1].replace(/^@/, '').trim();
      i += 1;
    } else if (arg.startsWith('--room=')) {
      room = arg.slice('--room='.length).replace(/^@/, '').trim();
    } else if ((arg === '--port' || arg === '-p') && argv[i + 1]) {
      const parsed = Number(argv[i + 1]);
      if (Number.isFinite(parsed) && parsed > 0) port = parsed;
      i += 1;
    } else if (arg.startsWith('--port=')) {
      const parsed = Number(arg.slice('--port='.length));
      if (Number.isFinite(parsed) && parsed > 0) port = parsed;
    }
  }

  return { port, room, demo };
}

class BridgeSessionManager {
  private readonly clients = new Set<WebSocket>();
  private wrapper: TikTokConnectionWrapper | null = null;
  private normalizer: EventNormalizer | null = null;
  private simulator: TikTokLiveSimulator | null = null;

  private activeMode: 'idle' | 'demo' | 'live' = 'idle';
  private activeRoom: string | undefined;
  private lastStatus: TikTokBridgeEvent = {
    type: 'status',
    connected: false,
    message: 'Bridge ready. Pass ?room=<username> or run with --demo.',
  };
  private latestViewerCount = 0;
  private latestTotalLikes = 0;

  public addClient(ws: WebSocket): void {
    this.clients.add(ws);
    this.sendToClient(ws, this.lastStatus);
  }

  public removeClient(ws: WebSocket): void {
    this.clients.delete(ws);
  }

  public getClientCount(): number {
    return this.clients.size;
  }

  public getStatusSnapshot(): TikTokBridgeEvent {
    return this.lastStatus;
  }

  public startDemo(roomLabel: string = 'phatroi_demo'): void {
    if (this.activeMode === 'demo' && this.simulator) {
      return;
    }
    this.stopCurrentSource();
    this.activeMode = 'demo';
    this.activeRoom = roomLabel;

    this.simulator = new TikTokLiveSimulator((ev) => {
      if (ev.type === 'status') {
        this.lastStatus = ev;
      }
      this.broadcast(ev);
    }, roomLabel);
    this.simulator.start();
    console.log(`[TikTokBridge] Demo Simulator started (room: @${roomLabel})`);
  }

  public startLiveRoom(roomUsername: string): void {
    const cleanRoom = roomUsername.replace(/^@/, '').trim();
    if (!cleanRoom) return;

    if (this.activeMode === 'live' && this.activeRoom === cleanRoom && this.wrapper) {
      return;
    }

    this.stopCurrentSource();
    this.activeMode = 'live';
    this.activeRoom = cleanRoom;
    this.latestViewerCount = 0;
    this.latestTotalLikes = 0;

    this.normalizer = new EventNormalizer({
      onEmit: (ev) => {
        if (ev.type === 'like_batch') {
          this.latestTotalLikes = Math.max(this.latestTotalLikes, ev.totalLikes);
        }
        this.broadcast(ev);
      },
    });

    this.wrapper = new TikTokConnectionWrapper(cleanRoom, { enableLog: true });

    this.updateStatus({
      type: 'status',
      connected: false,
      room: cleanRoom,
      message: `Connecting to @${cleanRoom}...`,
    });

    this.wrapper.on('connected', () => {
      this.updateStatus({
        type: 'status',
        connected: true,
        room: cleanRoom,
        viewerCount: this.latestViewerCount,
        totalLikes: this.latestTotalLikes,
        message: `Connected to @${cleanRoom}`,
      });
    });

    this.wrapper.on('reconnecting', (info: { attempt: number; maxAttempts: number; waitMs: number }) => {
      this.updateStatus({
        type: 'status',
        connected: false,
        room: cleanRoom,
        viewerCount: this.latestViewerCount,
        totalLikes: this.latestTotalLikes,
        message: `Reconnecting (${info.attempt}/${info.maxAttempts}) in ${Math.round(info.waitMs / 1000)}s...`,
      });
    });

    this.wrapper.on('streamEnd', () => {
      this.updateStatus({
        type: 'status',
        connected: false,
        room: cleanRoom,
        viewerCount: 0,
        totalLikes: this.latestTotalLikes,
        message: `Stream @${cleanRoom} ended. Retrying in 30s...`,
      });
    });

    this.wrapper.on('disconnected', (reason: string) => {
      this.updateStatus({
        type: 'status',
        connected: false,
        room: cleanRoom,
        viewerCount: this.latestViewerCount,
        totalLikes: this.latestTotalLikes,
        message: reason || `Disconnected from @${cleanRoom}`,
      });
    });

    const conn = this.wrapper.connection;

    conn.on(WebcastEvent.ROOM_USER, (msg: { viewerCount?: number }) => {
      if (typeof msg?.viewerCount === 'number') {
        this.latestViewerCount = msg.viewerCount;
        this.updateStatus({
          type: 'status',
          connected: true,
          room: cleanRoom,
          viewerCount: this.latestViewerCount,
          totalLikes: this.latestTotalLikes,
        });
      }
    });

    conn.on(WebcastEvent.CHAT, (msg: unknown) => {
      this.normalizer?.normalizeChat(msg as RawTikTokChatPayload);
    });

    conn.on(WebcastEvent.LIKE, (msg: unknown) => {
      this.normalizer?.ingestLike(msg as RawTikTokLikePayload);
    });

    conn.on(WebcastEvent.GIFT, (msg: unknown) => {
      this.normalizer?.normalizeGift(msg as RawTikTokGiftPayload);
    });

    conn.on(WebcastEvent.FOLLOW, (msg: unknown) => {
      this.normalizer?.normalizeSocial('follow', msg as RawTikTokSocialPayload);
    });

    conn.on(WebcastEvent.SHARE, (msg: unknown) => {
      this.normalizer?.normalizeSocial('share', msg as RawTikTokSocialPayload);
    });

    this.wrapper.connect();
  }

  public stopCurrentSource(): void {
    if (this.simulator) {
      this.simulator.stop();
      this.simulator = null;
    }
    if (this.wrapper) {
      this.wrapper.disconnect();
      this.wrapper = null;
    }
    if (this.normalizer) {
      this.normalizer.dispose();
      this.normalizer = null;
    }
    this.activeMode = 'idle';
    this.activeRoom = undefined;
  }

  private updateStatus(status: TikTokBridgeEvent): void {
    this.lastStatus = status;
    this.broadcast(status);
  }

  private broadcast(event: TikTokBridgeEvent): void {
    const serialized = JSON.stringify(event);
    for (const client of this.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(serialized);
      }
    }
  }

  private sendToClient(ws: WebSocket, event: TikTokBridgeEvent): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(event));
    }
  }
}

function main(): void {
  const config = parseCliArgs(process.argv.slice(2));

  if (process.env.EULER_API_KEY || process.env.API_KEY) {
    SignConfig.apiKey = process.env.EULER_API_KEY || process.env.API_KEY || '';
    console.log('[TikTokBridge] Using Euler Stream API key from environment');
  }

  const manager = new BridgeSessionManager();

  const httpServer = http.createServer((req, res) => {
    if (req.url?.startsWith('/health')) {
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      });
      res.end(
        JSON.stringify({
          ok: true,
          port: config.port,
          wsClients: manager.getClientCount(),
          tiktokConnections: getGlobalConnectionCount(),
          status: manager.getStatusSnapshot(),
        })
      );
      return;
    }

    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Pha Troi TikTok Live Bridge is running. Connect via WebSocket on this port.\n');
  });

  const wss = new WebSocketServer({ server: httpServer });

  wss.on('connection', (ws, req) => {
    const reqUrl = new URL(req.url || '/', `http://localhost:${config.port}`);
    const queryRoom = reqUrl.searchParams.get('room')?.replace(/^@/, '').trim();
    const queryDemo = reqUrl.searchParams.get('demo');

    manager.addClient(ws);

    if (queryDemo === '1' || queryDemo === 'true') {
      manager.startDemo(queryRoom || 'phatroi_demo');
    } else if (queryRoom) {
      manager.startLiveRoom(queryRoom);
    }

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as { type?: string; room?: string; enabled?: boolean };
        if (msg.type === 'set_room' && typeof msg.room === 'string' && msg.room.trim()) {
          manager.startLiveRoom(msg.room.trim());
        } else if (msg.type === 'set_demo' && msg.enabled) {
          manager.startDemo(msg.room?.trim() || 'phatroi_demo');
        }
      } catch {
        // Ignore malformed client control messages
      }
    });

    ws.on('close', () => {
      manager.removeClient(ws);
    });
  });

  if (config.demo) {
    manager.startDemo(config.room || 'phatroi_demo');
  } else if (config.room) {
    manager.startLiveRoom(config.room);
  }

  httpServer.listen(config.port, () => {
    console.log('==============================================================');
    console.log(`  PHATROI.COM TIKTOK LIVE BRIDGE — ws://localhost:${config.port}`);
    console.log('==============================================================');
    if (config.demo) {
      console.log('  Mode : DEMO SIMULATOR (High-Energy Vietnamese Crowd)');
      console.log(`  OBS  : https://phatroi.com/?mode=live&bridge=ws://localhost:${config.port}`);
    } else if (config.room) {
      console.log(`  Mode : LIVE ROOM (@${config.room})`);
      console.log(`  OBS  : https://phatroi.com/?mode=live&room=${config.room}&bridge=ws://localhost:${config.port}`);
    } else {
      console.log('  Mode : STANDBY (connect via ?room=<username> or restart with --demo)');
      console.log(`  OBS  : https://phatroi.com/?mode=live&room=<tiktokId>&bridge=ws://localhost:${config.port}`);
    }
  });

  const shutdown = () => {
    console.log('\n[TikTokBridge] Shutting down cleanly...');
    manager.stopCurrentSource();
    wss.close(() => {
      httpServer.close(() => process.exit(0));
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main();

import type { StanceKey } from './rules';

export type TikTokSectId = 'thunder' | 'fire' | 'gravity' | 'mystic';

export type TikTokBridgeEvent =
  | {
      type: 'status';
      connected: boolean;
      room?: string;
      viewerCount?: number;
      totalLikes?: number;
      message?: string;
    }
  | {
      type: 'chat';
      userId: string;
      uniqueId: string;
      nickname: string;
      avatarUrl?: string;
      comment: string;
      sect?: TikTokSectId;
      isStrikeCommand?: boolean;
      timestamp: number;
    }
  | {
      type: 'like_batch';
      count: number;
      totalLikes: number;
      topUsers: Array<{ uniqueId: string; nickname: string; count: number }>;
      timestamp: number;
    }
  | {
      type: 'gift';
      userId: string;
      uniqueId: string;
      nickname: string;
      avatarUrl?: string;
      giftId: number;
      giftName: string;
      giftPictureUrl?: string;
      deltaCount: number;
      totalRepeatCount: number;
      diamondCost: number;
      giftTier?: 'counter' | 'surge' | 'break';
      isStreakEnd: boolean;
      timestamp: number;
    }
  | {
      type: 'follow' | 'share';
      userId: string;
      uniqueId: string;
      nickname: string;
      timestamp: number;
    };

export type BridgeConnectionState =
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected'
  | 'demo';

export interface TikTokBridgeClientOptions {
  bridgeUrl?: string;
  room?: string;
  demoMode?: boolean;
  onEvent: (event: TikTokBridgeEvent) => void;
  onStateChange?: (state: BridgeConnectionState) => void;
}

export function sectToStanceKey(sect?: TikTokSectId): StanceKey {
  switch (sect) {
    case 'fire':
      return 'W';
    case 'gravity':
      return 'E';
    case 'mystic':
      return 'R';
    case 'thunder':
    default:
      return 'Q';
  }
}

interface DemoViewer {
  userId: string;
  uniqueId: string;
  nickname: string;
  preferredSect: TikTokSectId;
}

const BROWSER_DEMO_VIEWERS: readonly DemoViewer[] = [
  { userId: 'bd_01', uniqueId: 'minh.khang99', nickname: 'Minh Khang', preferredSect: 'thunder' },
  { userId: 'bd_02', uniqueId: 'linh_chi_2k4', nickname: 'Linh Chi', preferredSect: 'fire' },
  { userId: 'bd_03', uniqueId: 'hoang_long_vn', nickname: 'Hoàng Long', preferredSect: 'gravity' },
  { userId: 'bd_04', uniqueId: 'ngoc.han.sg', nickname: 'Ngọc Hân', preferredSect: 'mystic' },
  { userId: 'bd_05', uniqueId: 'tuan_anh_pro', nickname: 'Tuấn Anh', preferredSect: 'thunder' },
  { userId: 'bd_06', uniqueId: 'quoc_bao_98', nickname: 'Quốc Bảo', preferredSect: 'fire' },
  { userId: 'bd_07', uniqueId: 'thao_vy_live', nickname: 'Thảo Vy', preferredSect: 'mystic' },
  { userId: 'bd_08', uniqueId: 'duc_thinh_hn', nickname: 'Đức Thịnh', preferredSect: 'gravity' },
  { userId: 'bd_09', uniqueId: 'gia_huy_dn', nickname: 'Gia Huy', preferredSect: 'thunder' },
  { userId: 'bd_10', uniqueId: 'phuong_anh_k5', nickname: 'Phương Anh', preferredSect: 'fire' },
  { userId: 'bd_11', uniqueId: 'nam_phong_07', nickname: 'Nam Phong', preferredSect: 'gravity' },
  { userId: 'bd_12', uniqueId: 'khanh_linh_ct', nickname: 'Khánh Linh', preferredSect: 'mystic' },
];

const BROWSER_DEMO_COMMENTS: ReadonlyArray<{
  text: string;
  sect?: TikTokSectId;
  isStrike: boolean;
}> = [
  { text: '1', sect: 'thunder', isStrike: true },
  { text: '2', sect: 'fire', isStrike: true },
  { text: '3', sect: 'gravity', isStrike: true },
  { text: '4', sect: 'mystic', isStrike: true },
  { text: '1 lôi đỉnh đập mạnh anh em.', sect: 'thunder', isStrike: true },
  { text: '2 Xích Lô giữ lửa.', sect: 'fire', isStrike: true },
  { text: '3 trấn nhạc phá giáp ngay.', sect: 'gravity', isStrike: true },
  { text: '4 huyền chung buff toàn đài.', sect: 'mystic', isStrike: true },
  { text: '!pha', isStrike: true },
  { text: 'đập búa mạnh lên sắp vỡ giáp rồi.', isStrike: true },
  { text: 'phá vòm trời tối nay luôn mn', isStrike: true },
  { text: 'đồ họa 2.5D trên phatroi.com cháy quá', isStrike: false },
];

const BROWSER_DEMO_GIFTS = [
  { giftId: 5655, giftName: 'Hoa Hồng', diamondCost: 1, streakable: true, maxRepeat: 7 },
  { giftId: 5487, giftName: 'Bắn Tim', diamondCost: 5, streakable: true, maxRepeat: 5 },
  { giftId: 5879, giftName: 'Bánh Donut', diamondCost: 30, streakable: true, maxRepeat: 3 },
  { giftId: 6064, giftName: 'Thiên Hà', diamondCost: 1000, streakable: false, maxRepeat: 1 },
] as const;

function pickOne<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

/**
 * Browser client for the local TikTok Live Bridge (`ws://localhost:8788`),
 * with automatic exponential reconnect AND a zero-setup Browser Demo Simulator
 * for `phatroi.com/?mode=live&demo=1`.
 */
export class TikTokBridgeClient {
  private readonly bridgeUrl: string;
  private readonly room?: string;
  private readonly demoMode: boolean;
  private readonly onEvent: (event: TikTokBridgeEvent) => void;
  private readonly onStateChange?: (state: BridgeConnectionState) => void;

  private ws: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectAttempts = 0;
  private disposed = false;

  // Browser demo simulator timers (tracked for strict cleanup)
  private demoTimers: Array<ReturnType<typeof setInterval>> = [];
  private demoTimeouts = new Set<ReturnType<typeof setTimeout>>();
  private demoViewers = 142;
  private demoTotalLikes = 5_840;

  constructor(options: TikTokBridgeClientOptions) {
    this.bridgeUrl = (options.bridgeUrl || 'ws://localhost:8788').trim();
    this.room = options.room?.replace(/^@/, '').trim() || undefined;
    this.demoMode = Boolean(options.demoMode);
    this.onEvent = options.onEvent;
    this.onStateChange = options.onStateChange;
  }

  public connect(): void {
    if (this.disposed) return;

    if (this.demoMode) {
      this.startBrowserDemoSimulator();
      return;
    }

    this.openWebSocket();
  }

  public disconnect(): void {
    this.disposed = true;
    this.clearReconnectTimer();
    this.stopBrowserDemoSimulator();

    if (this.ws) {
      try {
        this.ws.onopen = null;
        this.ws.onmessage = null;
        this.ws.onerror = null;
        this.ws.onclose = null;
        this.ws.close();
      } catch {
        // Ignore close errors
      }
      this.ws = null;
    }

    this.onStateChange?.('disconnected');
  }

  private buildWsUrl(): string {
    try {
      const url = new URL(this.bridgeUrl);
      if (this.room && !url.searchParams.has('room')) {
        url.searchParams.set('room', this.room);
      }
      return url.toString();
    } catch {
      const sep = this.bridgeUrl.includes('?') ? '&' : '?';
      return this.room ? `${this.bridgeUrl}${sep}room=${encodeURIComponent(this.room)}` : this.bridgeUrl;
    }
  }

  private openWebSocket(): void {
    if (this.disposed) return;

    this.onStateChange?.(this.reconnectAttempts > 0 ? 'reconnecting' : 'connecting');

    let socket: WebSocket;
    try {
      socket = new WebSocket(this.buildWsUrl());
    } catch {
      this.scheduleReconnect();
      return;
    }

    this.ws = socket;

    socket.onopen = () => {
      if (this.disposed) {
        socket.close();
        return;
      }
      this.reconnectAttempts = 0;
      this.onStateChange?.('connected');
      if (this.room) {
        try {
          socket.send(JSON.stringify({ type: 'set_room', room: this.room }));
        } catch {
          // Non-fatal
        }
      }
    };

    socket.onmessage = (msgEvent) => {
      if (this.disposed || typeof msgEvent.data !== 'string') return;
      try {
        const parsed = JSON.parse(msgEvent.data) as TikTokBridgeEvent;
        if (parsed && typeof parsed.type === 'string') {
          this.onEvent(parsed);
        }
      } catch {
        // Ignore malformed bridge frames
      }
    };

    socket.onerror = () => {
      // onclose handles reconnect
    };

    socket.onclose = () => {
      if (this.disposed) return;
      this.ws = null;
      this.scheduleReconnect();
    };
  }

  private scheduleReconnect(): void {
    if (this.disposed) return;

    this.clearReconnectTimer();
    const waitMs = Math.min(15_000, 1_000 * Math.pow(2, Math.min(this.reconnectAttempts, 4)));
    this.reconnectAttempts += 1;
    this.onStateChange?.('reconnecting');

    this.onEvent({
      type: 'status',
      connected: false,
      room: this.room,
      message: `Đang kết nối lại Bridge (${Math.round(waitMs / 1000)}s)...`,
    });

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.disposed) {
        this.openWebSocket();
      }
    }, waitMs);
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private startBrowserDemoSimulator(): void {
    this.stopBrowserDemoSimulator();
    this.onStateChange?.('demo');

    const demoRoom = this.room || 'phatroi_live_demo';
    const emitStatus = () => {
      if (this.disposed) return;
      this.onEvent({
        type: 'status',
        connected: true,
        room: demoRoom,
        viewerCount: this.demoViewers,
        totalLikes: this.demoTotalLikes,
        message: 'DEMO SIMULATOR',
      });
    };

    emitStatus();

    // Chat & sect picks (~850ms)
    this.demoTimers.push(
      setInterval(() => {
        if (this.disposed) return;
        const viewer = pickOne(BROWSER_DEMO_VIEWERS);
        const sample = pickOne(BROWSER_DEMO_COMMENTS);
        this.onEvent({
          type: 'chat',
          userId: viewer.userId,
          uniqueId: viewer.uniqueId,
          nickname: viewer.nickname,
          comment: sample.text,
          sect: sample.sect ?? viewer.preferredSect,
          isStrikeCommand: sample.isStrike,
          timestamp: Date.now(),
        });

        if (Math.random() < 0.14) {
          const sv = pickOne(BROWSER_DEMO_VIEWERS);
          this.onEvent({
            type: Math.random() < 0.65 ? 'follow' : 'share',
            userId: sv.userId,
            uniqueId: sv.uniqueId,
            nickname: sv.nickname,
            timestamp: Date.now(),
          });
        }
      }, 850)
    );

    // 250ms-style aggregated like batches (~1.1s)
    this.demoTimers.push(
      setInterval(() => {
        if (this.disposed) return;
        const contributors = [
          pickOne(BROWSER_DEMO_VIEWERS),
          pickOne(BROWSER_DEMO_VIEWERS),
          pickOne(BROWSER_DEMO_VIEWERS),
        ];
        const counts = [
          12 + Math.floor(Math.random() * 22),
          6 + Math.floor(Math.random() * 14),
          3 + Math.floor(Math.random() * 8),
        ];
        const batchCount = counts[0] + counts[1] + counts[2];
        this.demoTotalLikes += batchCount;

        const dedupedTop = new Map<string, { uniqueId: string; nickname: string; count: number }>();
        contributors.forEach((v, idx) => {
          const existing = dedupedTop.get(v.uniqueId);
          if (existing) {
            existing.count += counts[idx];
          } else {
            dedupedTop.set(v.uniqueId, {
              uniqueId: v.uniqueId,
              nickname: v.nickname,
              count: counts[idx],
            });
          }
        });

        this.onEvent({
          type: 'like_batch',
          count: batchCount,
          totalLikes: this.demoTotalLikes,
          topUsers: Array.from(dedupedTop.values())
            .sort((a, b) => b.count - a.count)
            .slice(0, 3),
          timestamp: Date.now(),
        });
      }, 1_100)
    );

    // Gift streaks (~4.8s)
    this.demoTimers.push(
      setInterval(() => {
        if (this.disposed) return;
        const viewer = pickOne(BROWSER_DEMO_VIEWERS);
        const roll = Math.random();
        const gift =
          roll < 0.55
            ? BROWSER_DEMO_GIFTS[0]
            : roll < 0.8
              ? BROWSER_DEMO_GIFTS[1]
              : roll < 0.94
                ? BROWSER_DEMO_GIFTS[2]
                : BROWSER_DEMO_GIFTS[3];

        if (!gift.streakable) {
          this.onEvent({
            type: 'gift',
            userId: viewer.userId,
            uniqueId: viewer.uniqueId,
            nickname: viewer.nickname,
            giftId: gift.giftId,
            giftName: gift.giftName,
            deltaCount: 1,
            totalRepeatCount: 1,
            diamondCost: gift.diamondCost,
            isStreakEnd: true,
            timestamp: Date.now(),
          });
          return;
        }

        const totalSteps = 2 + Math.floor(Math.random() * (gift.maxRepeat - 1));
        for (let step = 1; step <= totalSteps; step++) {
          const t = setTimeout(() => {
            this.demoTimeouts.delete(t);
            if (this.disposed) return;
            this.onEvent({
              type: 'gift',
              userId: viewer.userId,
              uniqueId: viewer.uniqueId,
              nickname: viewer.nickname,
              giftId: gift.giftId,
              giftName: gift.giftName,
              deltaCount: 1,
              totalRepeatCount: step,
              diamondCost: gift.diamondCost,
              isStreakEnd: false,
              timestamp: Date.now(),
            });
          }, (step - 1) * 420);
          this.demoTimeouts.add(t);
        }

        const endT = setTimeout(() => {
          this.demoTimeouts.delete(endT);
          if (this.disposed) return;
          this.onEvent({
            type: 'gift',
            userId: viewer.userId,
            uniqueId: viewer.uniqueId,
            nickname: viewer.nickname,
            giftId: gift.giftId,
            giftName: gift.giftName,
            deltaCount: 0,
            totalRepeatCount: totalSteps,
            diamondCost: gift.diamondCost,
            isStreakEnd: true,
            timestamp: Date.now(),
          });
        }, totalSteps * 420 + 220);
        this.demoTimeouts.add(endT);
      }, 4_800)
    );

    // Viewer drift (~4.5s)
    this.demoTimers.push(
      setInterval(() => {
        if (this.disposed) return;
        const delta = Math.floor(Math.random() * 17) - 7;
        this.demoViewers = Math.max(72, Math.min(520, this.demoViewers + delta));
        emitStatus();
      }, 4_500)
    );
  }

  private stopBrowserDemoSimulator(): void {
    for (const timer of this.demoTimers) {
      clearInterval(timer);
    }
    this.demoTimers = [];
    for (const t of this.demoTimeouts) {
      clearTimeout(t);
    }
    this.demoTimeouts.clear();
  }
}

import { EventEmitter } from 'node:events';
import {
  ControlEvent,
  TikTokLiveConnection,
  WebcastEvent,
  type TikTokLiveConstructorConnectionOptions,
  type TikTokLiveConnectionState,
} from 'tiktok-live-connector';

let globalConnectionCount = 0;

export function getGlobalConnectionCount(): number {
  return globalConnectionCount;
}

export interface ConnectionWrapperOptions {
  enableLog?: boolean;
  maxReconnectAttempts?: number;
  initialReconnectWaitMs?: number;
  streamEndRetryMs?: number;
  connectorOptions?: TikTokLiveConstructorConnectionOptions;
}

/**
 * TikTok LIVE connection wrapper with Exponential Backoff (1s -> 2s -> 4s -> 8s -> 16s, max 5 retries)
 * plus automatic 30s retry on `streamEnd`, modeled on TikTok-Chat-Reader/connectionWrapper.js.
 */
export class TikTokConnectionWrapper extends EventEmitter {
  public readonly uniqueId: string;
  public readonly connection: TikTokLiveConnection & EventEmitter;

  private readonly enableLog: boolean;
  private readonly maxReconnectAttempts: number;
  private readonly initialReconnectWaitMs: number;
  private readonly streamEndRetryMs: number;

  private clientDisconnected = false;
  private reconnectEnabled = true;
  private reconnectCount = 0;
  private reconnectWaitMs: number;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private streamEndTimer: ReturnType<typeof setTimeout> | null = null;
  private countedAsConnected = false;

  constructor(uniqueId: string, options: ConnectionWrapperOptions = {}) {
    super();

    this.uniqueId = uniqueId.replace(/^@/, '').trim();
    this.enableLog = options.enableLog ?? true;
    this.maxReconnectAttempts = options.maxReconnectAttempts ?? 5;
    this.initialReconnectWaitMs = options.initialReconnectWaitMs ?? 1_000;
    this.streamEndRetryMs = options.streamEndRetryMs ?? 30_000;
    this.reconnectWaitMs = this.initialReconnectWaitMs;

    const mergedConnectorOptions: TikTokLiveConstructorConnectionOptions = options.connectorOptions
      ? {
          processInitialData: false,
          enableExtendedGiftInfo: true,
          fetchRoomInfoOnConnect: true,
          ...options.connectorOptions,
        }
      : {
          processInitialData: false,
          enableExtendedGiftInfo: true,
          fetchRoomInfoOnConnect: true,
        };

    this.connection = new TikTokLiveConnection(
      this.uniqueId,
      mergedConnectorOptions
    ) as unknown as TikTokLiveConnection & EventEmitter;

    this.connection.on(WebcastEvent.STREAM_END, () => {
      this.log(`streamEnd received; scheduling retry in ${this.streamEndRetryMs}ms`);
      this.decrementGlobalCount();
      this.clearReconnectTimer();
      this.emit('streamEnd');
      this.scheduleStreamEndRetry();
    });

    this.connection.on(ControlEvent.DISCONNECTED, (ev?: { code?: number; reason?: string }) => {
      this.decrementGlobalCount();
      const reason = ev?.reason || `code ${ev?.code ?? 'unknown'}`;
      this.log(`TikTok connection disconnected (${reason})`);
      this.scheduleReconnect(reason);
    });

    this.connection.on(ControlEvent.ERROR, (err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      this.log(`Error event triggered: ${msg}`);
    });
  }

  public connect(isReconnect: boolean = false): void {
    if (this.clientDisconnected) return;

    this.clearTimers();
    this.reconnectEnabled = true;

    this.connection
      .connect()
      .then((state: TikTokLiveConnectionState) => {
        if (this.clientDisconnected) {
          void this.connection.disconnect();
          return;
        }

        this.log(`${isReconnect ? 'Reconnected' : 'Connected'} to roomId ${state.roomId}`);
        this.incrementGlobalCount();

        // Reset backoff state on successful connect
        this.reconnectCount = 0;
        this.reconnectWaitMs = this.initialReconnectWaitMs;

        this.emit('connected', state);
      })
      .catch((err: unknown) => {
        const errorMessage = this.formatError(err);
        this.log(`${isReconnect ? 'Reconnect' : 'Connection'} failed: ${errorMessage}`);

        if (this.clientDisconnected) return;

        // If user is offline or initial connect failed, schedule reconnect using backoff / streamEnd retry
        if (isReconnect) {
          this.scheduleReconnect(errorMessage);
        } else {
          this.emit('disconnected', errorMessage);
          this.scheduleReconnect(errorMessage);
        }
      });
  }

  public scheduleReconnect(reason?: string): void {
    if (this.clientDisconnected || !this.reconnectEnabled) return;

    if (this.reconnectCount >= this.maxReconnectAttempts) {
      this.log('Max reconnect attempts (5) reached; will retry again in 30s');
      this.emit('disconnected', `Connection lost after ${this.maxReconnectAttempts} retries. ${reason ?? ''}`.trim());
      this.scheduleStreamEndRetry();
      return;
    }

    const waitMs = this.reconnectWaitMs;
    const nextAttempt = this.reconnectCount + 1;
    this.log(`Scheduling reconnect attempt ${nextAttempt}/${this.maxReconnectAttempts} in ${waitMs}ms`);
    this.emit('reconnecting', { attempt: nextAttempt, maxAttempts: this.maxReconnectAttempts, waitMs, reason });

    this.clearReconnectTimer();
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.clientDisconnected || !this.reconnectEnabled) return;
      this.reconnectCount += 1;
      this.reconnectWaitMs *= 2; // 1s -> 2s -> 4s -> 8s -> 16s
      this.connect(true);
    }, waitMs);
  }

  public disconnect(): void {
    this.log('Disconnecting TikTok wrapper');
    this.clientDisconnected = true;
    this.reconnectEnabled = false;
    this.clearTimers();
    this.decrementGlobalCount();

    if (this.connection.isConnected) {
      void this.connection.disconnect();
    }
  }

  private scheduleStreamEndRetry(): void {
    if (this.clientDisconnected) return;

    this.clearStreamEndTimer();
    this.streamEndTimer = setTimeout(() => {
      this.streamEndTimer = null;
      if (this.clientDisconnected) return;
      this.reconnectCount = 0;
      this.reconnectWaitMs = this.initialReconnectWaitMs;
      this.reconnectEnabled = true;
      this.log('Retrying TikTok room connection after 30s cooldown');
      this.connect(false);
    }, this.streamEndRetryMs);
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private clearStreamEndTimer(): void {
    if (this.streamEndTimer) {
      clearTimeout(this.streamEndTimer);
      this.streamEndTimer = null;
    }
  }

  private clearTimers(): void {
    this.clearReconnectTimer();
    this.clearStreamEndTimer();
  }

  private incrementGlobalCount(): void {
    if (!this.countedAsConnected) {
      this.countedAsConnected = true;
      globalConnectionCount += 1;
    }
  }

  private decrementGlobalCount(): void {
    if (this.countedAsConnected) {
      this.countedAsConnected = false;
      globalConnectionCount = Math.max(0, globalConnectionCount - 1);
    }
  }

  private formatError(err: unknown): string {
    if (!err) return 'Unknown error';
    if (err instanceof Error) {
      const aggregate = err as Error & { errors?: unknown[] };
      let msg = err.message || err.toString();
      if (Array.isArray(aggregate.errors) && aggregate.errors.length > 0) {
        const details = aggregate.errors
          .map((e) => (e instanceof Error ? e.message : String(e)))
          .filter(Boolean)
          .join(' | ');
        if (details) msg += `: ${details}`;
      }
      return msg;
    }
    return String(err);
  }

  private log(msg: string): void {
    if (this.enableLog) {
      console.log(`[TikTokBridge @${this.uniqueId}] ${msg}`);
    }
  }
}

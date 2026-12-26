import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Flame,
  Heart,
  Radio,
  RefreshCw,
  Settings,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { CelestialForgeStage25D } from './CelestialForgeStage25D';
import {
  CommunityPanoramicForgeCanvas,
  type CommunityPanoramicForgeCanvasHandle,
  type RemotePeerInfo,
} from './CommunityPanoramicForgeCanvas';
import {
  BOSS_FLOOR_1_MAX_HP,
  BOSS_FLOOR_NAME,
  type StanceKey,
} from '../game/rules';
import { serverSyncClient, type ServerBossState } from '../game/serverSync';
import {
  TikTokBridgeClient,
  sectToStanceKey,
  type BridgeConnectionState,
  type TikTokBridgeEvent,
  type TikTokSectId,
} from '../game/tiktokBridgeClient';

export interface LiveOverlayStage916Props {
  initialRoom?: string;
  initialBridgeUrl?: string;
  demoMode?: boolean;
  onExit?: () => void;
}

const MAX_ACTIVE_PEERS = 24;
const MAX_TICKER_ITEMS = 12;
const PATTERN_INTERRUPT_INTERVAL_SEC = 180;
const PATTERN_INTERRUPT_DURATION_SEC = 30;
const SERVER_SYNC_BATCH_MS = 3_000;
const SERVER_POLL_MS = 15_000;
const RESONANCE_GOAL = 250;

const SECT_META: Record<
  TikTokSectId,
  { label: string; short: string; color: string; stance: StanceKey }
> = {
  thunder: { label: 'Lôi Đỉnh', short: 'LÔI', color: '#00F0FF', stance: 'Q' },
  fire: { label: 'Viêm Dương', short: 'HỎA', color: '#FF5500', stance: 'W' },
  gravity: { label: 'Trọng Lực', short: 'TRỌNG', color: '#D99B26', stance: 'E' },
  mystic: { label: 'Huyền Âm', short: 'HUYỀN', color: '#10B981', stance: 'R' },
};

interface ActivePeerSlot extends RemotePeerInfo {
  userId: string;
  sect: TikTokSectId;
  lastActiveAt: number;
}

interface TickerEntry {
  id: number;
  kind: 'chat' | 'like' | 'gift' | 'social' | 'system';
  actor: string;
  detail: string;
  accentColor: string;
  timestamp: number;
}

interface GiftSpotlightBanner {
  id: number;
  nickname: string;
  uniqueId: string;
  avatarUrl?: string;
  giftName: string;
  giftPictureUrl?: string;
  totalRepeatCount: number;
  diamondCost: number;
  damageDealt: number;
}

function formatCompactNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return Math.round(value).toLocaleString('vi-VN');
}

function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const LiveOverlayStage916: React.FC<LiveOverlayStage916Props> = ({
  initialRoom = '',
  initialBridgeUrl = 'ws://localhost:8788',
  demoMode = false,
  onExit,
}) => {
  const stageRef = useRef<CommunityPanoramicForgeCanvasHandle | null>(null);

  // URL hints for OBS clean/transparent capture
  const obsFlags = useMemo(() => {
    if (typeof window === 'undefined') {
      return { cleanObs: false, transparent: false };
    }
    const params = new URLSearchParams(window.location.search);
    return {
      cleanObs: params.get('obs') === '1' || params.get('clean') === '1',
      transparent: params.get('transparent') === '1',
    };
  }, []);

  // Connection & configuration state
  const [room, setRoom] = useState<string>(initialRoom);
  const [bridgeUrl, setBridgeUrl] = useState<string>(initialBridgeUrl);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(demoMode);
  const [syncToServer, setSyncToServer] = useState<boolean>(!demoMode);
  const [showConfigDrawer, setShowConfigDrawer] = useState<boolean>(false);
  const [draftRoom, setDraftRoom] = useState<string>(initialRoom);
  const [draftBridgeUrl, setDraftBridgeUrl] = useState<string>(initialBridgeUrl);

  const [connState, setConnState] = useState<BridgeConnectionState>(
    demoMode ? 'demo' : 'connecting'
  );
  const [statusMessage, setStatusMessage] = useState<string>(
    demoMode ? 'DEMO SIMULATOR' : 'Đang kết nối Bridge...'
  );
  const [viewerCount, setViewerCount] = useState<number>(0);
  const [totalLikes, setTotalLikes] = useState<number>(0);

  // Boss & Gameplay state
  const [vaultId, setVaultId] = useState<number>(1);
  const [bossName, setBossName] = useState<string>(BOSS_FLOOR_NAME);
  const [bossHp, setBossHp] = useState<number>(BOSS_FLOOR_1_MAX_HP);
  const [bossMaxHp, setBossMaxHp] = useState<number>(BOSS_FLOOR_1_MAX_HP);
  const [activeStance, setActiveStance] = useState<StanceKey>('Q');
  const [resonanceCharge, setResonanceCharge] = useState<number>(0);
  const resonanceChargeRef = useRef<number>(0);
  const [sessionTotalDamage, setSessionTotalDamage] = useState<number>(0);
  const [use2DFallback, setUse2DFallback] = useState<boolean>(false);

  // 3-Minute Pattern Interrupt state (180s interval -> 30s x3 Thiên Kiếp Phá Giáp)
  const [interruptActiveSec, setInterruptActiveSec] = useState<number>(0);
  const [nextInterruptSec, setNextInterruptSec] = useState<number>(
    PATTERN_INTERRUPT_INTERVAL_SEC
  );
  const interruptActiveSecRef = useRef<number>(0);
  const nextInterruptSecRef = useRef<number>(PATTERN_INTERRUPT_INTERVAL_SEC);
  const interruptActiveRef = useRef<boolean>(false);
  interruptActiveRef.current = interruptActiveSec > 0;

  // Gift Thunder Spotlight Banner
  const [giftBanner, setGiftBanner] = useState<GiftSpotlightBanner | null>(null);
  const giftBannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Fixed-size Ring Buffers (ZERO memory leak for 6-12h OBS streams)
  const peerRingRef = useRef<Array<ActivePeerSlot | null>>(
    Array.from({ length: MAX_ACTIVE_PEERS }, () => null)
  );
  const peerUserToSlotRef = useRef<Map<string, number>>(new Map());
  const nextPeerSlotCursorRef = useRef<number>(0);
  const [activePeerCount, setActivePeerCount] = useState<number>(0);

  const tickerIdRef = useRef<number>(1);
  const [tickerItems, setTickerItems] = useState<TickerEntry[]>([]);

  // Batched server damage accumulator (flushed every 3 seconds)
  const pendingDamageRef = useRef<number>(0);
  const pendingShatterRef = useRef<number>(0);
  const pendingStrikesRef = useRef<number>(0);
  const vaultIdRef = useRef<number>(vaultId);
  vaultIdRef.current = vaultId;
  const syncToServerRef = useRef<boolean>(syncToServer);
  syncToServerRef.current = syncToServer;
  const isDemoModeRef = useRef<boolean>(isDemoMode);
  isDemoModeRef.current = isDemoMode;
  const roomRef = useRef<string>(room);
  roomRef.current = room;

  const pushTicker = useCallback(
    (kind: TickerEntry['kind'], actor: string, detail: string, accentColor: string) => {
      const nextEntry: TickerEntry = {
        id: tickerIdRef.current++,
        kind,
        actor,
        detail,
        accentColor,
        timestamp: Date.now(),
      };
      setTickerItems((prev) => {
        const next = [nextEntry, ...prev];
        if (next.length > MAX_TICKER_ITEMS) {
          next.length = MAX_TICKER_ITEMS;
        }
        return next;
      });
    },
    []
  );

  const upsertPeerSlot = useCallback(
    (userId: string, nickname: string, sect?: TikTokSectId): ActivePeerSlot => {
      const ring = peerRingRef.current;
      const userMap = peerUserToSlotRef.current;
      const existingSlotIdx = userMap.get(userId);
      const now = Date.now();

      if (existingSlotIdx !== undefined && ring[existingSlotIdx]) {
        const existing = ring[existingSlotIdx]!;
        const resolvedSect = sect ?? existing.sect;
        const updated: ActivePeerSlot = {
          ...existing,
          name: nickname,
          sect: resolvedSect,
          stance: sectToStanceKey(resolvedSect),
          lastActiveAt: now,
        };
        ring[existingSlotIdx] = updated;
        const peersList = ring.filter((p): p is ActivePeerSlot => p !== null);
        stageRef.current?.updateRemotePeers(peersList);
        return updated;
      }

      // Claim next slot in fixed 24-slot ring buffer, evicting oldest resident cleanly
      const slotIdx = nextPeerSlotCursorRef.current % MAX_ACTIVE_PEERS;
      nextPeerSlotCursorRef.current = (slotIdx + 1) % MAX_ACTIVE_PEERS;

      const evicted = ring[slotIdx];
      if (evicted) {
        userMap.delete(evicted.userId);
      }

      const defaultSects: TikTokSectId[] = ['thunder', 'fire', 'gravity', 'mystic'];
      const chosenSect = sect ?? defaultSects[slotIdx % defaultSects.length];
      const created: ActivePeerSlot = {
        peerId: `tt_${userId}`,
        userId,
        name: nickname,
        sect: chosenSect,
        stance: sectToStanceKey(chosenSect),
        slotIndex: slotIdx,
        lastActiveAt: now,
      };

      ring[slotIdx] = created;
      userMap.set(userId, slotIdx);

      const peersList = ring.filter((p): p is ActivePeerSlot => p !== null);
      setActivePeerCount(peersList.length);
      stageRef.current?.updateRemotePeers(peersList);
      return created;
    },
    []
  );

  const applyDamageLocally = useCallback((rawDamage: number, shatterPoints: number = 1) => {
    if (rawDamage <= 0) return 0;
    const mult = interruptActiveRef.current ? 3 : 1;
    const finalDamage = Math.round(rawDamage * mult);

    setBossHp((prev) => Math.max(0, prev - finalDamage));
    setSessionTotalDamage((prev) => prev + finalDamage);

    pendingDamageRef.current += finalDamage;
    pendingShatterRef.current += shatterPoints * mult;
    pendingStrikesRef.current += 1;

    return finalDamage;
  }, []);

  const triggerPatternInterrupt = useCallback(() => {
    interruptActiveSecRef.current = PATTERN_INTERRUPT_DURATION_SEC;
    interruptActiveRef.current = true;
    nextInterruptSecRef.current = PATTERN_INTERRUPT_INTERVAL_SEC;
    setInterruptActiveSec(PATTERN_INTERRUPT_DURATION_SEC);
    setNextInterruptSec(PATTERN_INTERRUPT_INTERVAL_SEC);
    stageRef.current?.triggerThunderStorm(5, 2.0);
    stageRef.current?.triggerPeerWave();
    stageRef.current?.spawnCombatText(
      'THIÊN KIẾP PHÁ GIÁP x3',
      '30 GIÂY CỘNG HƯỞNG · TOÀN BỘ SÁT THƯƠNG x3',
      '#F59E0B',
      '#FF4D00',
      true
    );
    pushTicker(
      'system',
      'THIÊN KIẾP',
      'KÍCH HOẠT PHÁ GIÁP x3 TRONG 30 GIÂY!',
      '#F59E0B'
    );
  }, [pushTicker]);

  // Handle incoming TikTok Bridge events
  const handleBridgeEvent = useCallback(
    (event: TikTokBridgeEvent) => {
      switch (event.type) {
        case 'status': {
          if (typeof event.viewerCount === 'number') {
            setViewerCount(event.viewerCount);
          }
          if (typeof event.totalLikes === 'number') {
            setTotalLikes(event.totalLikes);
          }
          if (event.message) {
            setStatusMessage(event.message);
          }
          if (event.room && !roomRef.current) {
            setRoom(event.room);
          }
          break;
        }

        case 'chat': {
          const peer = upsertPeerSlot(event.userId, event.nickname, event.sect);
          if (event.sect) {
            setActiveStance(sectToStanceKey(event.sect));
          }

          if (event.isStrikeCommand || event.sect) {
            const dmg = applyDamageLocally(event.sect ? 1_450 : 950, event.sect === 'gravity' ? 4 : 2);
            stageRef.current?.triggerRemotePeerStrike({
              peerId: peer.peerId,
              name: peer.name,
              slotIndex: peer.slotIndex,
              stance: peer.stance,
              damage: dmg,
              isGolden: interruptActiveRef.current,
              isCrit: Boolean(event.sect),
            });

            if (event.sect) {
              const sectInfo = SECT_META[event.sect];
              pushTicker(
                'chat',
                event.nickname,
                `[${sectInfo.short}] ${event.comment}`,
                sectInfo.color
              );
            } else {
              pushTicker('chat', event.nickname, event.comment, '#E2E8F0');
            }
          } else {
            pushTicker('chat', event.nickname, event.comment, '#94A3B8');
          }
          break;
        }

        case 'like_batch': {
          setTotalLikes(event.totalLikes);
          const dmg = applyDamageLocally(Math.max(1, event.count) * 180, Math.ceil(event.count / 5));

          // Advance resonance gauge via ref so stage side effects stay strictly outside state updaters
          const nextResonance = resonanceChargeRef.current + event.count;
          if (nextResonance >= RESONANCE_GOAL) {
            const remainder = nextResonance % RESONANCE_GOAL;
            resonanceChargeRef.current = remainder;
            setResonanceCharge(remainder);
            stageRef.current?.triggerHeroStrike(true);
            stageRef.current?.triggerPeerWave();
            stageRef.current?.spawnCombatNumber(
              dmg,
              'PERFECT',
              interruptActiveRef.current ? 3 : 2,
              true,
              true,
              'Q'
            );
          } else {
            resonanceChargeRef.current = nextResonance;
            setResonanceCharge(nextResonance);
          }

          const leadUser = event.topUsers[0];
          if (leadUser) {
            const peer = upsertPeerSlot(leadUser.uniqueId, leadUser.nickname);
            stageRef.current?.triggerRemotePeerStrike({
              peerId: peer.peerId,
              name: peer.name,
              slotIndex: peer.slotIndex,
              stance: peer.stance,
              damage: dmg,
              isGolden: false,
              isCrit: event.count >= 25,
            });
            pushTicker(
              'like',
              leadUser.nickname,
              `+${event.count} tim · -${formatCompactNumber(dmg)} HP`,
              '#FF4D00'
            );
          }
          break;
        }

        case 'gift': {
          const peer = upsertPeerSlot(event.userId, event.nickname);
          const unitDiamonds = Math.max(1, event.diamondCost || 1);
          const deltaDiamonds = event.deltaCount * unitDiamonds;
          const dmg =
            deltaDiamonds > 0
              ? applyDamageLocally(deltaDiamonds * 12_500, Math.max(5, deltaDiamonds * 2))
              : 0;

          // Fire visual impact on real deltas or heavy streak finish
          if (event.deltaCount > 0 || event.isStreakEnd) {
            const isHeavy = unitDiamonds >= 30 || event.totalRepeatCount >= 5;
            stageRef.current?.triggerRemotePeerStrike({
              peerId: peer.peerId,
              name: peer.name,
              slotIndex: peer.slotIndex,
              stance: peer.stance,
              damage: dmg,
              isGolden: true,
              isCrit: true,
            });

            if (event.deltaCount > 0) {
              stageRef.current?.triggerThunderStorm(
                isHeavy ? 5 : 2,
                isHeavy ? 2.0 : 1.35
              );
              stageRef.current?.spawnCombatNumber(
                dmg,
                'PERFECT',
                interruptActiveRef.current ? 3 : 2,
                true,
                true,
                peer.stance
              );
            }

            setGiftBanner({
              id: Date.now() + Math.random(),
              nickname: event.nickname,
              uniqueId: event.uniqueId,
              avatarUrl: event.avatarUrl,
              giftName: event.giftName,
              giftPictureUrl: event.giftPictureUrl,
              totalRepeatCount: event.totalRepeatCount,
              diamondCost: event.diamondCost,
              damageDealt:
                event.totalRepeatCount * unitDiamonds * 12_500 * (interruptActiveRef.current ? 3 : 1),
            });

            if (giftBannerTimerRef.current) {
              clearTimeout(giftBannerTimerRef.current);
            }
            giftBannerTimerRef.current = setTimeout(() => {
              setGiftBanner(null);
              giftBannerTimerRef.current = null;
            }, 3_400);

            if (event.isStreakEnd || event.deltaCount > 0) {
              pushTicker(
                'gift',
                event.nickname,
                `${event.giftName} x${event.totalRepeatCount} · THIÊN LÔI PHÁ GIÁP`,
                '#F59E0B'
              );
            }
          }
          break;
        }

        case 'follow':
        case 'share': {
          const peer = upsertPeerSlot(event.userId, event.nickname);
          const dmg = applyDamageLocally(event.type === 'share' ? 4_500 : 2_800, 5);
          stageRef.current?.triggerRemotePeerStrike({
            peerId: peer.peerId,
            name: peer.name,
            slotIndex: peer.slotIndex,
            stance: peer.stance,
            damage: dmg,
            isGolden: true,
            isCrit: true,
          });
          pushTicker(
            'social',
            event.nickname,
            event.type === 'share' ? 'Chia sẻ Live · Sét Cộng Hưởng!' : 'Theo dõi kênh · Nhập Trận!',
            '#10B981'
          );
          break;
        }
      }
    },
    [applyDamageLocally, pushTicker, upsertPeerSlot]
  );

  // Sync live server state on mount & poll gently every 15s
  useEffect(() => {
    let active = true;

    const syncFromServer = async () => {
      const state: ServerBossState | null = await serverSyncClient.fetchBossState(
        vaultIdRef.current
      );
      if (!active || !state) return;
      setVaultId(state.vaultId);
      setBossName(state.name || BOSS_FLOOR_NAME);
      setBossHp(state.currentHp);
      setBossMaxHp(Math.max(1, state.maxHp));
    };

    void syncFromServer();
    const pollTimer = setInterval(() => {
      void syncFromServer();
    }, SERVER_POLL_MS);

    return () => {
      active = false;
      clearInterval(pollTimer);
    };
  }, []);

  // Batch accumulated TikTok Live damage to server every 3 seconds
  useEffect(() => {
    const batchTimer = setInterval(() => {
      const dmg = pendingDamageRef.current;
      const shatter = pendingShatterRef.current;
      const strikes = pendingStrikesRef.current;

      if (dmg <= 0 && shatter <= 0) return;

      pendingDamageRef.current = 0;
      pendingShatterRef.current = 0;
      pendingStrikesRef.current = 0;

      // Only push to production API when server sync is enabled (default off in demo-only mode)
      if (!syncToServerRef.current || (isDemoModeRef.current && !syncToServerRef.current)) {
        return;
      }

      const cleanRoom = (roomRef.current || 'tiktok_live').replace(/[^a-zA-Z0-9_.-]/g, '');
      void serverSyncClient
        .sendBatchedStrike({
          playerId: `tiktok_live_${cleanRoom}`,
          playerName: `TikTok LIVE @${cleanRoom}`,
          vaultId: vaultIdRef.current,
          damage: dmg,
          raidContribution: strikes * 10,
          shatterPoints: shatter,
          furnaceCooling: 0,
          anvilRepair: 0,
        })
        .then((serverState) => {
          if (serverState) {
            setBossHp(serverState.currentHp);
            setBossMaxHp(Math.max(1, serverState.maxHp));
          }
        });
    }, SERVER_SYNC_BATCH_MS);

    return () => {
      clearInterval(batchTimer);
    };
  }, []);

  // Connect / reconnect TikTokBridgeClient cleanly whenever mode/room/url changes
  useEffect(() => {
    const client = new TikTokBridgeClient({
      bridgeUrl,
      room,
      demoMode: isDemoMode,
      onEvent: handleBridgeEvent,
      onStateChange: (nextState) => {
        setConnState(nextState);
        if (nextState === 'demo') setStatusMessage('DEMO SIMULATOR');
        else if (nextState === 'connected') setStatusMessage('BRIDGE ONLINE');
        else if (nextState === 'connecting') setStatusMessage('Đang kết nối Bridge...');
        else if (nextState === 'reconnecting') setStatusMessage('Đang kết nối lại...');
      },
    });

    client.connect();

    return () => {
      client.disconnect();
    };
  }, [bridgeUrl, room, isDemoMode, handleBridgeEvent]);

  // 3-Minute Pattern Interrupt Engine (180s interval -> 30s x3 countdown)
  // Uses refs so all state transitions & stage side effects stay outside updater functions (React 19 StrictMode safe)
  useEffect(() => {
    const tickTimer = setInterval(() => {
      if (interruptActiveSecRef.current > 0) {
        const nextActive = interruptActiveSecRef.current - 1;
        interruptActiveSecRef.current = nextActive;
        interruptActiveRef.current = nextActive > 0;
        setInterruptActiveSec(nextActive);
        return;
      }

      if (nextInterruptSecRef.current <= 1) {
        triggerPatternInterrupt();
      } else {
        const nextRemaining = nextInterruptSecRef.current - 1;
        nextInterruptSecRef.current = nextRemaining;
        setNextInterruptSec(nextRemaining);
      }
    }, 1_000);

    return () => {
      clearInterval(tickTimer);
    };
  }, [triggerPatternInterrupt]);

  // Final cleanup for transient banner timer on unmount
  useEffect(() => {
    return () => {
      if (giftBannerTimerRef.current) {
        clearTimeout(giftBannerTimerRef.current);
        giftBannerTimerRef.current = null;
      }
    };
  }, []);

  const handleManualHeroStrike = useCallback(() => {
    const dmg = applyDamageLocally(2_400, 3);
    stageRef.current?.triggerHeroStrike(interruptActiveRef.current);
    stageRef.current?.spawnCombatNumber(
      dmg,
      interruptActiveRef.current ? 'PERFECT' : 'GREAT',
      interruptActiveRef.current ? 3 : 1,
      interruptActiveRef.current,
      interruptActiveRef.current,
      activeStance
    );
  }, [activeStance, applyDamageLocally]);

  const handleApplyConfig = (e: React.FormEvent) => {
    e.preventDefault();
    const nextRoom = draftRoom.replace(/^@/, '').trim();
    const nextUrl = draftBridgeUrl.trim() || 'ws://localhost:8788';
    setRoom(nextRoom);
    setBridgeUrl(nextUrl);
    setIsDemoMode(false);
    setSyncToServer(true);
    setShowConfigDrawer(false);
  };

  const hpPct = Math.max(0, Math.min(100, (bossHp / Math.max(1, bossMaxHp)) * 100));
  const resonancePct = Math.min(100, (resonanceCharge / RESONANCE_GOAL) * 100);
  const isInterruptOn = interruptActiveSec > 0;

  return (
    <div
      className={`fixed inset-0 flex items-center justify-center overflow-hidden text-slate-100 ${
        obsFlags.transparent ? 'bg-transparent' : 'bg-[#03050c]'
      }`}
      data-testid="live-overlay-916-root"
    >
      {/* Strict 9:16 Vertical Canvas (1080:1920 centered on desktop, full screen on mobile portrait) */}
      <div
        className={`relative flex h-[100dvh] w-full max-w-[calc(100dvh*9/16)] flex-col overflow-hidden border-x border-[#d99b26]/20 ${
          obsFlags.transparent ? 'bg-transparent' : 'bg-[#060914]'
        }`}
        style={{ aspectRatio: '9 / 16' }}
      >
        {/* ====================================================================
            TOP 18% SAFE ZONE — Status + Boss HP Bar + 3-Second Vietnamese Guide
            ==================================================================== */}
        <header className="relative z-20 flex h-[18%] shrink-0 flex-col justify-between border-b border-[#d99b26]/30 bg-[#080c19] px-3.5 py-2.5">
          {/* Row 1: Compact Stream Status & Controls */}
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold tracking-wide">
            <div className="flex min-w-0 items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-[4px] border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                  isDemoMode
                    ? 'border-[#d99b26]/60 bg-[#d99b26]/15 text-[#fbbf24]'
                    : connState === 'connected'
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                      : 'border-red-500/50 bg-red-500/15 text-red-300'
                }`}
              >
                <Radio className="h-3 w-3" />
                {isDemoMode ? 'DEMO' : connState === 'connected' ? 'LIVE' : 'WAIT'}
              </span>
              <span className="truncate font-bold text-slate-200">
                {room ? `@${room}` : statusMessage}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-2.5 text-slate-300 tabular-nums">
              <span className="inline-flex items-center gap-1" title="Người xem">
                <Users className="h-3 w-3 text-cyan-400" />
                {formatCompactNumber(viewerCount)}
              </span>
              <span className="inline-flex items-center gap-1" title="Lượt thích">
                <Heart className="h-3 w-3 text-[#ff4d00]" />
                {formatCompactNumber(totalLikes)}
              </span>
              {!obsFlags.cleanObs && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowConfigDrawer((v) => !v)}
                    className="rounded-[4px] border border-slate-700/80 bg-[#0d1326] p-1 text-slate-300 transition-colors hover:border-[#d99b26] hover:text-[#fbbf24]"
                    title="Cài đặt Bridge / Demo"
                    aria-label="Cài đặt Bridge"
                  >
                    <Settings className="h-3.5 w-3.5" />
                  </button>
                  {onExit && (
                    <button
                      type="button"
                      onClick={onExit}
                      className="rounded-[4px] border border-slate-700/80 bg-[#0d1326] p-1 text-slate-300 transition-colors hover:border-red-500 hover:text-red-300"
                      title="Thoát chế độ Live"
                      aria-label="Thoát chế độ Live"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Row 2: Boss HP Bar + Resonance Gauge */}
          <div className="space-y-1">
            <div className="flex items-baseline justify-between gap-2">
              <h1 className="truncate font-serif text-[13px] font-bold tracking-wide text-[#f3d082]">
                {bossName}
              </h1>
              <span className="shrink-0 font-mono text-[11px] font-bold text-slate-200 tabular-nums">
                {formatCompactNumber(bossHp)} / {formatCompactNumber(bossMaxHp)} ({hpPct.toFixed(2)}%)
              </span>
            </div>

            {/* Boss HP Track */}
            <div className="relative h-3 w-full overflow-hidden rounded-[4px] border border-[#d99b26]/45 bg-[#05070f]">
              <div
                className="h-full transition-[width] duration-200"
                style={{
                  width: `${hpPct}%`,
                  background: isInterruptOn
                    ? 'linear-gradient(90deg, #dc2626 0%, #f59e0b 100%)'
                    : 'linear-gradient(90deg, #991b1b 0%, #ff4d00 65%, #f59e0b 100%)',
                }}
              />
            </div>

            {/* Resonance + Pattern Interrupt Mini Strip */}
            <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
              <div className="flex flex-1 items-center gap-1.5">
                <Flame className="h-3 w-3 shrink-0 text-[#ff4d00]" />
                <span className="shrink-0 uppercase tracking-wider text-slate-300">Cộng Hưởng</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-[2px] bg-slate-800">
                  <div
                    className="h-full bg-[#00f0ff] transition-[width] duration-150"
                    style={{ width: `${resonancePct}%` }}
                  />
                </div>
              </div>
              <span
                className={`shrink-0 font-mono font-bold tabular-nums ${
                  isInterruptOn ? 'text-[#fbbf24]' : 'text-slate-400'
                }`}
              >
                {isInterruptOn
                  ? `PHÁ GIÁP x3 · ${interruptActiveSec}s`
                  : `Thiên Kiếp · ${formatCountdown(nextInterruptSec)}`}
              </span>
            </div>
          </div>

          {/* Row 3: Pinned Vietnamese 3-Second Viewer Guide */}
          <div className="rounded-[4px] border border-[#d99b26]/50 bg-[#12182b] px-2 py-1 text-center text-[10.5px] font-extrabold tracking-wider text-[#fde68a]">
            GÕ 1-4 CHỌN PHÁI · THẢ TIM ĐẬP BÚA · TẶNG QUÀ PHÁ GIÁP
          </div>
        </header>

        {/* ====================================================================
            CENTER 47% SAFE ZONE — Live 2.5D Stage + Gift Thunder + 3-Min Event
            ==================================================================== */}
        <main className="relative z-10 h-[47%] shrink-0 overflow-hidden bg-[#060914]">
          {use2DFallback ? (
            <CommunityPanoramicForgeCanvas
              ref={stageRef}
              bossHp={bossHp}
              bossMaxHp={bossMaxHp}
              activeStance={activeStance}
              gameState="playing"
              playerName={room ? `@${room}` : 'Đúc Thần Đài'}
              onHeroStrikeAction={handleManualHeroStrike}
              className="h-full w-full"
            />
          ) : (
            <CelestialForgeStage25D
              ref={stageRef}
              bossHp={bossHp}
              bossMaxHp={bossMaxHp}
              activeStance={activeStance}
              gameState="playing"
              playerName={room ? `@${room}` : 'Đúc Thần Đài'}
              vaultId={vaultId}
              onHeroStrikeAction={handleManualHeroStrike}
              onWebGLUnavailable={() => setUse2DFallback(true)}
              className="h-full w-full"
            />
          )}

          {/* Subtle top & bottom framing scrims inside center 47% */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-[#060914]/80 to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#060914]/90 to-transparent" />

          {/* 3-Minute Pattern Interrupt Countdown Banner */}
          {isInterruptOn && (
            <div className="pointer-events-none absolute inset-x-3 top-2.5 z-20 flex items-center justify-between rounded-[6px] border border-[#f59e0b] bg-[#1a0d07]/95 px-3 py-1.5">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-[#fbbf24]" />
                <div>
                  <div className="text-[11px] font-black uppercase tracking-wider text-[#fde68a]">
                    THIÊN KIẾP PHÁ GIÁP x3
                  </div>
                  <div className="text-[10px] text-amber-200/85">
                    Thả tim &amp; Gõ 1-4 nhân 3 sát thương ngay!
                  </div>
                </div>
              </div>
              <span className="font-mono text-lg font-black text-[#fbbf24] tabular-nums">
                {interruptActiveSec}s
              </span>
            </div>
          )}

          {/* Gift Thunder Highlight Banner */}
          {giftBanner && (
            <div
              key={giftBanner.id}
              className={`pointer-events-none absolute inset-x-3 z-20 flex items-center gap-2.5 rounded-[6px] border border-[#d99b26] bg-[#0b1020]/95 px-3 py-2 ${
                isInterruptOn ? 'top-16' : 'top-2.5'
              }`}
            >
              {giftBanner.avatarUrl ? (
                <img
                  src={giftBanner.avatarUrl}
                  alt={giftBanner.nickname}
                  className="h-9 w-9 shrink-0 rounded-[4px] border border-[#d99b26] object-cover"
                />
              ) : (
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] border border-[#d99b26] bg-[#1a1308] text-sm font-black text-[#fbbf24]">
                  {giftBanner.nickname.slice(0, 1).toUpperCase()}
                </div>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-xs font-extrabold text-white">
                    {giftBanner.nickname}
                  </span>
                  <span className="shrink-0 rounded-[3px] bg-[#d99b26]/20 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#fbbf24]">
                    THIÊN LÔI
                  </span>
                </div>
                <div className="truncate text-[11px] text-amber-200/90">
                  Tặng <strong className="text-white">{giftBanner.giftName}</strong> ×
                  {giftBanner.totalRepeatCount} · -{formatCompactNumber(giftBanner.damageDealt)} HP
                </div>
              </div>

              {giftBanner.giftPictureUrl && (
                <img
                  src={giftBanner.giftPictureUrl}
                  alt={giftBanner.giftName}
                  className="h-8 w-8 shrink-0 object-contain"
                />
              )}
            </div>
          )}

          {/* Sect Quick Legend along bottom-left of Center 47% (safe above bottom 35%) */}
          <div className="pointer-events-none absolute inset-x-3 bottom-2 z-20 flex items-center justify-between gap-2 text-[10px] font-bold">
            <div className="flex items-center gap-2 rounded-[4px] bg-[#060914]/85 px-2 py-1 text-slate-300">
              <span className="text-[#00F0FF]">1:Lôi</span>
              <span className="text-[#FF5500]">2:Hỏa</span>
              <span className="text-[#D99B26]">3:Trọng</span>
              <span className="text-[#10B981]">4:Huyền</span>
            </div>
            <div className="rounded-[4px] bg-[#060914]/85 px-2 py-1 font-mono text-slate-300 tabular-nums">
              {activePeerCount}/{MAX_ACTIVE_PEERS} Thợ Rèn · {formatCompactNumber(sessionTotalDamage)} DMG
            </div>
          </div>
        </main>

        {/* ====================================================================
            BOTTOM 35% SAFE ZONE — Clean & Minimal for Native TikTok Chat + Icons
            ==================================================================== */}
        <footer className="relative z-10 flex h-[35%] shrink-0 flex-col justify-start border-t border-[#d99b26]/20 bg-[#060914] px-3.5 pt-2.5">
          {/* Top-edge compact whisper feed (max 4 visible lines out of 12-item ring buffer)
              Leaves bottom ~25% completely clear for TikTok native chat & right-side icon rail */}
          <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            <span>Chiến Báo Trực Tiếp</span>
            <span className="font-mono text-[#d99b26]/80">PHATROI.COM</span>
          </div>

          <div className="max-w-[78%] space-y-1 overflow-hidden">
            {tickerItems.length === 0 ? (
              <div className="text-[11px] text-slate-500">
                Đang chờ đạo hữu gõ 1-4 hoặc thả tim trên TikTok Live...
              </div>
            ) : (
              tickerItems.slice(0, 4).map((item) => (
                <div
                  key={item.id}
                  className="flex items-baseline gap-1.5 truncate text-[11px] leading-snug"
                >
                  <span
                    className="shrink-0 font-bold"
                    style={{ color: item.accentColor }}
                  >
                    {item.actor}:
                  </span>
                  <span className="truncate text-slate-300">{item.detail}</span>
                </div>
              ))
            )}
          </div>
        </footer>

        {/* ====================================================================
            OPTIONAL STREAMER CONFIG DRAWER (Hidden in OBS clean mode)
            ==================================================================== */}
        {showConfigDrawer && !obsFlags.cleanObs && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
            <div className="w-full max-w-[340px] rounded-[6px] border border-[#d99b26]/50 bg-[#0b1020] p-4 text-xs text-slate-200">
              <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
                <h2 className="font-serif text-sm font-bold text-[#f3d082]">
                  Cấu Hình TikTok Live OBS
                </h2>
                <button
                  type="button"
                  onClick={() => setShowConfigDrawer(false)}
                  className="rounded-[4px] p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                  aria-label="Đóng"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleApplyConfig} className="space-y-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                    TikTok Username (không cần @)
                  </label>
                  <input
                    type="text"
                    value={draftRoom}
                    onChange={(e) => setDraftRoom(e.target.value)}
                    placeholder="phatroi_official"
                    className="w-full rounded-[4px] border border-slate-700 bg-[#060914] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#d99b26]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                    Local Bridge WebSocket URL
                  </label>
                  <input
                    type="text"
                    value={draftBridgeUrl}
                    onChange={(e) => setDraftBridgeUrl(e.target.value)}
                    placeholder="ws://localhost:8788"
                    className="w-full rounded-[4px] border border-slate-700 bg-[#060914] px-2.5 py-1.5 font-mono text-xs text-white outline-none focus:border-[#d99b26]"
                  />
                </div>

                <label className="flex cursor-pointer items-center justify-between rounded-[4px] border border-slate-800 bg-[#080d1a] px-2.5 py-2">
                  <span className="text-[11px] text-slate-300">
                    Đồng bộ sát thương lên Server (3s/lần)
                  </span>
                  <input
                    type="checkbox"
                    checked={syncToServer}
                    onChange={(e) => setSyncToServer(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#d99b26]"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="submit"
                    className="rounded-[4px] bg-[#d99b26] px-3 py-1.5 font-bold text-[#060914] hover:bg-[#f59e0b]"
                  >
                    Kết nối Live
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsDemoMode(true);
                      setSyncToServer(false);
                      setShowConfigDrawer(false);
                    }}
                    className="rounded-[4px] border border-slate-700 bg-[#121a30] px-3 py-1.5 font-bold text-slate-200 hover:border-[#d99b26]"
                  >
                    Chạy Demo
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    triggerPatternInterrupt();
                    setShowConfigDrawer(false);
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-[4px] border border-[#ff4d00]/50 bg-[#1d0e0a] px-3 py-1.5 font-bold text-amber-300 hover:bg-[#2a130c]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Test Thiên Kiếp Phá Giáp x3 (30s)
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

import { SectRace, SECTS, zeroScores, racePercentages } from '../game/sectRace';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Crown,
  Flame,
  Hammer,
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
import { soundEngine } from '../game/audio';
import {
  LiveRoomProgression,
  type LiveRoomSnapshot,
  type LiveRoomUpdateResult,
} from '../game/liveRoomProgression';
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
const AUTO_FORGE_IDLE_MS = 1_200;
const AUTO_FORGE_FEVER_MS = 600;

const SECT_META: Record<
  TikTokSectId,
  {
    label: string;
    short: string;
    color: string;
    stance: StanceKey;
    skinId: string;
    bannerTitle: string;
  }
> = {
  thunder: {
    label: 'Lôi Đỉnh',
    short: 'LÔI',
    color: '#9ac8d9',
    stance: 'Q',
    skinId: 'skin_thunder_god',
    bannerTitle: 'LÔI ĐỈNH GIÁNG SÉT',
  },
  fire: {
    label: 'Xích Lô',
    short: 'HỎA',
    color: '#ec976c',
    stance: 'W',
    skinId: 'skin_flame_lord',
    bannerTitle: 'XÍCH LÔ LỬA BÙNG',
  },
  gravity: {
    label: 'Trấn Nhạc',
    short: 'TRỌNG',
    color: '#D99B26',
    stance: 'E',
    skinId: 'skin_mountain_robe',
    bannerTitle: 'TRẤN NHẠC PHÁ GIÁP',
  },
  mystic: {
    label: 'Huyền Chung',
    short: 'HUYỀN',
    color: '#93b6a0',
    stance: 'R',
    skinId: 'skin_mystic_fairy',
    bannerTitle: 'HUYỀN CHUNG CỘNG HƯỞNG',
  },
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
  const [activeSect, setActiveSect] = useState<TikTokSectId>('thunder');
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
  const lastSfxAtRef = useRef<number>(0);
  const lastViewerActivityAtRef = useRef<number>(0);
  const autoStrikeCountRef = useRef<number>(0);
  const activeStanceRef = useRef<StanceKey>('Q');
  activeStanceRef.current = activeStance;

  // Shared Live Room Forge Progression (Cấp Lò Buổi Live + Top 3 Khán Giả)
  const roomProgressionRef = useRef<LiveRoomProgression>(new LiveRoomProgression());
  const [roomSnap, setRoomSnap] = useState<LiveRoomSnapshot>(() =>
    roomProgressionRef.current.getSnapshot()
  );

  const playLiveSfx = useCallback(
    (
      grade: 'PERFECT' | 'GREAT',
      stance: StanceKey,
      overdrive: boolean = false,
      force: boolean = false
    ) => {
      const now = Date.now();
      if (!force && now - lastSfxAtRef.current < 95) return;
      lastSfxAtRef.current = now;
      soundEngine.playAnvilStrike(grade, stance, overdrive, interruptActiveRef.current);
    },
    []
  );

  // Auto-enable Web Audio & BGM for OBS / TikTok LIVE Studio Browser Source
  useEffect(() => {
    soundEngine.setMuted(false);
    soundEngine.setBgmVolume(0.24);
    void soundEngine.unlockAudio();

    const unlockOnce = () => {
      void soundEngine.unlockAudio();
    };
    window.addEventListener('pointerdown', unlockOnce, { once: true });
    window.addEventListener('keydown', unlockOnce, { once: true });

    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
      soundEngine.pauseBgm();
    };
  }, []);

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
    const roomMult = roomProgressionRef.current.getDamageMultiplier();
    const interruptMult = interruptActiveRef.current ? 3 : 1;
    const finalDamage = Math.round(rawDamage * roomMult * interruptMult);

    setBossHp((prev) => {
      const next = Math.max(0, prev - finalDamage);
      if (isDemoModeRef.current && next === 0 && prev > 0) {
        setTimeout(() => {
          setBossHp((curr) => (curr === 0 ? BOSS_FLOOR_1_MAX_HP : curr));
        }, 3000);
      }
      return next;
    });
    setSessionTotalDamage((prev) => prev + finalDamage);

    pendingDamageRef.current += finalDamage;
    pendingShatterRef.current += shatterPoints * interruptMult;
    pendingStrikesRef.current += 1;

    return finalDamage;
  }, []);

  const handleRoomProgressionUpdate = useCallback(
    (result: LiveRoomUpdateResult) => {
      setRoomSnap(result.snapshot);
      if (result.leveledUp) {
        soundEngine.playGlobalBurstFanfare();
        stageRef.current?.triggerThunderStorm(3, 1.7);
        stageRef.current?.triggerPeerWave();
        const detail = result.milestoneUnlocked
          ? `Mở khóa ${result.milestoneUnlocked.title} · DMG ×${result.snapshot.damageMultiplier.toFixed(2)}`
          : `Cả phòng tăng lực rèn · Sát thương ×${result.snapshot.damageMultiplier.toFixed(2)}`;
        stageRef.current?.spawnCombatText(
          `LÒ PHÒNG THĂNG CẤP LV.${result.snapshot.level}`,
          detail,
          '#F59E0B',
          '#FF4D00',
          true
        );
        pushTicker(
          'system',
          `LÒ PHÒNG LV.${result.snapshot.level}`,
          detail,
          '#F59E0B'
        );
      } else if (result.newLeader) {
        soundEngine.playComboStreakSound(12);
        stageRef.current?.spawnCombatText(
          'TÂN CHIẾN THẦN PHÒNG',
          `${result.newLeader.nickname} vươn lên #1 · ${formatCompactNumber(result.newLeader.damage)} DMG`,
          '#e0c184',
          '#c8a25a',
          true
        );
      }
    },
    [pushTicker]
  );

  const triggerPatternInterrupt = useCallback(() => {
    interruptActiveSecRef.current = PATTERN_INTERRUPT_DURATION_SEC;
    interruptActiveRef.current = true;
    nextInterruptSecRef.current = PATTERN_INTERRUPT_INTERVAL_SEC;
    setInterruptActiveSec(PATTERN_INTERRUPT_DURATION_SEC);
    setNextInterruptSec(PATTERN_INTERRUPT_INTERVAL_SEC);
    soundEngine.playGlobalBurstFanfare();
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
      'KÍCH HOẠT PHÁ GIÁP x3 TRONG 30 GIÂY.',
      '#F59E0B'
    );
  }, [pushTicker]);

  const [scores, setScores] = useState(zeroScores);
  const race = useRef(new SectRace());
  const percentages = racePercentages(scores);
  useEffect(() => {
    race.current = new SectRace();
    setScores(zeroScores());
    setRoomSnap(roomProgressionRef.current.reset());
    pendingDamageRef.current = 0;
    pendingShatterRef.current = 0;
    pendingStrikesRef.current = 0;
  }, [room, isDemoMode, bridgeUrl]);

  // Living Center Hero Auto-Forge Rhythm: keeps @room hammering steadily even when chat is quiet
  useEffect(() => {
    let timerId: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;

    const tickAutoForge = () => {
      if (disposed) return;
      autoStrikeCountRef.current += 1;
      const isHot = interruptActiveRef.current;
      const autoDmg = applyDamageLocally(roomProgressionRef.current.getSnapshot().autoStrikeDamage, 1);

      stageRef.current?.triggerHeroStrike(isHot);
      stageRef.current?.triggerAutoForgeStrike(autoDmg);

      // Gentle rhythmic anvil tap when no viewer SFX occurred in the last 1.5s
      const now = Date.now();
      if (now - lastViewerActivityAtRef.current > 1_500) {
        if (autoStrikeCountRef.current % 2 === 0 || isHot) {
          playLiveSfx('GREAT', activeStanceRef.current, false, false);
        } else {
          soundEngine.beatClick(0, true);
        }
      }

      handleRoomProgressionUpdate(roomProgressionRef.current.addXp(isHot ? 14 : 8));

      const nextDelay = isHot ? AUTO_FORGE_FEVER_MS : AUTO_FORGE_IDLE_MS;
      timerId = setTimeout(tickAutoForge, nextDelay);
    };

    timerId = setTimeout(tickAutoForge, AUTO_FORGE_IDLE_MS);
    return () => {
      disposed = true;
      if (timerId) clearTimeout(timerId);
    };
  }, [applyDamageLocally, handleRoomProgressionUpdate, playLiveSfx]);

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
          lastViewerActivityAtRef.current = Date.now();
          const peer = upsertPeerSlot(event.uniqueId, event.nickname, event.sect);
          if (event.sect) {
            race.current.select(event.uniqueId, event.sect);
            setActiveSect(event.sect);
            setActiveStance(sectToStanceKey(event.sect));
          }

          if (event.isStrikeCommand || event.sect) {
            const dmg = applyDamageLocally(event.sect ? 1_450 : 950, event.sect === 'gravity' ? 4 : 2);
            setScores(race.current.credit(event.uniqueId, dmg));
            handleRoomProgressionUpdate(
              roomProgressionRef.current.recordViewerContribution({
                uniqueId: event.uniqueId,
                nickname: event.nickname,
                damage: dmg,
                xpGain: event.sect ? 65 : 45,
                sect: peer.sect,
              })
            );
            playLiveSfx(event.sect ? 'PERFECT' : 'GREAT', peer.stance, Boolean(event.sect) || interruptActiveRef.current, Boolean(event.sect));
            stageRef.current?.triggerRemotePeerStrike({
              peerId: peer.peerId,
              name: peer.name,
              slotIndex: peer.slotIndex,
              stance: peer.stance,
              damage: dmg,
              isGolden: Boolean(event.sect) || interruptActiveRef.current,
              isCrit: Boolean(event.sect),
            });

            if (event.sect) {
              const sectInfo = SECT_META[event.sect];
              // Distinct visual signature for 1 (Thunder), 2 (Fire), 3 (Gravity), 4 (Mystic)
              stageRef.current?.triggerHeroStrike(event.sect !== 'gravity');
              if (event.sect === 'thunder') {
                stageRef.current?.triggerThunderStorm(2, 1.5);
              } else if (event.sect === 'fire') {
                stageRef.current?.triggerThunderStorm(1, 1.25);
              } else if (event.sect === 'gravity') {
                stageRef.current?.triggerPeerWave();
              } else if (event.sect === 'mystic') {
                soundEngine.playComboStreakSound(10);
                stageRef.current?.triggerPeerWave();
                stageRef.current?.triggerThunderStorm(1, 1.15);
              }
              stageRef.current?.spawnCombatNumber(
                dmg,
                'PERFECT',
                interruptActiveRef.current ? 3 : 2,
                event.sect === 'fire' || event.sect === 'thunder',
                event.sect === 'mystic' || interruptActiveRef.current,
                peer.stance
              );
              stageRef.current?.spawnCombatText(
                sectInfo.bannerTitle,
                `${event.nickname} nhập ${sectInfo.label} · -${formatCompactNumber(dmg)} HP`,
                sectInfo.color,
                sectInfo.color,
                event.sect !== 'fire'
              );
              pushTicker(
                'chat',
                event.nickname,
                `[${sectInfo.short}] ${event.comment}`,
                sectInfo.color
              );
            } else {
              stageRef.current?.triggerHeroStrike(false);
              stageRef.current?.spawnCombatNumber(
                dmg,
                'GREAT',
                interruptActiveRef.current ? 3 : 1,
                false,
                interruptActiveRef.current,
                peer.stance
              );
              pushTicker('chat', event.nickname, event.comment, '#ece5d8');
            }
          } else {
            soundEngine.playStanceSwitch(peer.stance);
            handleRoomProgressionUpdate(roomProgressionRef.current.addXp(15));
            pushTicker('chat', event.nickname, event.comment, '#a69c8e');
          }
          break;
        }

        case 'like_batch': {
          lastViewerActivityAtRef.current = Date.now();
          setTotalLikes(event.totalLikes);
          const dmg = applyDamageLocally(Math.max(1, event.count) * 180, Math.ceil(event.count / 5));
          setScores(race.current.likes(event.topUsers, event.count, dmg));

          // Credit like damage across topUsers proportionally into Top 3 MVP + Room XP
          const likeXp = Math.max(6, event.count * 6);
          const totalTopCount = event.topUsers.reduce((acc, u) => acc + Math.max(1, u.count), 0);
          if (event.topUsers.length > 0 && totalTopCount > 0) {
            event.topUsers.forEach((u, idx) => {
              const shareDmg = Math.round(dmg * (Math.max(1, u.count) / totalTopCount));
              handleRoomProgressionUpdate(
                roomProgressionRef.current.recordViewerContribution({
                  uniqueId: u.uniqueId,
                  nickname: u.nickname,
                  damage: shareDmg,
                  xpGain: idx === 0 ? likeXp : 0,
                  strikes: Math.max(1, u.count),
                })
              );
            });
          } else {
            handleRoomProgressionUpdate(roomProgressionRef.current.addXp(likeXp));
          }

          // Advance resonance gauge via ref so stage side effects stay strictly outside state updaters
          const nextResonance = resonanceChargeRef.current + event.count;
          if (nextResonance >= RESONANCE_GOAL) {
            const remainder = nextResonance % RESONANCE_GOAL;
            resonanceChargeRef.current = remainder;
            setResonanceCharge(remainder);
            playLiveSfx('PERFECT', 'Q', true, true);
            soundEngine.playGlobalBurstFanfare();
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
            playLiveSfx(event.count >= 15 ? 'PERFECT' : 'GREAT', 'Q', false);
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
          lastViewerActivityAtRef.current = Date.now();
          const peer = upsertPeerSlot(event.uniqueId, event.nickname);
          const unitDiamonds = Math.max(1, event.diamondCost || 1);
          const tier = event.giftTier ?? (unitDiamonds >= 100 ? 'counter' : unitDiamonds >= 10 ? 'surge' : 'break');
          const multiplier = tier === 'counter' ? 5 : tier === 'surge' ? 1.8 : 1;
          const deltaDiamonds = event.deltaCount * unitDiamonds;
          const dmg =
            deltaDiamonds > 0
              ? applyDamageLocally(deltaDiamonds * 450 * multiplier, Math.max(5, deltaDiamonds * 2))
              : 0;

          setScores(race.current.credit(event.uniqueId, dmg));
          if (dmg > 0) {
            handleRoomProgressionUpdate(
              roomProgressionRef.current.recordViewerContribution({
                uniqueId: event.uniqueId,
                nickname: event.nickname,
                damage: dmg,
                xpGain: Math.max(80, deltaDiamonds * 250),
                sect: peer.sect,
                strikes: Math.max(1, event.deltaCount),
              })
            );
          }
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
              playLiveSfx('PERFECT', peer.stance, true, true);
              if (isHeavy) soundEngine.playGlobalBurstFanfare();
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
              giftName: event.giftName + (tier === 'counter' ? ' · Phản chấn ×5' : tier === 'surge' ? ' · Bạch nhiệt ×1,8' : ' · Phá giáp'),
              giftPictureUrl: event.giftPictureUrl,
              totalRepeatCount: event.totalRepeatCount,
              diamondCost: event.diamondCost,
              damageDealt:
                event.totalRepeatCount * unitDiamonds * 450 * multiplier * (interruptActiveRef.current ? 3 : 1),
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
          lastViewerActivityAtRef.current = Date.now();
          const peer = upsertPeerSlot(event.uniqueId, event.nickname);
          const dmg = applyDamageLocally(event.type === 'share' ? 4_500 : 2_800, 5);
          setScores(race.current.credit(event.uniqueId, dmg));
          handleRoomProgressionUpdate(
            roomProgressionRef.current.recordViewerContribution({
              uniqueId: event.uniqueId,
              nickname: event.nickname,
              damage: dmg,
              xpGain: event.type === 'share' ? 180 : 120,
              sect: peer.sect,
            })
          );
          soundEngine.playComboStreakSound(6);
          playLiveSfx('PERFECT', peer.stance, false, true);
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
            event.type === 'share' ? 'Chia sẻ Live · Sét Cộng Hưởng.' : 'Theo dõi kênh · Nhập Trận.',
            '#93b6a0'
          );
          break;
        }
      }
    },
    [applyDamageLocally, handleRoomProgressionUpdate, playLiveSfx, pushTicker, upsertPeerSlot]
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
    void soundEngine.unlockAudio();
    const dmg = applyDamageLocally(2_400, 3);
    playLiveSfx(interruptActiveRef.current ? 'PERFECT' : 'GREAT', activeStance, interruptActiveRef.current, true);
    stageRef.current?.triggerHeroStrike(interruptActiveRef.current);
    stageRef.current?.spawnCombatNumber(
      dmg,
      interruptActiveRef.current ? 'PERFECT' : 'GREAT',
      interruptActiveRef.current ? 3 : 1,
      interruptActiveRef.current,
      interruptActiveRef.current,
      activeStance
    );
  }, [activeStance, applyDamageLocally, playLiveSfx]);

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
      className={`fixed inset-0 flex items-center justify-center overflow-hidden text-pt-ivory ${
        obsFlags.transparent ? 'bg-transparent' : 'bg-pt-ink'
      }`}
      data-testid="live-overlay-916-root"
    >
      {/* Strict 9:16 Vertical Canvas (1080:1920 fit the shorter dimension in OBS or mobile) */}
      <div
        className={`relative flex h-[min(100dvh,177.77778vw)] w-full max-w-[calc(100dvh*9/16)] flex-col overflow-hidden border-x border-pt-hairline ${
          obsFlags.transparent ? 'bg-transparent' : 'bg-pt-ink'
        }`}
        style={{ aspectRatio: '9 / 16' }}
      >
        {/* ====================================================================
            TOP 18% SAFE ZONE — Status + Boss HP Bar + 3-Second Vietnamese Guide
            ==================================================================== */}
        <header className="pt-hud-strip relative z-20 flex h-[max(124px,18%)] shrink-0 flex-col justify-between px-3 py-1.5">
          {/* Row 1: Compact Stream Status & Controls */}
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold tracking-wide">
            <div className="flex min-w-0 items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-[4px] border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                  isDemoMode
                    ? 'border-pt-hairline-strong bg-pt-stone text-pt-brass-bright'
                    : connState === 'connected'
                      ? 'border-pt-jade/55 bg-pt-stone text-pt-jade'
                      : 'border-pt-cinnabar/60 bg-pt-stone text-pt-cinnabar-bright'
                }`}
              >
                <Radio className="h-3 w-3" />
                {isDemoMode ? 'DEMO' : connState === 'connected' ? 'LIVE' : 'WAIT'}
              </span>
              <span className="truncate font-bold text-pt-ivory-bright">
                {room ? `@${room}` : statusMessage}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-2.5 text-pt-ash tabular-nums">
              <span className="inline-flex items-center gap-1" title="Người xem">
                <Users className="h-3 w-3 text-pt-brass" />
                {formatCompactNumber(viewerCount)}
              </span>
              <span className="inline-flex items-center gap-1" title="Lượt thích">
                <Heart className="h-3 w-3 text-pt-cinnabar-bright" />
                {formatCompactNumber(totalLikes)}
              </span>
              {!obsFlags.cleanObs && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowConfigDrawer((v) => !v)}
                    className="pt-tactile rounded-[4px] border border-pt-hairline bg-pt-stone p-1 text-pt-ash hover:border-pt-brass hover:text-pt-brass-bright cursor-pointer"
                    title="Cài đặt Bridge / Demo"
                    aria-label="Cài đặt Bridge"
                  >
                    <Settings className="h-3.5 w-3.5" />
                  </button>
                  {onExit && (
                    <button
                      type="button"
                      onClick={onExit}
                      className="pt-tactile rounded-[4px] border border-pt-hairline bg-pt-stone p-1 text-pt-ash hover:border-pt-cinnabar hover:text-pt-cinnabar-bright cursor-pointer"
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
              <h1 className="truncate font-display text-[13px] font-bold tracking-wide text-pt-brass-bright">
                {bossName}
              </h1>
              <span className="shrink-0 font-tech text-[11px] font-bold text-pt-ivory tabular-nums">
                {formatCompactNumber(bossHp)} / {formatCompactNumber(bossMaxHp)} ({hpPct.toFixed(2)}%)
              </span>
            </div>

            {/* Boss HP Track */}
            <div className="relative h-2.5 w-full overflow-hidden rounded-[3px] border border-pt-hairline-strong bg-pt-stone-deep">
              <div
                className="h-full transition-[width] duration-200"
                style={{
                  width: `${hpPct}%`,
                  background: isInterruptOn
                    ? 'linear-gradient(90deg, #b84231 0%, #e0c184 100%)'
                    : 'linear-gradient(90deg, #8a2c20 0%, #b84231 65%, #c8a25a 100%)',
                }}
              />
            </div>

            {/* Resonance + Pattern Interrupt Mini Strip */}
            <div className="flex items-center justify-between gap-2 text-[10px] text-pt-ash">
              <div className="flex flex-1 items-center gap-1.5">
                <Flame className="h-3 w-3 shrink-0 text-pt-cinnabar-bright" />
                <span className="shrink-0 uppercase tracking-wider text-pt-ivory/85">Cộng Hưởng</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-[2px] bg-pt-stone-hover">
                  <div
                    className="h-full bg-pt-brass transition-[width] duration-150"
                    style={{ width: `${resonancePct}%` }}
                  />
                </div>
              </div>
              <span
                className={`shrink-0 font-tech font-bold tabular-nums ${
                  isInterruptOn ? 'text-pt-brass-bright' : 'text-pt-ash'
                }`}
              >
                {isInterruptOn
                  ? `PHÁ GIÁP x3 · ${interruptActiveSec}s`
                  : `Thiên Kiếp · ${formatCountdown(nextInterruptSec)}`}
              </span>
            </div>
          </div>

          {/* Row 3: Pinned Vietnamese 3-Second Viewer Guide */}
          <div className="rounded-[4px] border border-pt-hairline-strong bg-pt-stone px-2 py-1 text-center text-[10px] font-semibold tracking-[0.06em] text-pt-brass-bright">
            1–4 CHỌN PHÁI · THẢ TIM GÓP LỰC · QUÀ PHÁ GIÁP
          </div>
        </header>

        {/* ====================================================================
            CENTER 47% SAFE ZONE — Live 2.5D Stage + Gift Thunder + 3-Min Event
            ==================================================================== */}
        <main className="relative z-10 min-h-0 flex-1 overflow-hidden bg-pt-ink">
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
              equippedSkinId={SECT_META[activeSect].skinId}
              weaponTier={roomSnap.weaponTier}
              gameState="playing"
              playerName={room ? `@${room}` : 'Đúc Thần Đài'}
              vaultId={vaultId}
              onHeroStrikeAction={handleManualHeroStrike}
              onWebGLUnavailable={() => setUse2DFallback(true)}
              className="h-full w-full"
            />
          )}

          {/* Subtle top & bottom framing scrims inside center 47% */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-pt-ink/80 to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-pt-ink/90 to-transparent" />

          <div aria-label="Sát thương theo phái" className="pointer-events-none absolute inset-x-2 top-1 z-20 rounded-[4px] border border-pt-hairline bg-pt-basalt/92 px-2 py-1 text-[10px] tabular-nums">
            <div className="flex justify-between gap-1">
              {SECTS.map((key, i) => (
                <span
                  key={key}
                  className={
                    activeSect === key
                      ? 'rounded-[3px] bg-pt-stone-hover px-1 font-extrabold ring-1 ring-pt-brass/70'
                      : 'px-0.5 opacity-80'
                  }
                  style={{ color: SECT_META[key].color }}
                >
                  {i + 1} {SECT_META[key].label} {percentages[key]}%
                </span>
              ))}
            </div>
            <div className="mt-1 flex h-1 bg-pt-stone-hover rounded-[1px] overflow-hidden">
              {SECTS.map(key => <div key={key} style={{ width: percentages[key] + '%', backgroundColor: SECT_META[key].color }} />)}
            </div>
          </div>
          {/* 3-Minute Pattern Interrupt Compact Countdown Strip */}
          {isInterruptOn && (
            <div className="pointer-events-none absolute inset-x-2 top-9 z-20 flex items-center justify-between rounded-[4px] border border-pt-brass bg-pt-stone/92 px-2.5 py-1">
              <div className="flex min-w-0 items-center gap-1.5">
                <Zap className="h-3.5 w-3.5 shrink-0 text-pt-brass-bright" />
                <span className="truncate text-[10px] font-black uppercase tracking-wider text-pt-brass-bright">
                  THIÊN KIẾP PHÁ GIÁP ×3 · THẢ TIM &amp; GÕ 1–4
                </span>
              </div>
              <span className="shrink-0 font-tech text-xs font-black text-pt-brass-bright tabular-nums">
                {interruptActiveSec}s
              </span>
            </div>
          )}

          {/* Gift Thunder Highlight Banner (docked low so Taotie Boss stays unobstructed) */}
          {giftBanner && (
            <div
              key={giftBanner.id}
              className="pointer-events-none absolute inset-x-2 bottom-8 z-20 flex items-center gap-2 rounded-[5px] border border-pt-brass bg-pt-basalt/95 px-2.5 py-1.5"
            >
              {giftBanner.avatarUrl ? (
                <img
                  src={giftBanner.avatarUrl}
                  alt={giftBanner.nickname}
                  className="h-9 w-9 shrink-0 rounded-[4px] border border-pt-brass object-cover"
                />
              ) : (
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] border border-pt-brass bg-pt-stone text-sm font-black text-pt-brass-bright">
                  {giftBanner.nickname.slice(0, 1).toUpperCase()}
                </div>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-xs font-extrabold text-pt-ivory-bright">
                    {giftBanner.nickname}
                  </span>
                  <span className="shrink-0 rounded-[3px] border border-pt-hairline-strong bg-pt-stone px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-pt-brass-bright">
                    THIÊN LÔI
                  </span>
                </div>
                <div className="truncate text-[11px] text-pt-ivory/90">
                  Tặng <strong className="text-pt-ivory-bright">{giftBanner.giftName}</strong> ×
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

          <div className="pointer-events-none absolute inset-x-2 bottom-1 flex justify-between gap-2 rounded-[4px] border-t border-t-pt-hairline bg-pt-ink/90 px-2 py-1 text-[10px]">
            <span className="truncate text-pt-ivory">{tickerItems[0] ? tickerItems[0].actor + ' · ' + tickerItems[0].detail : 'Chờ nhát búa đầu tiên'}</span>
            <span className="shrink-0 text-pt-brass-bright">{activePeerCount} thợ · {formatCompactNumber(sessionTotalDamage)} DMG</span>
          </div>
        </main>

        {/* ====================================================================
            ROOM CO-OP PROGRESSION + TOP 3 MVP STRIP (Sits cleanly above TikTok chat)
            ==================================================================== */}
        <section
          aria-label="Cấp Lò Buổi Live và Top 3 Khán Giả"
          className="relative z-20 shrink-0 border-t border-pt-hairline bg-pt-basalt/95 px-2.5 py-1.5 text-[10px] text-pt-ivory"
        >
          {/* Row 1: Cấp Lò Buổi Live + Vũ Khí + Thanh XP */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5">
              <Hammer className="h-3 w-3 shrink-0 text-pt-brass-bright" />
              <span className="shrink-0 font-tech font-bold text-pt-brass-bright">
                LÒ PHÒNG LV.{roomSnap.level}
              </span>
              <span className="truncate text-pt-ash">· {roomSnap.milestoneTitle}</span>
            </div>
            <span className="shrink-0 font-tech font-bold text-pt-ivory-bright tabular-nums">
              DMG ×{roomSnap.damageMultiplier.toFixed(2)}
            </span>
          </div>

          <div className="mt-1 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-[2px] bg-pt-stone-hover">
              <div
                className="h-full transition-[width] duration-200"
                style={{
                  width: `${roomSnap.xpProgressPct}%`,
                  background: 'linear-gradient(90deg, #9a7432 0%, #e0c184 100%)',
                }}
              />
            </div>
            <span className="shrink-0 font-tech text-[9.5px] text-pt-ash tabular-nums">
              {formatCompactNumber(roomSnap.xpInLevel)} / {formatCompactNumber(roomSnap.xpForNextLevel)} XP
            </span>
          </div>

          {/* Row 2: Top 3 Công Trạng Khán Giả */}
          <div className="mt-1.5 grid grid-cols-3 gap-1">
            {[0, 1, 2].map((idx) => {
              const entry = roomSnap.topViewers[idx];
              const rankColor =
                idx === 0
                  ? 'border-pt-brass/70 text-pt-brass-bright'
                  : idx === 1
                    ? 'border-pt-hairline-strong text-pt-ivory'
                    : 'border-pt-hairline text-pt-ash';
              const sectDot = entry?.sect ? SECT_META[entry.sect].color : '#c8a25a';
              return (
                <div
                  key={idx}
                  className={`flex min-w-0 items-center justify-between gap-1 rounded-[4px] border bg-pt-stone-deep/90 px-1.5 py-0.5 ${rankColor}`}
                >
                  <div className="flex min-w-0 items-center gap-1">
                    {idx === 0 ? (
                      <Crown className="h-2.5 w-2.5 shrink-0 text-pt-brass-bright" />
                    ) : (
                      <span className="shrink-0 font-tech text-[9px] font-bold">#{idx + 1}</span>
                    )}
                    {entry && (
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: sectDot }}
                      />
                    )}
                    <span className="truncate font-semibold text-pt-ivory">
                      {entry ? entry.nickname : 'Chờ công'}
                    </span>
                  </div>
                  {entry && (
                    <span className="shrink-0 font-tech text-[9px] text-pt-brass-bright tabular-nums">
                      {formatCompactNumber(entry.damage)}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* ====================================================================
            BOTTOM 24% SAFE ZONE — Clean & Minimal for Native TikTok Chat + Icons
            ==================================================================== */}
        <footer aria-hidden="true" className="h-[24%] shrink-0" />

        {/* ====================================================================
            OPTIONAL STREAMER CONFIG DRAWER (Hidden in OBS clean mode)
            ==================================================================== */}
        {showConfigDrawer && !obsFlags.cleanObs && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-pt-ink/85 p-4">
            <div className="pt-modal-sheet w-full max-w-[340px] p-4 text-xs text-pt-ivory">
              <div className="mb-3 flex items-center justify-between pt-hairline-b pb-2">
                <h2 className="font-display text-sm font-bold text-pt-brass-bright">
                  Cấu Hình TikTok Live OBS
                </h2>
                <button
                  type="button"
                  onClick={() => setShowConfigDrawer(false)}
                  className="pt-btn-ghost p-1 cursor-pointer"
                  aria-label="Đóng"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleApplyConfig} className="space-y-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-pt-ash">
                    TikTok Username (không cần @)
                  </label>
                  <input
                    type="text"
                    value={draftRoom}
                    onChange={(e) => setDraftRoom(e.target.value)}
                    placeholder="phatroi_official"
                    className="w-full rounded-[5px] border border-pt-hairline-strong bg-pt-ink px-2.5 py-1.5 text-xs text-pt-ivory-bright outline-none focus:border-pt-brass"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-pt-ash">
                    Local Bridge WebSocket URL
                  </label>
                  <input
                    type="text"
                    value={draftBridgeUrl}
                    onChange={(e) => setDraftBridgeUrl(e.target.value)}
                    placeholder="ws://localhost:8788"
                    className="w-full rounded-[5px] border border-pt-hairline-strong bg-pt-ink px-2.5 py-1.5 font-mono text-xs text-pt-ivory-bright outline-none focus:border-pt-brass"
                  />
                </div>

                <label className="flex cursor-pointer items-center justify-between rounded-[5px] border border-pt-hairline bg-pt-stone-deep px-2.5 py-2">
                  <span className="text-[11px] text-pt-ivory">
                    Đồng bộ sát thương lên Server (3s/lần)
                  </span>
                  <input
                    type="checkbox"
                    checked={syncToServer}
                    onChange={(e) => setSyncToServer(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#c8a25a]"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="submit"
                    className="pt-btn-brass px-3 py-1.5 text-xs cursor-pointer"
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
                    className="pt-btn-bronze px-3 py-1.5 text-xs cursor-pointer"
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
                  className="pt-tactile flex w-full items-center justify-center gap-1.5 rounded-[5px] border border-pt-cinnabar/55 bg-pt-stone px-3 py-1.5 font-bold text-pt-brass-bright hover:border-pt-cinnabar-bright hover:bg-pt-stone-hover cursor-pointer"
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

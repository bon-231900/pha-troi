import { boundedOffset } from '../../shared/daily';
import { useForgeRun } from './game/useForgeRun';
import { judgeStrike, parryWindow, quench, strikeRun, WARNING_MS } from './game/forgeRun';
import { RunRelicModal } from './components/RunRelicModal';
// Release build: silhouette-live-1793696800
const APP_BUILD_VER = '20261103-multiplayer-p2p-v8';
console.log('App build version:', APP_BUILD_VER);
import { useState, useEffect, useRef, useCallback, useMemo, lazy, Suspense } from 'react';
import {
  RealtimeRoomClient,
  PeerPresence,
  WorldStateSyncMessage,
} from './game/realtimeRoom';
import {
  StanceKey,
  JudgmentGrade,
  INITIAL_UPGRADES,
  INITIAL_SPIRIT_NODES,
  ForgeUpgrade,
  SpiritNode,
  calculateStrikeOutcome,
  calculateBasePower,
  calculateSpiritMultiplier,
  getUpgradeCost,
  canUnlockSpiritNode,
  HAMMER_STANCES,
  BOSS_FLOOR_1_MAX_HP,
  SHIELD_BREAK_DURATION_SEC,
  getAtmosphericSealLayer,
  CONTRIBUTION_TIERS,
  formatInteger,
  EquipmentItem,
  EquipmentSlotKey,
  ItemRarity,
  INITIAL_EQUIPPED_SLOTS,
  ensureAllEquippedSlots,
  MAX_INVENTORY_SLOTS,
  rollLootDrop,
  RuneGem,
  getTemperCost,
  temperEquipment,
  getAscensionCost,
  getUnlockedSockets,
  ascendEquipmentTier,
  getSalvageYield,
  calculateArsenalBonuses,
  checkForgeEquilibrium,
  getForgerRank,
  PlayerClassId,
  PLAYER_CLASSES,
  getPlayerClass,
  OVERDRIVE_TOTAL_CAP,
  StanceSkillNode,
  INITIAL_STANCE_SKILLS,
  canUnlockStanceSkill,
  calculateStanceSkillBonuses,
  getCelestialVault,
  BLACKSMITH_GUILDS,
  getGuild,
  QuenchType,
  QUENCH_OPTIONS,
  SECT_DEFAULT_SKIN,
  CHARACTER_SKINS,
  getSkinOrDefault,
  AutoForgeSettings,
  DEFAULT_AUTO_FORGE_SETTINGS,
  sanitizeAutoForgeSettings,
  getTotalForgeLevel,
  getPersonalFractureMaxHp,
  advancePersonalFracture,
  AUTO_FORGE_UNLOCK_LEVELS,
  getAutoForgeSnapshot,
  calculateOfflineProgression,
  OfflineProgressionResult,
} from './game/rules';
import { soundEngine } from './game/audio';
import { hapticEngine } from './game/haptics';
import { safeStorage } from './game/storage';
import { TopBossHeader } from './components/TopBossHeader';
import { LeftTacticalPanel, CombatLogEntry, ChatMessage } from './components/LeftTacticalPanel';
import type { LeaderboardEntry } from './components/RightProgressionPanel';
import { LoadingScreen } from './components/LoadingScreen';
import {
  loadCharacterSlots,
  getActiveSlotId,
  setActiveSlotId,
  createCharacterInSlot,
  deleteCharacterSlot,
  updateActiveSlotProgress,
  updateCharacterSkinInSlot,
  CharacterProfile,
} from './game/characterSlots';
import { ClassSkillBar } from './components/ClassSkillBar';
import { MultiplayerClient } from './game/multiplayer';
import { serverSyncClient } from './game/serverSync';
import { googleAuthService, GoogleUserProfile } from './game/googleAuth';
import {
  CommunityPanoramicForgeCanvas,
  CommunityPanoramicForgeCanvasHandle,
} from './components/CommunityPanoramicForgeCanvas';
import {
  RenderModePreference,
  QualityTier,
  isWebGLAvailable,
  detectQualityTier,
  resolveEffectiveRenderMode,
} from './game/stage25dConfig';
import { resolveWeaponTierKey } from './game/modularCutout';
import { LootNotificationFeed, LootToastItem } from './components/LootNotificationFeed';
import { SkyOracleBanner } from './components/SkyOracleBanner';
import { Shield, X, Eye, EyeOff, Share2, Radio, LayoutGrid } from 'lucide-react';

const DailyTrial = lazy(() => import('./components/DailyTrial'));
const CelestialForgeStage25D = lazy(() =>
  import('./components/CelestialForgeStage25D').then((m) => ({
    default: m.CelestialForgeStage25D,
  }))
);
const LandingHub = lazy(() =>
  import('./components/LandingHub').then((m) => ({ default: m.LandingHub }))
);
const LiveOverlayStage916 = lazy(() =>
  import('./components/LiveOverlayStage916').then((m) => ({ default: m.LiveOverlayStage916 }))
);
const FlexCardModal = lazy(() =>
  import('./components/FlexCardModal').then((m) => ({ default: m.FlexCardModal }))
);
const RightProgressionPanel = lazy(() =>
  import('./components/RightProgressionPanel').then((m) => ({ default: m.RightProgressionPanel }))
);
const StatusModal = lazy(() =>
  import('./components/StatusModal').then((m) => ({ default: m.StatusModal }))
);
const CharacterSelectionModal = lazy(() =>
  import('./components/CharacterSelectionModal').then((m) => ({ default: m.CharacterSelectionModal }))
);
const CharacterCreationModal = lazy(() =>
  import('./components/CharacterCreationModal').then((m) => ({ default: m.CharacterCreationModal }))
);
const ForgeGuideHelpModal = lazy(() =>
  import('./components/ForgeGuideHelpModal').then((m) => ({ default: m.ForgeGuideHelpModal }))
);
const BeginnerTutorialGuide = lazy(() =>
  import('./components/BeginnerTutorialGuide').then((m) => ({ default: m.BeginnerTutorialGuide }))
);
const OfflineMeditationModal = lazy(() =>
  import('./components/OfflineMeditationModal').then((m) => ({ default: m.OfflineMeditationModal }))
);

type GameState = 'title' | 'character_select' | 'playing' | 'paused' | 'gameover';
type AppRouteMode = 'hub' | 'play' | 'live';

interface InitialUrlRoute {
  mode: AppRouteMode;
  room: string;
  bridge: string;
  demo: boolean;
}

function parseUrlRoute(): InitialUrlRoute {
  if (typeof window === 'undefined') {
    return { mode: 'hub', room: '', bridge: 'ws://localhost:8788', demo: true };
  }
  const params = new URLSearchParams(window.location.search);
  const rawMode = (params.get('mode') || '').trim().toLowerCase();
  const room = (params.get('room') || '').trim();
  const bridgeParam = (params.get('bridge') || '').trim();
  const demoParam = params.get('demo');
  const autostart = params.get('autostart') === '1';

  const mode: AppRouteMode =
    rawMode === 'live'
      ? 'live'
      : rawMode === 'play' || autostart
        ? 'play'
        : 'hub';

  const demo = demoParam === '1' || (!room && !bridgeParam);
  return {
    mode,
    room,
    bridge: bridgeParam || 'ws://localhost:8788',
    demo,
  };
}

function updateUrlMode(nextMode: AppRouteMode, liveOpts?: { room?: string; bridge?: string; demo?: boolean }) {
  if (typeof window === 'undefined' || !window.history?.replaceState) return;
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete('autostart');
    url.searchParams.delete('tab');
    if (nextMode === 'hub') {
      url.searchParams.delete('mode');
      url.searchParams.delete('room');
      url.searchParams.delete('bridge');
      url.searchParams.delete('demo');
    } else if (nextMode === 'play') {
      url.searchParams.set('mode', 'play');
      url.searchParams.delete('room');
      url.searchParams.delete('bridge');
      url.searchParams.delete('demo');
    } else if (nextMode === 'live') {
      url.searchParams.set('mode', 'live');
      if (liveOpts?.room) url.searchParams.set('room', liveOpts.room);
      if (liveOpts?.bridge) url.searchParams.set('bridge', liveOpts.bridge);
      if (liveOpts?.demo) url.searchParams.set('demo', '1');
    }
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
  } catch {
    // Ignore history API errors on restricted origins
  }
}

const INITIAL_CHAT: ChatMessage[] = [
  { id: 1, sender: 'Chỉ dẫn', realm: 'Nhịp búa', content: 'Gõ khi vạch trắng đi qua dải đồng để đánh chính nhịp ×3,5.' },
  { id: 2, sender: 'Chỉ dẫn', realm: 'Phản chấn', content: 'Khi Thiên phạt tới, gõ đúng lúc hai vòng trùng nhau để phá 25% giáp riêng.' },
  { id: 3, sender: 'Chỉ dẫn', realm: 'Bạch nhiệt', content: 'Giữ nhiệt cá nhân trong khoảng 700–920°C để tăng sát thương ×1,8.' },
];

function getTimeString(): string {
  const d = new Date();
  const mins = String(d.getMinutes()).padStart(2, '0');
  const secs = String(d.getSeconds()).padStart(2, '0');
  return `${mins}:${secs}`;
}

function getInitialSaveString(): string | null {
  try {
    const storedProfileStr = safeStorage.getItem('phatroi_google_profile');
    if (storedProfileStr) {
      const prof = JSON.parse(storedProfileStr);
      if (prof?.googleId) {
        const accSave = safeStorage.getItem(`phatroi_account_${prof.googleId}`);
        if (accSave && accSave.length > 50 && accSave !== '{}') {
          return accSave;
        }
        return null;
      }
    }
    return safeStorage.getItem('phatroi_guest_save') || safeStorage.getItem('phatroi_save_v6');
  } catch {
    return null;
  }
}

export default function App() {
  const [initialRoute] = useState<InitialUrlRoute>(() => parseUrlRoute());
  const [appMode, setAppMode] = useState<AppRouteMode>(initialRoute.mode);
  const [liveRouteConfig, setLiveRouteConfig] = useState<{ room: string; bridge: string; demo: boolean }>({
    room: initialRoute.room,
    bridge: initialRoute.bridge,
    demo: initialRoute.demo,
  });
  const [dailyOpen, setDailyOpen] = useState(false);
  const [latency, setLatency] = useState(() => boundedOffset(Number(safeStorage.getItem('phatroi_latency'))));
  const [isFlexCardOpen, setIsFlexCardOpen] = useState<boolean>(false);

  const appModeRef = useRef<AppRouteMode>(appMode);
  appModeRef.current = appMode;
  const isFlexCardOpenRef = useRef<boolean>(isFlexCardOpen);
  isFlexCardOpenRef.current = isFlexCardOpen;

  const [gameState, setGameState] = useState<GameState>(() => {
    return initialRoute.mode === 'play' ? 'playing' : 'title';
  });

  // Boss & Multiplayer Raid State (De-inflated RPG integer numbers)
  const [bossHp, setBossHp] = useState<number>(() => {
    try {
      const s = getInitialSaveString();
      if (s) {
        const parsed = JSON.parse(s);
        const vaultId = typeof parsed.currentVaultId === 'number' && parsed.currentVaultId >= 1 && parsed.currentVaultId <= 9 ? parsed.currentVaultId : 1;
        const vault = getCelestialVault(vaultId);
        if (typeof parsed.bossHp === 'number' && parsed.bossHp >= 10_000_000 && parsed.bossHp <= vault.maxHp) {
          return parsed.bossHp;
        }
        return vault.maxHp;
      }
    } catch {}
    return BOSS_FLOOR_1_MAX_HP;
  });
  const [bossTrailHp, setBossTrailHp] = useState<number>(bossHp);

  // Smooth fighting-game style Boss Ghost Trail HP decay (No visual jump)
  useEffect(() => {
    if (bossTrailHp > bossHp) {
      const step = Math.max(1, Math.round((bossTrailHp - bossHp) * 0.18));
      const t = setTimeout(() => {
        setBossTrailHp((prev) => Math.max(bossHp, prev - step));
      }, 35);
      return () => clearTimeout(t);
    }
  }, [bossHp, bossTrailHp]);
  const [bossShieldPct, setBossShieldPct] = useState<number>(100.0);
  const [globalCountdownSec, setGlobalCountdownSec] = useState<number>(180);
  const [globalSynergyPct, setGlobalSynergyPct] = useState<number>(74.0);
  const [globalBurstActive, setGlobalBurstActive] = useState<boolean>(false);
  const [activeForgersCount, setActiveForgersCount] = useState<number>(1);
  const [isServerSynced, setIsServerSynced] = useState<boolean>(false);
  const [googleUser, setGoogleUser] = useState<GoogleUserProfile | null>(() => googleAuthService.getProfile());
  const [playerId] = useState<string>(() => {
    const saved = safeStorage.getItem('phatroi_user');
    if (saved) return saved;
    const created = `Tho_Ren_${Math.floor(Math.random() * 89999 + 10000)}`;
    safeStorage.setItem('phatroi_user', created);
    return created;
  });
  const [playerName, setPlayerName] = useState<string>(() => {
    const saved = safeStorage.getItem('phatroi_user_name');
    if (saved) return saved;
    return `Thợ Rèn #${playerId.slice(-4)}`;
  });
  const [activeSlotId, setActiveSlotIdState] = useState<1 | 2 | 3>(() => getActiveSlotId(googleUser?.googleId));
  const [characterSlots, setCharacterSlots] = useState<(CharacterProfile | null)[]>(() => loadCharacterSlots(googleUser?.googleId));
  const [creatingSlotId, setCreatingSlotId] = useState<(1 | 2 | 3) | null>(null);
  const pendingServerBatchRef = useRef({
    damage: 0,
    raidContribution: 0,
    shatterPoints: 0,
    furnaceCooling: 0,
    anvilRepair: 0,
  });

  // New Mechanics: Anvil Heat (Nhiệt) & Phá Giáp Resonance
  const [resonanceStrikes, setResonanceStrikes] = useState<number>(0); // 0 - 50 strikes
  const [isShieldBroken, setIsShieldBroken] = useState<boolean>(false);
  const [shieldBreakTimeLeft, setShieldBreakTimeLeft] = useState<number>(0);
  const [stanceWeave, setStanceWeave] = useState<{ previousStance: StanceKey; timeLeftSec: number } | null>(null);
  const [claimedMilestones, setClaimedMilestones] = useState<string[]>(() => {
    try {
      const s = getInitialSaveString();
      if (s) {
        const parsed = JSON.parse(s);
        if (Array.isArray(parsed.claimedMilestones)) return parsed.claimedMilestones;
      }
    } catch {}
    return [];
  });

  // Player Forge & Rhythm State
  const [activeStance, setActiveStance] = useState<StanceKey>('Q');
  const activeStanceRef = useRef<StanceKey>(activeStance);
  activeStanceRef.current = activeStance;
  const [combo, setCombo] = useState<number>(0);
  const [maxCombo, setMaxCombo] = useState<number>(0);
  const [perfectCount, setPerfectCount] = useState<number>(0);
  const [overdriveCharge, setOverdriveCharge] = useState<number>(0);
  const [overdriveActive, setOverdriveActive] = useState<boolean>(false);
  const [overdriveTimeLeft, setOverdriveTimeLeft] = useState<number>(0);

  // Side Panels Collapsed State (Default closed for 100% unobstructed community panorama)
  const [leftPanelOpen, setLeftPanelOpen] = useState<boolean>(false);
  const [rightPanelOpen, setRightPanelOpen] = useState<boolean>(false);

  // Bottom-Right Corner Loot Drop Notification Feed
  const [lootToasts, setLootToasts] = useState<LootToastItem[]>([]);

  const addLootToast = useCallback((toast: Omit<LootToastItem, 'id' | 'timestamp'>) => {
    const id = `loot_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    setLootToasts((prev) => [
      { ...toast, id, timestamp: Date.now() },
      ...prev.slice(0, 3), // max 4 toasts
    ]);
  }, []);

  const dismissLootToast = useCallback((id: string) => {
    setLootToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Bottom HUD Visibility State (Can be toggled via H or button)
  const [hudVisible, setHudVisible] = useState<boolean>(() => {
    try {
      const saved = safeStorage.getItem('phatroi_hud_visible');
      if (saved !== null) return saved === 'true';
    } catch {}
    return true;
  });

  const toggleHudVisibility = useCallback(() => {
    setHudVisible((prev) => {
      const next = !prev;
      safeStorage.setItem('phatroi_hud_visible', String(next));
      return next;
    });
  }, []);

  // Graphics Render Mode (2.5D Three.js vs 2D Panoramic Canvas) & Hardware Tier Detection
  const [renderModePref, setRenderModePref] = useState<RenderModePreference>(() => {
    try {
      const saved = safeStorage.getItem('phatroi_render_mode');
      if (saved === 'auto' || saved === '25d' || saved === '2d') {
        return saved;
      }
    } catch {}
    return 'auto';
  });
  const [hardwareGraphicsProfile] = useState<{
    webglSupported: boolean;
    qualityTier: QualityTier;
  }>(() => {
    const webglSupported = isWebGLAvailable();
    const qualityTier = detectQualityTier({ webglSupported });
    return { webglSupported, qualityTier };
  });
  const [webglRuntimeFailed, setWebglRuntimeFailed] = useState<boolean>(false);

  const effectiveWebglSupported =
    hardwareGraphicsProfile.webglSupported && !webglRuntimeFailed;
  const effectiveRenderMode = resolveEffectiveRenderMode(
    renderModePref,
    hardwareGraphicsProfile.qualityTier,
    effectiveWebglSupported
  );

  const handleChangeRenderMode = useCallback((mode: RenderModePreference) => {
    setRenderModePref(mode);
    safeStorage.setItem('phatroi_render_mode', mode);
  }, []);

  const handleWebGLUnavailable = useCallback(() => {
    setWebglRuntimeFailed(true);
  }, []);

  // Network & Loading State (only show Forge loading curtain when entering Drop #01 directly)
  const [isOffline, setIsOffline] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState<boolean>(() => initialRoute.mode === 'play');

  // Resources & Progression: Starting at 0 TT per design spec
  const [linhThach, setLinhThach] = useState<number>(() => {
    try {
      const s = getInitialSaveString();
      if (s) {
        const parsed = JSON.parse(s);
        if (typeof parsed.linhThach === 'number') return parsed.linhThach;
      }
    } catch {}
    return 0; // Starts at 0 TT!
  });
  const [tinhHoa, setTinhHoa] = useState<number>(() => {
    try {
      const s = getInitialSaveString();
      if (s) {
        const parsed = JSON.parse(s);
        if (typeof parsed.tinhHoa === 'number') return parsed.tinhHoa;
      }
    } catch {}
    return 0; // Starts at 0 Hỏa Tủy!
  });
  const [ironDust, setIronDust] = useState<number>(() => {
    try {
      const s = getInitialSaveString();
      if (s) {
        const parsed = JSON.parse(s);
        if (typeof parsed.ironDust === 'number') return parsed.ironDust;
      }
    } catch {}
    return 0;
  });
  const [celestialStars, setCelestialStars] = useState<number>(() => {
    try {
      const s = getInitialSaveString();
      if (s) {
        const parsed = JSON.parse(s);
        if (typeof parsed.celestialStars === 'number') return parsed.celestialStars;
      }
    } catch {}
    return 0;
  });
  const [anvilPityCount, setAnvilPityCount] = useState<number>(() => {
    try {
      const s = getInitialSaveString();
      if (s) {
        const parsed = JSON.parse(s);
        if (typeof parsed.anvilPityCount === 'number') return parsed.anvilPityCount;
      }
    } catch {}
    return 0;
  });
  const [raidPityCount, setRaidPityCount] = useState<number>(() => {
    try {
      const s = getInitialSaveString();
      if (s) {
        const parsed = JSON.parse(s);
        if (typeof parsed.raidPityCount === 'number') return parsed.raidPityCount;
      }
    } catch {}
    return 0;
  });
  const [autoSalvageTiers, setAutoSalvageTiers] = useState<{ tierE: boolean; tierD: boolean; tierC: boolean }>(() => {
    try {
      const s = getInitialSaveString();
      if (s) {
        const parsed = JSON.parse(s);
        if (parsed.autoSalvageTiers) return parsed.autoSalvageTiers;
      }
    } catch {}
    return { tierE: false, tierD: false, tierC: false };
  });

  // Balance Patch v3.3: Single-Class Commitment & 4-Skill Kit
  const [playerClassId, setPlayerClassId] = useState<PlayerClassId | null>(() => {
    try {
      const s = getInitialSaveString();
      if (s) {
        const parsed = JSON.parse(s);
        if (parsed.playerClassId && PLAYER_CLASSES[parsed.playerClassId as PlayerClassId]) {
          return parsed.playerClassId as PlayerClassId;
        }
      }
      const savedClass = safeStorage.getItem('phatroi_player_class');
      if (savedClass && PLAYER_CLASSES[savedClass as PlayerClassId]) {
        return savedClass as PlayerClassId;
      }
    } catch {}
    return null;
  });

  useEffect(() => {
    if (playerClassId) setActiveStance(getPlayerClass(playerClassId).stanceKey);
  }, [playerClassId]);

  const [equippedSkinId, setEquippedSkinId] = useState<string>(() => {
    return getSkinOrDefault(safeStorage.getItem('phatroi_equipped_skin')).id;
  });

  const [skillCooldowns, setSkillCooldowns] = useState<{ W: number; E: number; R: number }>({
    W: 0,
    E: 0,
    R: 0,
  });
  const [furnaceOverheatTimeLeft, setFurnaceOverheatTimeLeft] = useState<number>(0);

  // Cooldown countdown timer
  useEffect(() => {
    const timer = setInterval(() => {
      setSkillCooldowns((prev) => {
        if (prev.W <= 0 && prev.E <= 0 && prev.R <= 0) return prev;
        return {
          W: Math.max(0, Number((prev.W - 0.2).toFixed(1))),
          E: Math.max(0, Number((prev.E - 0.2).toFixed(1))),
          R: Math.max(0, Number((prev.R - 0.2).toFixed(1))),
        };
      });
      setFurnaceOverheatTimeLeft((prev) => Math.max(0, Number((prev - 0.2).toFixed(1))));
    }, 200);
    return () => clearInterval(timer);
  }, []);
  const [upgrades, setUpgrades] = useState<ForgeUpgrade[]>(() => {
    try {
      const s = getInitialSaveString();
      if (s) {
        const parsed = JSON.parse(s);
        if (Array.isArray(parsed.upgrades)) return parsed.upgrades;
      }
    } catch {}
    return INITIAL_UPGRADES;
  });
  const [spiritNodes, setSpiritNodes] = useState<SpiritNode[]>(() => {
    try {
      const s = getInitialSaveString();
      if (s) {
        const parsed = JSON.parse(s);
        if (Array.isArray(parsed.spiritNodes)) return parsed.spiritNodes;
      }
    } catch {}
    return INITIAL_SPIRIT_NODES;
  });
  const [playerTotalDamage, setPlayerTotalDamage] = useState<number>(() => {
    try {
      const s = getInitialSaveString();
      if (s) {
        const parsed = JSON.parse(s);
        if (typeof parsed.playerTotalDamage === 'number') return parsed.playerTotalDamage;
      }
    } catch {}
    return 0;
  });

  // Giai đoạn 1 Active-Idle: Thanh Phá Mảnh Cá Nhân, Auto-Forge 3 tầng & Offline Tọa Thiền
  const [personalFractureProgress, setPersonalFractureProgress] = useState<number>(() => {
    try {
      const s = getInitialSaveString();
      if (s) {
        const parsed = JSON.parse(s);
        if (typeof parsed.personalFractureProgress === 'number' && Number.isFinite(parsed.personalFractureProgress)) {
          return Math.max(0, parsed.personalFractureProgress);
        }
      }
    } catch {}
    return 0;
  });
  const personalFractureProgressRef = useRef<number>(personalFractureProgress);
  personalFractureProgressRef.current = personalFractureProgress;

  const [personalFractureCount, setPersonalFractureCount] = useState<number>(() => {
    try {
      const s = getInitialSaveString();
      if (s) {
        const parsed = JSON.parse(s);
        if (typeof parsed.personalFractureCount === 'number' && Number.isFinite(parsed.personalFractureCount)) {
          return Math.max(0, Math.floor(parsed.personalFractureCount));
        }
      }
    } catch {}
    return 0;
  });
  const personalFractureCountRef = useRef<number>(personalFractureCount);
  personalFractureCountRef.current = personalFractureCount;

  const [autoForgeSettings, setAutoForgeSettings] = useState<AutoForgeSettings>(() => {
    try {
      const s = getInitialSaveString();
      if (s) {
        const parsed = JSON.parse(s);
        return sanitizeAutoForgeSettings(parsed.autoForgeSettings);
      }
    } catch {}
    return { ...DEFAULT_AUTO_FORGE_SETTINGS };
  });
  const autoForgeSettingsRef = useRef<AutoForgeSettings>(autoForgeSettings);
  autoForgeSettingsRef.current = autoForgeSettings;

  const [offlineSummary, setOfflineSummary] = useState<OfflineProgressionResult | null>(null);
  const hasCheckedOfflineRef = useRef<boolean>(false);
  const autoHammerAccumulatorRef = useRef<number>(0);
  const autoLtAccumulatorRef = useRef<number>(0);
  const autoCastCooldownTickRef = useRef<number>(0);

  // World Raid v3.1 Mechanics States
  const [serverFurnaceHeat, setServerFurnaceHeat] = useState<number>(() => {
    try {
      const s = getInitialSaveString();
      if (s) {
        const parsed = JSON.parse(s);
        if (typeof parsed.serverFurnaceHeat === 'number') return parsed.serverFurnaceHeat;
      }
    } catch {}
    return 600;
  });

  const [serverAnvilHp, setServerAnvilHp] = useState<number>(() => {
    try {
      const s = getInitialSaveString();
      if (s) {
        const parsed = JSON.parse(s);
        if (typeof parsed.serverAnvilHp === 'number') return parsed.serverAnvilHp;
      }
    } catch {}
    return 10000;
  });

  const [activeArmorBreakPoints, setActiveArmorBreakPoints] = useState<number>(0);
  const [armorRegenFrozenTime, setArmorRegenFrozenTime] = useState<number>(0);

  const [raidContributionScore, setRaidContributionScore] = useState<number>(() => {
    try {
      const s = getInitialSaveString();
      if (s) {
        const parsed = JSON.parse(s);
        if (typeof parsed.raidContributionScore === 'number') return parsed.raidContributionScore;
      }
    } catch {}
    return 0;
  });

  const [phaseCheckActive, setPhaseCheckActive] = useState<boolean>(false);
  const [phaseCheckTimeLeft, setPhaseCheckTimeLeft] = useState<number>(0);
  const triggeredPhaseChecksRef = useRef<Record<string, boolean>>({});
  const anvilStrikeTickCounterRef = useRef<number>(0);
  const hasReceivedInitialSyncRef = useRef<boolean>(false);

  // ARPG Equipment & Backpack State (Procedural Drops & Affixes)
  const [equippedItems, setEquippedItems] = useState<Record<EquipmentSlotKey, EquipmentItem | null>>(() => {
    try {
      const s = getInitialSaveString();
      if (s) {
        const parsed = JSON.parse(s);
        return ensureAllEquippedSlots(parsed?.equippedItems);
      }
    } catch {}
    return ensureAllEquippedSlots(null);
  });

  const [inventory, setInventory] = useState<EquipmentItem[]>(() => {
    try {
      const s = getInitialSaveString();
      if (s) {
        const parsed = JSON.parse(s);
        if (Array.isArray(parsed.inventory)) {
          return parsed.inventory;
        }
      }
    } catch {}
    return [];
  });

  // Bag of Ancient Rune Gems (Phù Thạch Khảm Nạm)
  const [runePouch, setRunePouch] = useState<RuneGem[]>(() => {
    try {
      const s = getInitialSaveString();
      if (s) {
        const parsed = JSON.parse(s);
        if (Array.isArray(parsed.runePouch)) {
          return parsed.runePouch;
        }
      }
    } catch {}
    return [];
  });

  // Phase 2: Kỹ Pháp Tứ Thế & Stance Skills Progression
  const [stanceSkills, setStanceSkills] = useState<StanceSkillNode[]>(() => {
    try {
      const s = getInitialSaveString();
      if (s) {
        const parsed = JSON.parse(s);
        if (Array.isArray(parsed.stanceSkills) && parsed.stanceSkills.length === INITIAL_STANCE_SKILLS.length) {
          return parsed.stanceSkills;
        }
      }
    } catch {}
    return INITIAL_STANCE_SKILLS;
  });

  // Xích Lô [W] Burn DoT Stacks (0 - 80)
  const [burnStacks, setBurnStacks] = useState<number>(0);
  const goldenStreakRef = useRef<number>(0);

  // Beginner Tutorial & Onboarding Guide State
  // QUY TẮC CỐT LÕI: Chỉ hiển thị DUY NHẤT LẦN ĐẦU TIÊN cho người chơi mới tinh (New User).
  // Đã từng chơi, đã xem hoặc từng bỏ qua -> 100% không bao giờ tự động hiện lại phiền toái.
  const [tutorialCompleted, setTutorialCompleted] = useState<boolean>(() => {
    try {
      if (safeStorage.getItem('phatroi_tutorial_seen') === '1') {
        return true;
      }
      const s = getInitialSaveString();
      if (s) {
        const parsed = JSON.parse(s);
        if (parsed.tutorialCompleted === true) {
          safeStorage.setItem('phatroi_tutorial_seen', '1');
          return true;
        }
        if (
          (parsed.playerTotalDamage || 0) > 0 ||
          (parsed.linhThach || 0) > 0 ||
          (parsed.level || 1) > 1 ||
          (Array.isArray(parsed.inventory) && parsed.inventory.length > 0)
        ) {
          safeStorage.setItem('phatroi_tutorial_seen', '1');
          return true;
        }
      }
    } catch {}
    return false;
  });
  const [tutorialStep, setTutorialStep] = useState<number>(() => {
    try {
      const s = getInitialSaveString();
      if (s) {
        const parsed = JSON.parse(s);
        if (typeof parsed.tutorialStep === 'number') return parsed.tutorialStep;
        if (parsed.tutorialCompleted) return 5;
      }
    } catch {}
    return 1;
  });
  const [tutorialStrikes, setTutorialStrikes] = useState<number>(0);
  const [tutorialHeatStrikes, setTutorialHeatStrikes] = useState<number>(0);
  const [tutorialSkillUsed, setTutorialSkillUsed] = useState<boolean>(false);
  const [isGuideModalOpen, setIsGuideModalOpen] = useState<boolean>(false);

  // Phase 3: Cửu Trọng Thiên & Phường Rèn Vạn Dân & Đại Hỏa Lò
  const [currentVaultId, setCurrentVaultId] = useState<number>(() => {
    try {
      const s = getInitialSaveString();
      if (s) {
        const parsed = JSON.parse(s);
        if (typeof parsed.currentVaultId === 'number' && parsed.currentVaultId >= 1 && parsed.currentVaultId <= 9) {
          return parsed.currentVaultId;
        }
      }
    } catch {}
    return 1;
  });

  const latestWorldStateRef = useRef<WorldStateSyncMessage>({
    senderId: '',
    senderName: '',
    vaultId: 1,
    bossHp,
    bossTrailHp,
    serverFurnaceHeat,
    serverAnvilHp,
    activeArmorBreakPoints,
    isShieldBroken,
    shieldBreakTimeLeft,
    timestamp: Date.now(),
  });

  useEffect(() => {
    latestWorldStateRef.current = {
      senderId: '',
      senderName: '',
      vaultId: currentVaultId,
      bossHp,
      bossTrailHp,
      serverFurnaceHeat,
      serverAnvilHp,
      activeArmorBreakPoints,
      isShieldBroken,
      shieldBreakTimeLeft,
      timestamp: Date.now(),
    };
  }, [currentVaultId, bossHp, bossTrailHp, serverFurnaceHeat, serverAnvilHp, activeArmorBreakPoints, isShieldBroken, shieldBreakTimeLeft]);

  const [userGuildId, setUserGuildId] = useState<string>(() => {
    try {
      const s = getInitialSaveString();
      if (s) {
        const parsed = JSON.parse(s);
        if (typeof parsed.userGuildId === 'string' && BLACKSMITH_GUILDS.some((g) => g.id === parsed.userGuildId)) {
          return parsed.userGuildId;
        }
      }
    } catch {}
    return 'guild_thien_thai';
  });
  const userGuildIdRef = useRef<string>(userGuildId);
  userGuildIdRef.current = userGuildId;

  const [guildHearths, setGuildHearths] = useState<Record<string, { level: number; exp: number }>>(() => {
    try {
      const s = getInitialSaveString();
      if (s) {
        const parsed = JSON.parse(s);
        if (parsed.guildHearths && typeof parsed.guildHearths === 'object') {
          return parsed.guildHearths;
        }
      }
    } catch {}
    return {
      guild_thien_thai: { level: 1, exp: 0 },
      guild_phan_thien: { level: 1, exp: 0 },
      guild_van_kiem: { level: 1, exp: 0 },
      guild_doan_hon: { level: 1, exp: 0 },
    };
  });

  // UI & Feedback State
  const lastSealLayerIdRef = useRef<number>(1);
  const [muted, setMuted] = useState<boolean>(false);

  // Global user interaction listener to unlock AudioContext on first tap
  useEffect(() => {
    const handleFirstGesture = () => {
      soundEngine.unlockAudio();
    };
    window.addEventListener('pointerdown', handleFirstGesture, { once: true });
    window.addEventListener('keydown', handleFirstGesture, { once: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
  }, []);

  // Sync BGM with Game State (Pause on pause/modal, resume on playing)
  useEffect(() => {
    if (dailyOpen) {
      soundEngine.pauseBgm();
    } else if (gameState === 'playing') {
      soundEngine.resumeBgm();
    } else if (gameState === 'paused' || gameState === 'character_select') {
      soundEngine.pauseBgm();
    }
  }, [gameState, dailyOpen]);

  const [combatLogs, setCombatLogs] = useState<CombatLogEntry[]>([
    {
      id: 1,
      timestamp: '00:01',
      text: 'Lò đã mở. Gõ Q hoặc chạm vào đe để bắt đầu.',
      tone: 'gold',
    },
    {
      id: 2,
      timestamp: '00:02',
      text: 'Gõ khi hai vòng trùng nhau để phản chấn và phá 25% giáp riêng.',
      tone: 'cyan',
    },
  ]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(INITIAL_CHAT);

  // Panoramic Canvas Ref
  const canvasHandleRef = useRef<CommunityPanoramicForgeCanvasHandle | null>(null);
  const logCounterRef = useRef<number>(10);
  const mpClientRef = useRef<MultiplayerClient | null>(null);
  const realtimeRoomRef = useRef<RealtimeRoomClient | null>(null);
  const lastHeroStrikeTimeRef = useRef<number>(0);
  const gameStateRef = useRef(gameState);
  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);
  const handleHeroStrikeRef = useRef<(forceGolden?: boolean) => void>(() => {});
  const [onlinePeers, setOnlinePeers] = useState<PeerPresence[]>([]);

  useEffect(() => {
    canvasHandleRef.current?.updateRemotePeers(
      onlinePeers.map((p) => ({
        peerId: p.id,
        name: p.name,
        guildId: p.guildId,
        stance: p.stance,
        slotIndex: p.slotIndex,
      }))
    );
  }, [onlinePeers, effectiveRenderMode]);

  const appendCombatLog = useCallback(
    (text: string, tone: CombatLogEntry['tone'] = 'neutral') => {
      logCounterRef.current += 1;
      const nextId = logCounterRef.current;
      setCombatLogs((prev) => [
        { id: nextId, timestamp: getTimeString(), text, tone },
        ...prev.slice(0, 24),
      ]);
    },
    []
  );

  // Sync document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = gameState;
  }, [gameState]);

  // Render-updated snapshot ref so auto-save interval/beforeunload persist every latest field without resetting the 3s timer
  const latestAutoSavePayloadRef = useRef({
    bossHp,
    linhThach,
    tinhHoa,
    ironDust,
    celestialStars,
    anvilPityCount,
    raidPityCount,
    autoSalvageTiers,
    playerClassId,
    upgrades,
    spiritNodes,
    stanceSkills,
    equippedItems,
    inventory,
    runePouch,
    playerTotalDamage,
    personalFractureProgress,
    personalFractureCount,
    autoForgeSettings,
    claimedMilestones,
    currentVaultId,
    userGuildId,
    guildHearths,
    serverFurnaceHeat,
    serverAnvilHp,
    raidContributionScore,
    tutorialCompleted,
    tutorialStep,
  });
  latestAutoSavePayloadRef.current = {
    bossHp,
    linhThach,
    tinhHoa,
    ironDust,
    celestialStars,
    anvilPityCount,
    raidPityCount,
    autoSalvageTiers,
    playerClassId,
    upgrades,
    spiritNodes,
    stanceSkills,
    equippedItems,
    inventory,
    runePouch,
    playerTotalDamage,
    personalFractureProgress,
    personalFractureCount,
    autoForgeSettings,
    claimedMilestones,
    currentVaultId,
    userGuildId,
    guildHearths,
    serverFurnaceHeat,
    serverAnvilHp,
    raidContributionScore,
    tutorialCompleted,
    tutorialStep,
  };

  // Auto-save progression to safeStorage (Account vs Guest slot separation)
  useEffect(() => {
    const saveState = () => {
      try {
        const payload = {
          ...latestAutoSavePayloadRef.current,
          lastActiveTimestamp: Date.now(),
        };
        updateActiveSlotProgress(activeSlotId, payload, googleUser?.googleId);
        const activeKey = googleUser ? `phatroi_account_${googleUser.googleId}` : 'phatroi_guest_save';
        safeStorage.setItem(activeKey, JSON.stringify(payload));
        // Also keep legacy key synced only if guest
        if (!googleUser) {
          safeStorage.setItem('phatroi_save_v6', JSON.stringify(payload));
        }
      } catch {}
    };

    const timer = setInterval(saveState, 3000);
    window.addEventListener('beforeunload', saveState);
    return () => {
      clearInterval(timer);
      window.removeEventListener('beforeunload', saveState);
    };
  }, [googleUser, activeSlotId]);

  // Connect to Multiplayer Gateway (Offline Fallback if server unreachable)
  useEffect(() => {
    const mp = new MultiplayerClient({
      onConnected: (districtId) => {
        setIsOffline(false);
        appendCombatLog(`Đã kết nối vào Phân Khu Vạn Dân [${districtId}].`, 'cyan');
      },
      onDisconnected: () => {
        setIsOffline(true);
      },
      onOfflineMode: (offline) => {
        setIsOffline(offline);
      },
      onHeartbeat: (hb) => {
        if (hb.ccu) {
          setActiveForgersCount(hb.ccu);
        }
        if (hb.globalPulse) {
          if (typeof hb.globalPulse.timeRemaining === 'number') {
            setGlobalCountdownSec(Math.round(hb.globalPulse.timeRemaining));
          }
          if (typeof hb.globalPulse.perfectRatio === 'number') {
            setGlobalSynergyPct(Math.min(100, Math.round(hb.globalPulse.perfectRatio * 100)));
          }
          if (hb.globalPulse.buffActive) {
            setGlobalBurstActive(true);
          }
        }
      },
      onPeerSparks: () => {},
    });

    mp.connect();
    mpClientRef.current = mp;

    // Real-time P2P & BroadcastChannel Room for instant cross-browser and cross-device sync
    const room = new RealtimeRoomClient({
      onPeerJoined: (peer) => {
        setIsOffline(false);
        appendCombatLog(
          `[VẠN DÂN HỢP LỰC] Đồng môn [${peer.name}] vừa bước vào Đại Công Trường.`,
          'gold'
        );
        soundEngine.playComboStreakSound?.(4);
        // If we are room leader, proactively send world state to the newcomer
        if (room.isLeader()) {
          room.broadcastWorldState(latestWorldStateRef.current);
        }
      },
      onPeerLeft: (_peerId) => {
        appendCombatLog('Một đồng môn vừa tạm lui về hậu phương nghỉ ngơi.', 'neutral');
      },
      onRemoteStrike: (strike) => {
        canvasHandleRef.current?.triggerRemotePeerStrike(strike);
        soundEngine.playAnvilStrike(strike.isGolden ? 'PERFECT' : 'GREAT', strike.stance, false);

        setBossHp((prev) => Math.max(0, prev - strike.damage));
        setBossTrailHp((prev) => Math.max(0, prev - strike.damage));

        appendCombatLog(`[ĐỒNG MÔN LIÊN THỦ] ${strike.name} nện búa gây -${strike.damage} DMG.`, 'cyan');
      },
      onRemoteChat: (chat) => {
        setChatMessages((prev) => [
          ...prev,
          {
            id: Date.now(),
            sender: `${chat.author}`,
            realm: chat.guildId ? (getGuild(chat.guildId)?.name || 'Vạn Dân') : 'Vạn Dân',
            content: chat.text,
            isPlayer: false,
          },
        ]);
      },
      onPeersChange: (peers) => {
        setOnlinePeers(peers);
        canvasHandleRef.current?.updateRemotePeers(peers.map((p) => ({ peerId: p.id, name: p.name, guildId: p.guildId, stance: p.stance, slotIndex: p.slotIndex })));
        setActiveForgersCount(peers.length > 0 ? peers.length + 1 : 1);
        setIsOffline(peers.length === 0);
      },
      onRequestWorldState: () => latestWorldStateRef.current,
      onWorldStateSync: (state) => {
        if (!state || typeof state.bossHp !== 'number') return;

        // Synchronize vault tier if remote peer is on another tier
        if (typeof state.vaultId === 'number' && state.vaultId >= 1 && state.vaultId <= 9) {
          setCurrentVaultId((prevVault) => (prevVault !== state.vaultId ? state.vaultId : prevVault));
        }

        // Synchronize Boss HP across P2P tabs:
        // Ensure all connected browser tabs and peers maintain the exact same Boss HP
        if (typeof state.bossHp === 'number') {
          setBossHp((localHp) => {
            if (Math.abs(localHp - state.bossHp) > 10) {
              return state.bossHp;
            }
            return localHp;
          });
        }

        // Synchronize Server Furnace Heat
        if (typeof state.serverFurnaceHeat === 'number') {
          setServerFurnaceHeat((localHeat) => {
            if (Math.abs(localHeat - state.serverFurnaceHeat) > 20 || !hasReceivedInitialSyncRef.current) {
              return state.serverFurnaceHeat;
            }
            return localHeat;
          });
        }

        // Synchronize Server Anvil HP
        if (typeof state.serverAnvilHp === 'number') {
          setServerAnvilHp((localAnvil) => {
            if (Math.abs(localAnvil - state.serverAnvilHp) > 20 || !hasReceivedInitialSyncRef.current) {
              return state.serverAnvilHp;
            }
            return localAnvil;
          });
        }

        // Synchronize Active Armor Break Points
        if (typeof state.activeArmorBreakPoints === 'number') {
          setActiveArmorBreakPoints((localBreak) => {
            if (Math.abs(localBreak - state.activeArmorBreakPoints) > 5 || !hasReceivedInitialSyncRef.current) {
              return state.activeArmorBreakPoints;
            }
            return localBreak;
          });
        }

        // Synchronize Shield Break status
        if (typeof state.isShieldBroken === 'boolean') {
          setIsShieldBroken(state.isShieldBroken);
          if (typeof state.shieldBreakTimeLeft === 'number') {
            setShieldBreakTimeLeft(state.shieldBreakTimeLeft);
          }
        }
      },
    });

    realtimeRoomRef.current = room;
    room.init(userGuildIdRef.current, activeStanceRef.current, currentVaultId);

    // Actively request world state from any active peer on mount
    room.requestWorldState();
    const syncT1 = setTimeout(() => room.requestWorldState(), 600);
    const syncT2 = setTimeout(() => room.requestWorldState(), 1800);

    return () => {
      clearTimeout(syncT1);
      clearTimeout(syncT2);
      mp.disconnect();
      room.destroy();
    };
  }, [currentVaultId, appendCombatLog]);

  useEffect(() => {
    const room = realtimeRoomRef.current;
    if (!room) return;
    const local = room.getLocalPlayer();
    const nextStance = local.stance !== activeStance ? activeStance : undefined;
    const nextGuild = local.guildId !== userGuildId ? userGuildId : undefined;
    if (nextStance || nextGuild) {
      room.updateIdentity(nextStance, nextGuild);
    }
  }, [activeStance, userGuildId]);

  // Cloudflare Worker API: Initial Global World State Fetch & Periodic Poll (10s)
  useEffect(() => {
    let isCancelled = false;

    const syncWithServer = async () => {
      try {
        const state = await serverSyncClient.fetchBossState(currentVaultId);
        if (state && !isCancelled) {
          setIsServerSynced(true);
          setBossHp((localHp) => {
            if (!hasReceivedInitialSyncRef.current) {
              hasReceivedInitialSyncRef.current = true;
              setBossTrailHp(state.currentHp);
              return state.currentHp;
            }
            // Cloudflare D1 is the authoritative single source of truth across all devices
            const pendingDmg = pendingServerBatchRef.current?.damage || 0;
            const targetHp = Math.max(0, state.currentHp - pendingDmg);
            if (Math.abs(localHp - targetHp) > 10) {
              return targetHp;
            }
            return localHp;
          });

          if (typeof state.serverFurnaceHeat === 'number') {
            setServerFurnaceHeat((localHeat) => (Math.abs(localHeat - state.serverFurnaceHeat) > 20 ? state.serverFurnaceHeat : localHeat));
          }
          if (typeof state.serverAnvilHp === 'number') {
            setServerAnvilHp((localAnvil) => (Math.abs(localAnvil - state.serverAnvilHp) > 20 ? state.serverAnvilHp : localAnvil));
          }
          if (state.isShieldBroken !== undefined) {
            setIsShieldBroken(state.isShieldBroken);
          }
        } else if (!isCancelled) {
          setIsServerSynced(false);
        }
      } catch {
        if (!isCancelled) setIsServerSynced(false);
      }
    };

    // Immediate initial sync
    syncWithServer();

    // Periodic poll every 10 seconds for idle/background sync
    const pollTimer = setInterval(syncWithServer, 10000);

    return () => {
      isCancelled = true;
      clearInterval(pollTimer);
    };
  }, [currentVaultId]);

  // Cloudflare Worker API: 3-Second Batched Strike Flush
  useEffect(() => {
    const flushBatch = async () => {
      const batch = pendingServerBatchRef.current;
      if (batch.damage <= 0 && batch.raidContribution <= 0 && batch.shatterPoints <= 0) {
        return;
      }

      // Snapshot and reset
      const payload = {
        playerId,
        playerName,
        vaultId: currentVaultId,
        damage: batch.damage,
        raidContribution: batch.raidContribution,
        shatterPoints: batch.shatterPoints,
        furnaceCooling: batch.furnaceCooling,
        anvilRepair: batch.anvilRepair,
      };

      pendingServerBatchRef.current = {
        damage: 0,
        raidContribution: 0,
        shatterPoints: 0,
        furnaceCooling: 0,
        anvilRepair: 0,
      };

      const resState = await serverSyncClient.sendBatchedStrike(payload);
      if (resState) {
        setIsServerSynced(true);
        setBossHp(() => {
          const pendingDmg = pendingServerBatchRef.current?.damage || 0;
          return Math.max(0, resState.currentHp - pendingDmg);
        });
        if (typeof resState.serverFurnaceHeat === 'number') {
          setServerFurnaceHeat((localHeat) => (Math.abs(localHeat - resState.serverFurnaceHeat) > 20 ? resState.serverFurnaceHeat : localHeat));
        }
        if (typeof resState.serverAnvilHp === 'number') {
          setServerAnvilHp((localAnvil) => (Math.abs(localAnvil - resState.serverAnvilHp) > 20 ? resState.serverAnvilHp : localAnvil));
        }
      }
    };

    const batchTimer = setInterval(flushBatch, 3000);
    return () => clearInterval(batchTimer);
  }, [playerId, playerName, currentVaultId]);

  const startGame = useCallback(() => {
    soundEngine.unlockAudio();
    soundEngine.playAnvilStrike('PERFECT', 'Q', false);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    document.body.dataset.state = 'playing';
    setGameState('playing');
  }, []);

  const resetVaultSession = useCallback(
    (targetVaultId: number, logMessage?: string) => {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      const vault = getCelestialVault(targetVaultId);
      setBossHp(vault.maxHp);
      setBossTrailHp(vault.maxHp);
      setBossShieldPct(100.0);
      setIsShieldBroken(false);
      setShieldBreakTimeLeft(0);
      setResonanceStrikes(0);

      setActiveArmorBreakPoints(0);
      setArmorRegenFrozenTime(0);
      setServerFurnaceHeat(Math.round(vault.meltingThreshold * 0.4));
      setServerAnvilHp(10000);
      setPhaseCheckActive(false);
      setPhaseCheckTimeLeft(0);
      setFurnaceOverheatTimeLeft(0);
      setStanceWeave(null);
      setBurnStacks(0);
      triggeredPhaseChecksRef.current = {};
      lastSealLayerIdRef.current = 1;
      goldenStreakRef.current = 0;
      setGlobalCountdownSec(180);
      setGlobalSynergyPct(74.0);
      setGlobalBurstActive(false);
      setCombo(0);
      setOverdriveCharge(0);
      setOverdriveActive(false);
      setOverdriveTimeLeft(0);
      canvasHandleRef.current?.reset();
      document.body.dataset.state = 'playing';
      setGameState('playing');
      appendCombatLog(
        logMessage || `Lò rèn tái khởi động. Vạn dân đồng loạt giáng búa vào ${vault.title} (${vault.name}).`,
        'gold'
      );
    },
    [appendCombatLog]
  );

  const resetGame = useCallback(
    () => resetVaultSession(currentVaultId),
    [currentVaultId, resetVaultSession]
  );

  const handleStatusModalRestart = useCallback(() => {
    if (gameState === 'gameover') {
      const nextVaultId = currentVaultId < 9 ? currentVaultId + 1 : 1;
      setCurrentVaultId(nextVaultId);
      resetVaultSession(
        nextVaultId,
        `[TIẾN TẦNG] Toàn server tiến vào ${getCelestialVault(nextVaultId).title} (${getCelestialVault(nextVaultId).name}).`
      );
    } else {
      resetGame();
    }
  }, [gameState, currentVaultId, resetGame, resetVaultSession]);

  // Helper to load save payload into React state
  const loadSaveData = useCallback((saveJsonStr: string) => {
    try {
      const parsed = JSON.parse(saveJsonStr);
      if (typeof parsed.linhThach === 'number') setLinhThach(parsed.linhThach);
      if (typeof parsed.tinhHoa === 'number') setTinhHoa(parsed.tinhHoa);
      if (typeof parsed.ironDust === 'number') setIronDust(parsed.ironDust);
      if (typeof parsed.celestialStars === 'number') setCelestialStars(parsed.celestialStars);
      if (typeof parsed.anvilPityCount === 'number') setAnvilPityCount(parsed.anvilPityCount);
      if (typeof parsed.raidPityCount === 'number') setRaidPityCount(parsed.raidPityCount);
      if (parsed.autoSalvageTiers) setAutoSalvageTiers(parsed.autoSalvageTiers);
      if (parsed.playerClassId && PLAYER_CLASSES[parsed.playerClassId as PlayerClassId]) {
        setPlayerClassId(parsed.playerClassId as PlayerClassId);
      }
      if (Array.isArray(parsed.upgrades)) setUpgrades(parsed.upgrades);
      if (Array.isArray(parsed.spiritNodes)) setSpiritNodes(parsed.spiritNodes);
      if (Array.isArray(parsed.stanceSkills)) setStanceSkills(parsed.stanceSkills);
      if (Array.isArray(parsed.runePouch)) setRunePouch(parsed.runePouch);
      if (parsed.equippedItems && typeof parsed.equippedItems === 'object') {
        setEquippedItems(ensureAllEquippedSlots(parsed.equippedItems));
      }
      if (Array.isArray(parsed.inventory) && parsed.inventory.length > 0) {
        let extraDust = 0;
        let extraLT = 0;
        let extraTH = 0;
        for (const it of parsed.inventory) {
          const y = getSalvageYield(it);
          extraDust += y.ironDust;
          extraLT += y.linhThach;
          extraTH += y.tinhHoa;
        }
        if (extraDust > 0) setIronDust((d) => d + extraDust);
        if (extraLT > 0) setLinhThach((lt) => lt + extraLT);
        if (extraTH > 0) setTinhHoa((th) => th + extraTH);
        setInventory([]);
      }
      if (typeof parsed.playerTotalDamage === 'number') setPlayerTotalDamage(parsed.playerTotalDamage);
      if (typeof parsed.personalFractureProgress === 'number') {
        const val = Math.max(0, parsed.personalFractureProgress);
        personalFractureProgressRef.current = val;
        setPersonalFractureProgress(val);
      } else {
        personalFractureProgressRef.current = 0;
        setPersonalFractureProgress(0);
      }
      if (typeof parsed.personalFractureCount === 'number') {
        const cnt = Math.max(0, Math.floor(parsed.personalFractureCount));
        personalFractureCountRef.current = cnt;
        setPersonalFractureCount(cnt);
      } else {
        personalFractureCountRef.current = 0;
        setPersonalFractureCount(0);
      }
      const nextAf = sanitizeAutoForgeSettings(parsed.autoForgeSettings);
      setAutoForgeSettings(nextAf);

      if (typeof parsed.lastActiveTimestamp === 'number') {
        const loadedUpgrades = Array.isArray(parsed.upgrades) ? parsed.upgrades : INITIAL_UPGRADES;
        const loadedGear = ensureAllEquippedSlots(parsed.equippedItems);
        const loadedArsenal = calculateArsenalBonuses(loadedGear, loadedUpgrades);
        const loadedVaultId = typeof parsed.currentVaultId === 'number' && parsed.currentVaultId >= 1 ? parsed.currentVaultId : 1;
        const summary = calculateOfflineProgression({
          elapsedMs: Date.now() - parsed.lastActiveTimestamp,
          totalForgeLevel: getTotalForgeLevel(loadedUpgrades),
          basePower: calculateBasePower(loadedUpgrades),
          afkLinhThachPerMin: loadedArsenal.afkLinhThachPerMin || 0,
          vaultFloorId: loadedVaultId,
          settings: nextAf,
        });
        hasCheckedOfflineRef.current = true;
        setOfflineSummary(summary.eligible ? summary : null);
      }
      if (typeof parsed.raidContributionScore === 'number') setRaidContributionScore(parsed.raidContributionScore);
      if (typeof parsed.currentVaultId === 'number' && parsed.currentVaultId >= 1) setCurrentVaultId(parsed.currentVaultId);
      if (Array.isArray(parsed.claimedMilestones)) setClaimedMilestones(parsed.claimedMilestones);
      if (parsed.guildHearths && typeof parsed.guildHearths === 'object') setGuildHearths(parsed.guildHearths);
      if (typeof parsed.userGuildId === 'string' && BLACKSMITH_GUILDS.some((g) => g.id === parsed.userGuildId)) {
        setUserGuildId(parsed.userGuildId);
      }
    } catch (e) {
      console.error('[Load Save Error]', e);
    }
  }, []);

  // Helper to reset to fresh starting character (Level 1, empty bag, starter gear)
  const resetToFreshCharacter = useCallback(() => {
    setLinhThach(0);
    setTinhHoa(0);
    setIronDust(0);
    setCelestialStars(0);
    setAnvilPityCount(0);
    setRaidPityCount(0);
    setAutoSalvageTiers({ tierE: false, tierD: false, tierC: false });
    setPlayerClassId(null);
    setUpgrades(INITIAL_UPGRADES);
    setSpiritNodes(INITIAL_SPIRIT_NODES);
    setStanceSkills(INITIAL_STANCE_SKILLS);
    setEquippedItems(INITIAL_EQUIPPED_SLOTS);
    setInventory([]);
    setPlayerTotalDamage(0);
    personalFractureProgressRef.current = 0;
    setPersonalFractureProgress(0);
    personalFractureCountRef.current = 0;
    setPersonalFractureCount(0);
    setAutoForgeSettings({ ...DEFAULT_AUTO_FORGE_SETTINGS });
    setOfflineSummary(null);
    setRaidContributionScore(0);
    setCurrentVaultId(1);
    setClaimedMilestones([]);
    setGuildHearths({});
    setUserGuildId('thiet_hai');
  }, []);

  // Helper to load a character slot profile into React state
  const loadSlotProfile = useCallback(
    (profile: CharacterProfile) => {
      setActiveSlotId(profile.slotId, googleUser?.googleId);
      setActiveSlotIdState(profile.slotId);
      setPlayerClassId(profile.classId);
      setPlayerName(profile.characterName);
      safeStorage.setItem('phatroi_user_name', profile.characterName);
      safeStorage.setItem('phatroi_player_class', profile.classId);
      const skin = getSkinOrDefault(profile.equippedSkinId, profile.classId).id;
      setEquippedSkinId(skin);
      safeStorage.setItem('phatroi_equipped_skin', skin);
      if (realtimeRoomRef.current) {
        const cls = getPlayerClass(profile.classId);
        realtimeRoomRef.current.updateIdentity(cls.stanceKey, cls.guildId, profile.characterName, skin);
      }

      const prog = profile.progress;
      if (!isServerSynced && !hasReceivedInitialSyncRef.current && typeof prog.bossHp === 'number' && prog.bossHp >= 10_000_000) {
        setBossHp(prog.bossHp);
      }
      setLinhThach(prog.linhThach || 0);
      setTinhHoa(prog.tinhHoa || 0);
      if (typeof prog.ironDust === 'number') setIronDust(prog.ironDust);
      if (typeof prog.celestialStars === 'number') setCelestialStars(prog.celestialStars);
      if (typeof prog.anvilPityCount === 'number') setAnvilPityCount(prog.anvilPityCount);
      if (typeof prog.raidPityCount === 'number') setRaidPityCount(prog.raidPityCount);

      const isDone =
        safeStorage.getItem('phatroi_tutorial_seen') === '1' ||
        (typeof prog.tutorialCompleted === 'boolean'
          ? prog.tutorialCompleted
          : ((prog.playerTotalDamage || 0) > 0 || (profile.level || 1) > 1 || (prog.linhThach || 0) > 0));
      setTutorialCompleted(isDone);
      if (isDone) safeStorage.setItem('phatroi_tutorial_seen', '1');
      setTutorialStep(prog.tutorialStep || (isDone ? 5 : 1));
      setTutorialStrikes(0);
      setTutorialHeatStrikes(0);
      setTutorialSkillUsed(false);
      setUpgrades(Array.isArray(prog.upgrades) ? prog.upgrades : INITIAL_UPGRADES);
      setSpiritNodes(Array.isArray(prog.spiritNodes) ? prog.spiritNodes : INITIAL_SPIRIT_NODES);
      setStanceSkills(
        Array.isArray(prog.stanceSkills) && prog.stanceSkills.length === INITIAL_STANCE_SKILLS.length
          ? prog.stanceSkills
          : INITIAL_STANCE_SKILLS
      );
      setEquippedItems(ensureAllEquippedSlots(prog.equippedItems));
      setInventory(Array.isArray(prog.inventory) ? prog.inventory : []);
      setPlayerTotalDamage(prog.playerTotalDamage || 0);
      const slotFragProg = typeof prog.personalFractureProgress === 'number' ? Math.max(0, prog.personalFractureProgress) : 0;
      const slotFragCount = typeof prog.personalFractureCount === 'number' ? Math.max(0, Math.floor(prog.personalFractureCount)) : 0;
      const slotAf = sanitizeAutoForgeSettings(prog.autoForgeSettings);
      personalFractureProgressRef.current = slotFragProg;
      setPersonalFractureProgress(slotFragProg);
      personalFractureCountRef.current = slotFragCount;
      setPersonalFractureCount(slotFragCount);
      setAutoForgeSettings(slotAf);

      if (typeof prog.lastActiveTimestamp === 'number') {
        const slotUpgrades = Array.isArray(prog.upgrades) ? prog.upgrades : INITIAL_UPGRADES;
        const slotGear = ensureAllEquippedSlots(prog.equippedItems);
        const slotArsenal = calculateArsenalBonuses(slotGear, slotUpgrades);
        const slotVaultId = typeof prog.currentVaultId === 'number' && prog.currentVaultId >= 1 ? prog.currentVaultId : 1;
        const summary = calculateOfflineProgression({
          elapsedMs: Date.now() - prog.lastActiveTimestamp,
          totalForgeLevel: getTotalForgeLevel(slotUpgrades),
          basePower: calculateBasePower(slotUpgrades),
          afkLinhThachPerMin: slotArsenal.afkLinhThachPerMin || 0,
          vaultFloorId: slotVaultId,
          settings: slotAf,
        });
        hasCheckedOfflineRef.current = true;
        setOfflineSummary(summary.eligible ? summary : null);
      } else {
        setOfflineSummary(null);
      }
      setClaimedMilestones(Array.isArray(prog.claimedMilestones) ? prog.claimedMilestones.map(String) : []);
      setCurrentVaultId(typeof prog.currentVaultId === 'number' ? prog.currentVaultId : 1);
      setUserGuildId(prog.userGuildId || 'thiet_hai');

      const cls = getPlayerClass(profile.classId);
      if (cls) setActiveStance(cls.stanceKey);
    },
    [googleUser]
  );

  // Keep latest state ref to avoid re-triggering GSI init on every hammer strike
  const latestGuestStateRef = useRef({
    bossHp,
    linhThach,
    tinhHoa,
    ironDust,
    celestialStars,
    anvilPityCount,
    raidPityCount,
    autoSalvageTiers,
    upgrades,
    spiritNodes,
    stanceSkills,
    equippedItems,
    inventory,
    playerTotalDamage,
    personalFractureProgress,
    personalFractureCount,
    autoForgeSettings,
    claimedMilestones,
    currentVaultId,
    userGuildId,
    guildHearths,
    serverFurnaceHeat,
    serverAnvilHp,
    raidContributionScore,
  });
  latestGuestStateRef.current = {
    bossHp,
    linhThach,
    tinhHoa,
    ironDust,
    celestialStars,
    anvilPityCount,
    raidPityCount,
    autoSalvageTiers,
    upgrades,
    spiritNodes,
    stanceSkills,
    equippedItems,
    inventory,
    playerTotalDamage,
    personalFractureProgress,
    personalFractureCount,
    autoForgeSettings,
    claimedMilestones,
    currentVaultId,
    userGuildId,
    guildHearths,
    serverFurnaceHeat,
    serverAnvilHp,
    raidContributionScore,
  };

  // Google Sign-In & Cloud Save Integration (Strict Account vs Guest Separation)
  useEffect(() => {
    googleAuthService.initGsi(() => '');

    googleAuthService.onLogin((profile, remoteSaveData) => {
      // 1. Lưu giữ nguyên vẹn dữ liệu Chế Độ Khách hiện tại vào slot khách (độc lập tuyệt đối)
      try {
        const guestPayload = {
          ...latestGuestStateRef.current,
          lastActiveTimestamp: Date.now(),
        };
        safeStorage.setItem('phatroi_guest_save', JSON.stringify(guestPayload));
      } catch {}

      setGoogleUser(profile);

      const accountKey = `phatroi_account_${profile.googleId}`;
      const localAccountCache = safeStorage.getItem(accountKey);

      // 2. Kiểm tra dữ liệu đám mây của tài khoản Google này
      const hasCloudData = remoteSaveData && remoteSaveData.length > 50 && remoteSaveData !== '{}';
      const hasLocalAccountData = localAccountCache && localAccountCache.length > 50 && localAccountCache !== '{}';

      if (hasCloudData) {
        // Đã từng chơi trên tài khoản Google này -> nạp lại toàn bộ tiến độ của tài khoản
        loadSaveData(remoteSaveData);
        safeStorage.setItem(accountKey, remoteSaveData);
        appendCombatLog(`[TÀI KHOẢN] Đã nạp thành công tiến độ đám mây của [${profile.name}].`, 'cyan');
      } else if (hasLocalAccountData) {
        loadSaveData(localAccountCache);
        googleAuthService.pushCloudSave(localAccountCache);
        appendCombatLog(`[TÀI KHOẢN] Đã nạp tiến độ tài khoản [${profile.name}].`, 'cyan');
      } else {
        // Tài khoản Google mới tinh -> BẮT ĐẦU TỪ ĐẦU (Tách rời 100% với Khách)
        resetToFreshCharacter();
        const freshPayload = {
          bossHp: BOSS_FLOOR_1_MAX_HP,
          linhThach: 0,
          tinhHoa: 0,
          ironDust: 0,
          celestialStars: 0,
          anvilPityCount: 0,
          raidPityCount: 0,
          autoSalvageTiers: { tierE: false, tierD: false, tierC: false },
          playerClassId: null,
          upgrades: INITIAL_UPGRADES,
          spiritNodes: INITIAL_SPIRIT_NODES,
          stanceSkills: INITIAL_STANCE_SKILLS,
          equippedItems: INITIAL_EQUIPPED_SLOTS,
          inventory: [],
          playerTotalDamage: 0,
          personalFractureProgress: 0,
          personalFractureCount: 0,
          autoForgeSettings: DEFAULT_AUTO_FORGE_SETTINGS,
          claimedMilestones: [],
          currentVaultId: 1,
          userGuildId: 'thiet_hai',
          guildHearths: {},
          serverFurnaceHeat: 0,
          serverAnvilHp: 10000,
          raidContributionScore: 0,
          lastActiveTimestamp: Date.now(),
        };
        const freshStr = JSON.stringify(freshPayload);
        safeStorage.setItem(accountKey, freshStr);
        googleAuthService.pushCloudSave(freshStr);
        appendCombatLog(`[TÀI KHOẢN MỚI] Chào mừng [${profile.name}]. Đã khởi tạo nhân vật tân thủ tách biệt hoàn toàn.`, 'gold');
      }

      // Auto-transition into playing if currently at title screen
      setGameState((st) => {
        if (st === 'title') {
          soundEngine.unlockAudio();
          soundEngine.playAnvilStrike('PERFECT', 'Q', false);
          document.body.dataset.state = 'playing';
          return 'playing';
        }
        return st;
      });
    });
  }, [loadSaveData, resetToFreshCharacter, appendCombatLog]);

  // Periodic Auto Cloud Save (Every 30s when logged in with Google)
  useEffect(() => {
    if (!googleUser) return;
    const timer = setInterval(() => {
      try {
        const key = `phatroi_account_${googleUser.googleId}`;
        const saveStr = safeStorage.getItem(key);
        if (saveStr) {
          googleAuthService.pushCloudSave(saveStr);
        }
      } catch {}
    }, 30000);
    return () => clearInterval(timer);
  }, [googleUser]);

  const handleGoogleLogin = useCallback(() => {
    googleAuthService.promptLogin();
  }, []);

  const handleGoogleLogout = useCallback(() => {
    // Lưu lại tiến độ tài khoản Google trước khi đăng xuất
    if (googleUser) {
      try {
        const accountPayload = {
          bossHp,
          linhThach,
          tinhHoa,
          ironDust,
          celestialStars,
          anvilPityCount,
          raidPityCount,
          autoSalvageTiers,
          playerClassId,
          upgrades,
          spiritNodes,
          stanceSkills,
          equippedItems,
          inventory,
          playerTotalDamage,
          personalFractureProgress,
          personalFractureCount,
          autoForgeSettings,
          claimedMilestones,
          currentVaultId,
          userGuildId,
          guildHearths,
          serverFurnaceHeat,
          serverAnvilHp,
          raidContributionScore,
          lastActiveTimestamp: Date.now(),
        };
        const str = JSON.stringify(accountPayload);
        safeStorage.setItem(`phatroi_account_${googleUser.googleId}`, str);
        googleAuthService.pushCloudSave(str);
      } catch {}
    }

    googleAuthService.logout();
    setGoogleUser(null);

    // Khôi phục lại toàn bộ dữ liệu Chế Độ Khách
    const guestSave = safeStorage.getItem('phatroi_guest_save') || safeStorage.getItem('phatroi_save_v6');
    if (guestSave) {
      loadSaveData(guestSave);
      appendCombatLog('Đã đăng xuất Google. Khôi phục lại dữ liệu nhân vật Chế Độ Khách.', 'neutral');
    } else {
      resetToFreshCharacter();
    }
    setGameState('title');
  }, [googleUser, bossHp, linhThach, tinhHoa, upgrades, spiritNodes, stanceSkills, equippedItems, inventory, playerTotalDamage, personalFractureProgress, personalFractureCount, autoForgeSettings, claimedMilestones, currentVaultId, userGuildId, guildHearths, serverFurnaceHeat, serverAnvilHp, raidContributionScore, loadSaveData, resetToFreshCharacter, appendCombatLog]);

  const currentVaultIdRef = useRef<number>(currentVaultId);
  currentVaultIdRef.current = currentVaultId;
  const isShieldBrokenRef = useRef<boolean>(isShieldBroken);
  isShieldBrokenRef.current = isShieldBroken;
  const activeForgersCountRef = useRef<number>(activeForgersCount);
  activeForgersCountRef.current = activeForgersCount;
  const furnaceOverheatTimeLeftRef = useRef<number>(furnaceOverheatTimeLeft);
  furnaceOverheatTimeLeftRef.current = furnaceOverheatTimeLeft;
  const skillCooldownsRef = useRef(skillCooldowns);
  skillCooldownsRef.current = skillCooldowns;
  const overdriveChargeRef = useRef<number>(overdriveCharge);
  overdriveChargeRef.current = overdriveCharge;

  const basePowerRef = useRef<number>(1);
  const autoForgeSnapshotRef = useRef<ReturnType<typeof getAutoForgeSnapshot> | null>(null);
  const applyPersonalFractureDamageRef = useRef<(dmg: number) => void>(() => {});
  const handleCastClassSkillRef = useRef<(slotKey: 'W' | 'E' | 'R') => void>(() => {});

  const arsenalBonuses = useMemo(() => calculateArsenalBonuses(equippedItems, upgrades), [equippedItems, upgrades]);
  const stanceSkillBonuses = useMemo(() => calculateStanceSkillBonuses(stanceSkills, activeStance), [stanceSkills, activeStance]);
  const timingBonusMs = arsenalBonuses.perfectWindowMs + stanceSkillBonuses.perfectWindowMs;
  const { run, needle, live, commit, picking, pick, active: combatActive } = useForgeRun(
    [appMode, activeSlotId, playerClassId, currentVaultId, gameState === 'gameover'].join('/'),
    appMode === 'play' && gameState === 'playing' && !!playerClassId && !isLoading &&
      !dailyOpen && !isGuideModalOpen && !isFlexCardOpen && !offlineSummary?.eligible && !leftPanelOpen && !rightPanelOpen,
    isShieldBroken, playerClassId === 'gravity', getTotalForgeLevel(upgrades) >= AUTO_FORGE_UNLOCK_LEVELS.KEEP_HEAT && autoForgeSettings.autoKeepHeat,
    arsenalBonuses.heatDecayReductionPct, latency,
    () => {
      setCombo(n => Math.floor(n / 2));
      canvasHandleRef.current?.spawnCombatText('TRƯỢT PHẢN CHẤN', 'Độ bền −12% · Chuỗi giảm một nửa', '#c85a2b', '#060914', false);
    }
  );
  const trialW = !tutorialCompleted && tutorialStep === 3;
  const fever = isShieldBroken || run.fever > 0;

  // Periodic co-op raid loop & Simulation Tick (Runs every 500ms)
  useEffect(() => {
    if (!combatActive) return;

    const timer = setInterval(() => {
      const vault = getCelestialVault(currentVaultIdRef.current);
      anvilStrikeTickCounterRef.current += 1;


      // 1. Overdrive cooldown
      setOverdriveTimeLeft((prev) => {
        if (prev <= 0) return 0;
        const next = Math.max(0, prev - 0.5);
        if (next === 0) {
          setOverdriveActive(false);
          // Pressure remains available to spend on E and R.
        }
        return next;
      });

      // 2. Shield break countdown (30s)
      setStanceWeave((prev) => {
        if (!prev) return null;
        if (prev.timeLeftSec <= 1) return null;
        return { ...prev, timeLeftSec: prev.timeLeftSec - 1 };
      });

      setShieldBreakTimeLeft((prev) => {
        if (prev <= 0) return 0;
        const next = Math.max(0, prev - 0.5);
        if (next === 0) {
          isShieldBrokenRef.current = false;
          setIsShieldBroken(false);
          setBossShieldPct(100.0);
          appendCombatLog('Vòm Trời tái lập Giáp Năng Lượng. Tiếp tục hợp lực Phá Giáp.', 'cyan');
        }
        return next;
      });

      // 2B. World Raid: Active Armor Regeneration vs Troupe Breakers
      if (!isShieldBrokenRef.current) {
        setArmorRegenFrozenTime((frozenSec) => {
          if (frozenSec > 0) return Math.max(0, frozenSec - 0.5);
          const regenDecay = vault.armorRegenPerSec * 0.5;
          const breakerCount = Math.max(1, Math.round(activeForgersCountRef.current * 0.25));
          const breakerGain = breakerCount * (0.8 + Math.random() * 0.4) * 0.5;
          const netBreakGain = breakerGain - regenDecay;

          setActiveArmorBreakPoints((prev) => {
            const next = Math.max(0, Math.min(vault.armorBreakMaxPoints, prev + netBreakGain));
            if (next >= vault.armorBreakMaxPoints) {
              isShieldBrokenRef.current = true;
              setIsShieldBroken(true);
              setShieldBreakTimeLeft(SHIELD_BREAK_DURATION_SEC);
              soundEngine.playGlobalBurstFanfare();
              appendCombatLog(
                `[WORLD RAID] Vỡ giáp. Bầu trời ${vault.name} nứt toác, Nhịp 120 BPM · ×2,5 sát thương.`,
                'gold'
              );
              return 0;
            }
            return next;
          });
          return 0;
        });
      }

      // 2B-Sync: Room Leader periodic world state broadcast (every 2.5s)
      if (anvilStrikeTickCounterRef.current % 5 === 0) {
        if (realtimeRoomRef.current?.isLeader()) {
          realtimeRoomRef.current.broadcastWorldState(latestWorldStateRef.current);
        }
      }

      // 2C. World Raid: Dynamic Furnace Heat Decay & Overheat Preservation
      setServerFurnaceHeat((prev) => {
        // If Chiêu R Overheat is active, preserve furnace heat (no decay)
        if (furnaceOverheatTimeLeftRef.current > 0) {
          return prev;
        }
        
        // Ambient natural floor temperature (e.g. 600°C for Tier 1)
        const ambientFloor = Math.round(vault.meltingThreshold * 0.4);
        if (prev <= ambientFloor) {
          return Math.max(ambientFloor, prev);
        }
        
        // Dynamic natural cooling per 0.5s tick when idling/AFK:
        // - Above 3,000°C: cools by -35°C/tick (-70°C/s)
        // - Above melting threshold: cools by -20°C/tick (-40°C/s)
        // - Normal range down to ambient: cools by -10°C/tick (-20°C/s)
        let decayAmount = 10;
        if (prev > 6000) {
          decayAmount = 80;
        } else if (prev > 3000) {
          decayAmount = 40;
        } else if (prev > vault.meltingThreshold) {
          decayAmount = 20;
        }
        return Math.max(ambientFloor, prev - decayAmount);
      });

      // 2D. World Raid: Great Server Anvil Durability & Wipe Check
      const healerCount = Math.max(1, Math.round(activeForgersCountRef.current * 0.20));
      const healerRepair = Math.round(healerCount * (0.5 + Math.random() * 0.4) * 0.5);
      setServerAnvilHp((prev) => {
        const next = Math.min(10000, prev + healerRepair);
        if (next <= 0) {
          // RAID WIPE TRIGGERED!
          setBossHp((hp) => Math.min(vault.maxHp, Math.round(hp + vault.maxHp * 0.15)));
          appendCombatLog(
            `[RAID WIPE · THIÊN KIẾP PHẢN PHỆ] ĐẠI ĐE THẦN ĐÃ VỠ VỤN. Bầu trời hấp thu nhiệt lực và hồi phục 15% HP.`,
            'gold'
          );
          soundEngine.playGlobalBurstFanfare();
          return 5000;
        }
        return next;
      });

      // 2E. World Raid: Phase Check (Tứ Trụ Khai Thiên) Countdown
      setPhaseCheckTimeLeft((prev) => {
        if (prev <= 0) return 0;
        const next = Math.max(0, prev - 0.5);
        if (next === 0) {
          setPhaseCheckActive(false);
          appendCombatLog(`[TỨ TRỤ KHAI THIÊN] Vượt qua Thiên Đạo Phán Quyết. Toàn server nhận thưởng cống hiến.`, 'gold');
          setLinhThach((lt) => lt + 1500);
          setTinhHoa((th) => th + 8);
        }
        return next;
      });

      const afSnap = autoForgeSnapshotRef.current;

      // 3B. Xích Lô Burn Stacks (Tro Tàn): Decays naturally when idle.
      setBurnStacks((currentBurn) => {
        if (currentBurn <= 0) return 0;
        return Math.random() < 0.25 ? currentBurn - 1 : currentBurn;
      });

      // 3C. Active-Idle Auto-Forge Execution (Lv.15 Khôi Lỗi Thợ Rèn & Lv.30 Tụ Linh Trận)
      let autoForgeTickDamage = 0;
      if (afSnap?.autoHammerActive && afSnap.strikesPerSec > 0) {
        autoHammerAccumulatorRef.current += afSnap.strikesPerSec * 0.5;
        const hits = Math.floor(autoHammerAccumulatorRef.current);
        if (hits > 0) {
          autoHammerAccumulatorRef.current -= hits;
          autoForgeTickDamage = Math.max(1, Math.round(afSnap.damagePerStrike * hits));
          setPlayerTotalDamage((d) => d + autoForgeTickDamage);
          applyPersonalFractureDamageRef.current(autoForgeTickDamage);
          pendingServerBatchRef.current.damage += autoForgeTickDamage;
          pendingServerBatchRef.current.raidContribution += Math.max(1, Math.round(autoForgeTickDamage * 0.05));
          canvasHandleRef.current?.triggerAutoForgeStrike(autoForgeTickDamage);
        }
        autoLtAccumulatorRef.current += afSnap.linhThachPerSec * 0.5;
        const ltWhole = Math.floor(autoLtAccumulatorRef.current);
        if (ltWhole > 0) {
          autoLtAccumulatorRef.current -= ltWhole;
          setLinhThach((lt) => lt + ltWhole);
        }
      }

      if (afSnap?.autoSkillsActive) {
        autoCastCooldownTickRef.current += 1;
        if (autoCastCooldownTickRef.current >= 2) {
          autoCastCooldownTickRef.current = 0;
          const cds = skillCooldownsRef.current;
          if (cds.E <= 0 && overdriveChargeRef.current >= 8 && live.current.heat < 850) {
            handleCastClassSkillRef.current('E');
          } else if (cds.W <= 0 && (live.current.heat >= 850)) {
            handleCastClassSkillRef.current('W');
          }
        }
      }

      // 4. Global countdown
      setGlobalCountdownSec((prev) => (prev <= 1 ? 180 : prev - 0.5));

      // 5. Atmospheric Seal Layer & Auto-Forge Boss HP progression
      setBossHp((prevHp) => {
        const nextHp = Math.max(0, prevHp - autoForgeTickDamage);

        const currentSeal = getAtmosphericSealLayer(nextHp, vault.maxHp);
        if (currentSeal.id > lastSealLayerIdRef.current) {
          lastSealLayerIdRef.current = currentSeal.id;
          soundEngine.playGlobalBurstFanfare();

          // Reward all players: Thiên Hàng Vũ Lộ!
          setLinhThach((lt) => lt + 1000);
          setTinhHoa((th) => th + 5);

          appendCombatLog(
            `[THIÊN HÀNG VŨ LỘ] Vòm Trời bị phá sập một tầng. Tiến vào ${currentSeal.name}. Mọi thợ rèn nhận +1,000 TT & +5 Hỏa Tủy.`,
            'gold'
          );
        }

        // World Raid: Tứ Trụ Khai Thiên (Phase Checks at 75%, 50%, 25%)
        const hpRatio = nextHp / vault.maxHp;
        for (const milestone of [0.75, 0.50, 0.25]) {
          const checkKey = `${vault.id}_${milestone}`;
          if (hpRatio <= milestone && !triggeredPhaseChecksRef.current[checkKey]) {
            triggeredPhaseChecksRef.current[checkKey] = true;
            setPhaseCheckActive(true);
            setPhaseCheckTimeLeft(30);
            soundEngine.playGlobalBurstFanfare();
            appendCombatLog(
              `[TỨ TRỤ KHAI THIÊN] Vòm Trời tụt xuống ${(milestone * 100).toFixed(0)}% HP! 4 Lõi Phong Ấn khai mở trong 30 giây.`,
              'gold'
            );
          }
        }

        if (nextHp <= 0) {
          setGameState('gameover');
          soundEngine.playGlobalBurstFanfare();
        }
        return nextHp;
      });

      setGlobalSynergyPct((prevSyn) => Math.min(100, Number((prevSyn + 0.4).toFixed(1))));
// activeForgersCount jitter removed: no fake bots
    }, 500);

    return () => clearInterval(timer);
  }, [combatActive, appendCombatLog, live]);

  const basePower = calculateBasePower(upgrades);
  basePowerRef.current = basePower;
  const spiritBonusMult = calculateSpiritMultiplier(spiritNodes);
  const currentVault = getCelestialVault(currentVaultId);
  const currentSeal = getAtmosphericSealLayer(bossHp, currentVault.maxHp);
  const tier2Unlocked = playerTotalDamage >= 100_000 || claimedMilestones.includes('tier_3');
  const heroWeaponTier = resolveWeaponTierKey({
    hammerUpgradeLevel: upgrades.find((u) => u.id === 'celestial_hammer_core')?.level || 0,
    equippedHammerRarity: equippedItems.hammer?.rarity,
    equippedHammerId: equippedItems.hammer?.id,
  });
  const effectiveRankScore = Math.max(playerTotalDamage, raidContributionScore);
  const forgerRank = getForgerRank(effectiveRankScore);

  const totalForgeLevel = getTotalForgeLevel(upgrades);
  const autoForgeSnapshot = getAutoForgeSnapshot(
    totalForgeLevel,
    basePower,
    arsenalBonuses.afkLinhThachPerMin || 0,
    autoForgeSettings,
    serverFurnaceHeat < currentVault.meltingThreshold
  );
  autoForgeSnapshotRef.current = autoForgeSnapshot;

  const personalFractureMaxHp = getPersonalFractureMaxHp(currentVaultId, personalFractureCount, basePower);

  const applyPersonalFractureDamage = useCallback(
    (damageDealt: number) => {
      if (damageDealt <= 0) return;
      const res = advancePersonalFracture({
        currentProgress: personalFractureProgressRef.current,
        damageDealt,
        vaultFloorId: currentVaultIdRef.current,
        personalFractureCount: personalFractureCountRef.current,
        basePower: basePowerRef.current,
      });
      personalFractureProgressRef.current = res.nextProgress;
      personalFractureCountRef.current = res.nextFractureCount;
      setPersonalFractureProgress(res.nextProgress);
      setPersonalFractureCount(res.nextFractureCount);

      if (res.shardsBroken > 0) {
        setLinhThach((lt) => lt + res.rewards.linhThach);
        setIronDust((d) => d + res.rewards.ironDust);
        if (res.rewards.tinhHoa > 0) {
          setTinhHoa((th) => th + res.rewards.tinhHoa);
        }
        soundEngine.playGlobalBurstFanfare();
        canvasHandleRef.current?.spawnCombatText(
          `VỠ MẢNH THIÊN ĐẠO x${res.shardsBroken}.`,
          `+${res.rewards.linhThach} TT · +${res.rewards.ironDust} Bụi${res.rewards.tinhHoa > 0 ? ` · +${res.rewards.tinhHoa} Hỏa Tủy` : ''}`,
          '#38BDF8',
          '#FBBF24',
          true
        );
        appendCombatLog(
          `[PHÁ MẢNH CÁ NHÂN #${res.nextFractureCount}] Nghiền nát ${res.shardsBroken} Mảnh Thiên Đạo. Nhận +${res.rewards.linhThach} TT, +${res.rewards.ironDust} Mạt Sắt${res.rewards.tinhHoa > 0 ? `, +${res.rewards.tinhHoa} Hỏa Tủy` : ''}.`,
          'gold'
        );
      }
    },
    [appendCombatLog]
  );
  applyPersonalFractureDamageRef.current = applyPersonalFractureDamage;

  const handleToggleAutoForge = useCallback(
    (key: keyof AutoForgeSettings) => {
      setAutoForgeSettings((prev) => {
        const next = { ...prev, [key]: !prev[key] };
        const label =
          key === 'autoKeepHeat'
            ? 'Hỏa Linh Bễ Thổi'
            : key === 'autoHammer'
            ? 'Khôi Lỗi Thợ Rèn'
            : 'Tụ Linh Trận';
        appendCombatLog(
          `[AUTO-FORGE] ${next[key] ? 'Đã bật' : 'Đã tắt'} [${label}].`,
          next[key] ? 'cyan' : 'neutral'
        );
        return next;
      });
    },
    [appendCombatLog]
  );

  const handleClaimOfflineRewards = useCallback(() => {
    if (!offlineSummary || !offlineSummary.eligible) {
      setOfflineSummary(null);
      return;
    }
    setLinhThach((lt) => lt + offlineSummary.linhThachEarned);
    setIronDust((d) => d + offlineSummary.ironDustEarned);
    if (offlineSummary.tinhHoaEarned > 0) {
      setTinhHoa((th) => th + offlineSummary.tinhHoaEarned);
    }
    if (offlineSummary.totalDamageDealt > 0) {
      setPlayerTotalDamage((d) => d + offlineSummary.totalDamageDealt);
      const res = advancePersonalFracture({
        currentProgress: personalFractureProgressRef.current,
        damageDealt: offlineSummary.totalDamageDealt,
        vaultFloorId: currentVaultIdRef.current,
        personalFractureCount: personalFractureCountRef.current,
        basePower: basePowerRef.current,
      });
      personalFractureProgressRef.current = res.nextProgress;
      personalFractureCountRef.current = res.nextFractureCount;
      setPersonalFractureProgress(res.nextProgress);
      setPersonalFractureCount(res.nextFractureCount);
    }
    soundEngine.playGlobalBurstFanfare();
    appendCombatLog(
      `[TỌA THIỀN NGOẠI TUYẾN] Thu hoạch ${offlineSummary.cappedMinutes} phút bế quan: +${offlineSummary.linhThachEarned} TT, +${offlineSummary.ironDustEarned} Mạt Sắt${offlineSummary.tinhHoaEarned > 0 ? `, +${offlineSummary.tinhHoaEarned} Hỏa Tủy` : ''}.`,
      'gold'
    );
    setOfflineSummary(null);
  }, [offlineSummary, appendCombatLog]);

  // Evaluate Offline Tọa Thiền once when entering 'playing' from a saved session
  useEffect(() => {
    if (gameState !== 'playing' || hasCheckedOfflineRef.current) return;
    hasCheckedOfflineRef.current = true;
    try {
      const s = getInitialSaveString();
      if (!s) return;
      const parsed = JSON.parse(s);
      if (typeof parsed.lastActiveTimestamp !== 'number') return;
      const elapsedMs = Date.now() - parsed.lastActiveTimestamp;
      const summary = calculateOfflineProgression({
        elapsedMs,
        totalForgeLevel,
        basePower,
        afkLinhThachPerMin: arsenalBonuses.afkLinhThachPerMin || 0,
        vaultFloorId: currentVaultId,
        settings: autoForgeSettings,
      });
      if (summary.eligible) {
        setOfflineSummary(summary);
      }
    } catch {}
  }, [gameState, totalForgeLevel, basePower, arsenalBonuses.afkLinhThachPerMin, currentVaultId, autoForgeSettings]);

  // Player Strike Handler
  const handleHeroStrike = useCallback(
    (_forceGolden = false) => {
      soundEngine.unlockAudio();
      const currentSt = gameStateRef.current;
      if (currentSt !== 'playing') {
        if (currentSt === 'title') startGame();
        return;
      }

      if (!combatActive || live.current.choices.length) return;
      // Throttle tối thiểu 100ms giữa các nhát gõ chống spam/macro quá tải đồ họa & âm thanh
      const now = performance.now();
      if (now - lastHeroStrikeTimeRef.current < 100) {
        return;
      }
      lastHeroStrikeTimeRef.current = now;

      const forge = live.current;
      const hit = judgeStrike(forge, playerClassId === 'gravity', isShieldBroken, timingBonusMs, latency);
      const grade: JudgmentGrade = hit.perfect ? 'PERFECT' : 'GREAT';


      const outcome = calculateStrikeOutcome({
        grade,
        stance: activeStance,
        basePower,
        combo,
        overdriveCharge,
        overdriveActive,
        bossShieldPct: isShieldBroken ? 0 : bossShieldPct,
        spiritBonusMult,
        globalBurstActive,
        anvilHeat: forge.heat,
        parry: hit.parry,
        relics: forge.relics,
        overheated: forge.overheat > 0,
        durability: forge.durability,
        sealDamageReductionPct: currentSeal.damageReductionPct,
        isShieldBroken: fever,
        arsenalBonuses,
        stanceSkillBonuses,
        forgerRankMultiplier: forgerRank.damageMultiplier,
        currentFloorId: currentVaultId,
        stanceWeave,
        serverFurnaceHeat,
        vaultMeltingThreshold: currentVault.meltingThreshold,
        isFrozenSky: serverFurnaceHeat < currentVault.meltingThreshold,
      });

      const isCritHit = !!outcome.isCrit;
      const isOverdriveNow = overdriveActive || outcome.triggeredOverdrive;

      // 1. Trigger Panoramic Canvas 2D Strike Visuals
      canvasHandleRef.current?.triggerHeroStrike(isCritHit || hit.perfect || hit.parry);

      // 2. Spawn Floating Text in Canvas (Pure Integer RPG numbers)
      const isGlancingHit = outcome.isGlancingHit;

      // Dynamic, juicy combat damage fountain
      canvasHandleRef.current?.spawnCombatNumber(
        outcome.damage,
        grade,
        outcome.displayMultiplier,
        isCritHit,
        hit.perfect,
        activeStance
      );

      // 3. Audio & Haptics
      soundEngine.playAnvilStrike(
        hit.parry ? 'PERFECT' : grade,
        activeStance,
        isCritHit || isOverdriveNow, fever
      );
      hapticEngine.playStrike(isCritHit, isOverdriveNow);

      // 4. Update Anvil Heat (Nhiệt)
      const nextRun = strikeRun(forge, hit, outcome.heatGain);
      commit(nextRun);
      if (hit.parry) {
        canvasHandleRef.current?.spawnCombatText('PHẢN CHẤN ×5', nextRun.guard === 100 ? 'VỠ GIÁP · 120 BPM' : 'Áp lực +4', '#fff4d6', '#d4a24c', true);
        appendCombatLog('Phản chấn · ' + outcome.damage + ' sát thương · Áp lực +4', 'gold');
      }

      // 4B. Stance W (Xích Lô): Burn Stacks Application
      if (activeStance === 'W') {
        const addedBurn = isCritHit ? 2 : 1;
        setBurnStacks((prev) => Math.min(80, prev + addedBurn));
      }

      // 4C. World Raid: Update Server Furnace Heat, Anvil Repair & Frozen Regen
      if (outcome.serverHeatGain !== 0) {
        setServerFurnaceHeat((prev) => Math.max(0, Math.min(10000, prev + outcome.serverHeatGain)));
      }
      if (outcome.anvilRepairGain > 0) {
        setServerAnvilHp((prev) => Math.min(10000, prev + outcome.anvilRepairGain));
      }
      if (outcome.anvilDamage > 0) {
        setServerAnvilHp((prev) => Math.max(0, prev - outcome.anvilDamage));
      }
      if (outcome.freezeRegenSec > 0) {
        setArmorRegenFrozenTime((t) => Math.min(5, t + outcome.freezeRegenSec));
      }
      setRaidContributionScore((rcs) => rcs + outcome.raidContributionGain);

      // 4D. Accumulate into Cloudflare Worker strike batch (Batched 3s Flush)
      pendingServerBatchRef.current.damage += outcome.damage;
      pendingServerBatchRef.current.raidContribution += outcome.raidContributionGain;
      pendingServerBatchRef.current.shatterPoints += outcome.armorBreakGain;
      pendingServerBatchRef.current.furnaceCooling += outcome.serverHeatGain;
      pendingServerBatchRef.current.anvilRepair += outcome.anvilRepairGain;

      // Tutorial Step 1 & 2 Progression
      if (!tutorialCompleted) {
        if (tutorialStep === 1) {
          setTutorialStrikes((prev) => {
            const next = prev + 1;
            if (next >= 3) {
              setTutorialStep(2);
              canvasHandleRef.current?.spawnCombatText('BƯỚC 1 HOÀN THÀNH.', 'THỔI BÙNG HỎA LÒ.', '#F59E0B', '#FFFFFF', true);
              appendCombatLog('[HƯỚNG DẪN TÂN THỦ] Hoàn thành Bước 1. Hãy tiếp tục gõ để thổi bùng Hỏa Lò.', 'gold');
            }
            return next;
          });
        } else if (tutorialStep === 2) {
          setTutorialHeatStrikes((prev) => {
            const next = prev + 1;
            if (next >= 5) {
              setTutorialStep(3);
              setOverdriveCharge((ov) => Math.max(ov, 2));
              canvasHandleRef.current?.spawnCombatText('HỎA LÒ RỰC CHÁY.', 'THỨC TỈNH TUYỆT KỸ [W].', '#FF4D00', '#F59E0B', true);
              appendCombatLog('[HƯỚNG DẪN TÂN THỦ] Hoàn thành Bước 2. Năng lượng Thần Lực đã nạp sẵn, hãy bấm phím [W] để tung chiêu thức.', 'cyan');
            }
            return next;
          });
        }
      }

      // 5. Update Phá Giáp Resonance (Active Armor Break Points)
      if (!isShieldBroken) {
        setActiveArmorBreakPoints((prev) => {
          const next = prev + outcome.armorBreakGain;
          if (next >= currentVault.armorBreakMaxPoints) {
            setIsShieldBroken(true);
            setShieldBreakTimeLeft(SHIELD_BREAK_DURATION_SEC);
            soundEngine.playGlobalBurstFanfare();
            appendCombatLog(
              `GIÁP BẦU TRỜI TAN VỠ! 120 BPM · ×2,5 sát thương trong 30 giây.`,
              'gold'
            );

            // Phase 2: Stance W Master Perk (Phần Thiên Đỉnh)
            const w5Unlocked = stanceSkills.some((s) => s.id === 'w_tier_5' && s.unlocked);
            if (w5Unlocked && burnStacks > 0) {
              const detonateDmg = Math.round(burnStacks * 15 * 3);
              setBossHp((hp) => Math.max(0, hp - detonateDmg));
              setPlayerTotalDamage((dmg) => dmg + detonateDmg);
              canvasHandleRef.current?.spawnCombatText(
                'PHẦN THIÊN ĐỈNH. BÙNG NỔ',
                `KÍCH NỔ ${burnStacks} TẦNG LỬA: -${detonateDmg} DMG`,
                '#FF4D00',
                '#FFD700',
                true
              );
              appendCombatLog(
                `[PHẦN THIÊN ĐỈNH] Vỡ giáp kích nổ toàn bộ ${burnStacks} tầng lửa, giáng bạo liệt -${detonateDmg} DMG.`,
                'gold'
              );
              setBurnStacks(0);
            }

            return 0;
          }
          return next;
        });
      }

      // 6. Send strike to multiplayer gateway queue & broadcast to real-time peers
      mpClientRef.current?.recordStrike({
        stance: activeStance,
        quality: grade,
        damage: outcome.damage,
        resonance: outcome.resonanceGain,
        offsetMs: 0,
        isCrit: outcome.triggeredOverdrive || overdriveActive || false,
      });

      realtimeRoomRef.current?.broadcastStrike(
        outcome.damage,
        false,
        !!outcome.isCrit
      );

      // 7. Update Combo & Overdrive
      setCombo(outcome.nextCombo);
      setMaxCombo((prev) => Math.max(prev, outcome.nextCombo));
      if (hit.perfect) {
        setPerfectCount((prev) => prev + 1);
      }

      setOverdriveCharge(outcome.nextOverdriveCharge);
      if (outcome.triggeredOverdrive) {
        setOverdriveActive(true);
        setOverdriveTimeLeft(8.0);
        appendCombatLog(
          'Đủ 8 điểm áp lực. Dùng E hoặc giữ đến 16 để dùng R.',
          'cyan'
        );
      }

      // 8. Resources & Damage (Tinh Thạch: 1-2 on great, 5 on perfect)
      if (outcome.damage > 0) {
        setLinhThach((prev) => prev + outcome.linhThachEarned);

        setPlayerTotalDamage((prev) => prev + outcome.damage);
        applyPersonalFractureDamage(outcome.damage);

        setGlobalSynergyPct((prevSyn) => Math.min(100, Number((prevSyn + 0.1).toFixed(1))));

        setBossHp((prevHp) => {
          const nextHp = Math.max(0, prevHp - outcome.damage);
          if (nextHp <= 0) {
            setGameState('gameover');
            soundEngine.playGlobalBurstFanfare();
          }
          return nextHp;
        });

        // 8B. Phase 2 Stance Master Perks
        // Stance Q Master Perk: Cửu Thiên Lôi Ấn (15 consecutive Perfect hits triggers -500 pure DMG)
        if (activeStance === 'Q') {
          if (hit.perfect) {
            goldenStreakRef.current += 1;
            const q5Unlocked = stanceSkills.some((s) => s.id === 'q_tier_5' && s.unlocked);
            if (goldenStreakRef.current >= 15 && q5Unlocked) {
              goldenStreakRef.current = 0;
              const pureLightningDmg = 500;
              setBossHp((hp) => Math.max(0, hp - pureLightningDmg));
              setPlayerTotalDamage((dmg) => dmg + pureLightningDmg);
              applyPersonalFractureDamage(pureLightningDmg);
              soundEngine.playGlobalBurstFanfare();
              canvasHandleRef.current?.spawnCombatText(
                'CỬU THIÊN LÔI ẤN! -500 DMG',
                'SẤM SÉT XUYÊN THỦNG 100% GIÁP TRỜI',
                '#00F0FF',
                '#FFFFFF',
                true
              );
              appendCombatLog(
                '[CỬU THIÊN LÔI ẤN] Chuỗi Bạo Kích 15 đòn liên tiếp. Thiên lôi giáng -500 DMG xuyên giáp trời.',
                'gold'
              );
            }
          } else {
            goldenStreakRef.current = 0;
          }
        } else {
          goldenStreakRef.current = 0;
        }

        // Stance E Master Perk: Đoạn Khung Chùy (Boss HP <= 30%, 30% execute chance for x5.0)
        if (activeStance === 'E') {
          const e5Unlocked = stanceSkills.some((s) => s.id === 'e_tier_5' && s.unlocked);
          if (e5Unlocked && bossHp <= currentVault.maxHp * 0.3) {
            if (Math.random() < 0.3) {
              const executeBonusDmg = outcome.damage * 4;
              setBossHp((hp) => Math.max(0, hp - executeBonusDmg));
              setPlayerTotalDamage((dmg) => dmg + executeBonusDmg);
              applyPersonalFractureDamage(executeBonusDmg);
              canvasHandleRef.current?.spawnCombatText(
                'ĐOẠN KHUNG CHÙY! x5.0',
                `TRẢM SÁT BẦU TRỜI: -${outcome.damage * 5} DMG`,
                '#A855F7',
                '#FFD700',
                true
              );
              appendCombatLog(
                `[ĐOẠN KHUNG CHÙY] Trảm sát kích hoạt x5.0 sát thương (-${outcome.damage * 5} DMG).`,
                'gold'
              );
            }
          }
        }



        // 9. Procedural ARPG Loot Drop Check with MMORPG Drop Table & Dual Pity
        const dropResult = rollLootDrop({
          grade,
          isOverdrive: outcome.triggeredOverdrive || overdriveActive,
          isShieldBreak: isShieldBroken,
          magicFindPct: arsenalBonuses.magicFindPct,
          vaultFloorId: currentVaultId,
          anvilPityCount,
        });

        if (dropResult.newPityCount !== anvilPityCount) {
          setAnvilPityCount(dropResult.newPityCount);
        }

        // 1. Regular Material Drop: Iron Dust (Mạt Sắt)
        if (dropResult.ironDustDrop && dropResult.ironDustDrop > 0) {
          const dust = dropResult.ironDustDrop;
          setIronDust((d) => d + dust);
          appendCombatLog(`Thu nhặt +${dust} Mạt Sắt từ tàn dư đe thép.`, 'cyan');
        }

        // 2. Super Rare Material: Hỏa Tủy Thần Hồn
        if (dropResult.tinhHoaDrop && dropResult.tinhHoaDrop > 0) {
          const th = dropResult.tinhHoaDrop;
          setTinhHoa((prev) => prev + th);
          addLootToast({
            type: 'tinhHoa',
            tinhHoaAmount: th,
          });
          soundEngine.playGlobalBurstFanfare();
          appendCombatLog(`[THIÊN ĐỊA HỎA TỦY] Đòn Bạo Kích ngưng tụ +${th} Hỏa Tủy Thần Hồn.`, 'gold');
        }

        // 3. Truly Rare Rune Gem Drop (Phù Thạch Khảm Nạm)
        if (dropResult.gemDrop) {
          const gem = dropResult.gemDrop;
          setRunePouch((prev) => [gem, ...prev]);
          addLootToast({
            type: 'gem',
            gem,
          });
          soundEngine.playGlobalBurstFanfare();
          appendCombatLog(`[THẦN KHÍ KHẢM BẢO] Chấn động rớt xuống Phù Thạch: [${gem.name}] (${gem.statLabel}).`, 'gold');
        }
      }

      if (isGlancingHit) {
        appendCombatLog(
          `[DỘI BÚA] Lực Chùy quá cao so với Nhiệt Lò (${arsenalBonuses.coreStats.str} > 2.5x ${arsenalBonuses.coreStats.int}). Sát thương giảm 35%.`,
          'red'
        );
      } else if (isCritHit) {
        appendCombatLog(
          `[BẠO KÍCH] [${activeStance}] giáng -${outcome.damage} DMG! (+${outcome.linhThachEarned} TT)`,
          'cyan'
        );
      } else if (isOverdriveNow) {
        appendCombatLog(
          `[OVERDRIVE] [${activeStance}] giáng -${outcome.damage} DMG! (+${outcome.linhThachEarned} TT)`,
          'gold'
        );
      } else {
        appendCombatLog(
          `Nhát búa [${activeStance}]. Giáng -${outcome.damage} DMG (+${outcome.linhThachEarned} TT)`,
          'neutral'
        );
      }
    },
    [
      startGame,
      activeStance,
      basePower,
      combo,
      overdriveCharge,
      overdriveActive,
      bossShieldPct,
      spiritBonusMult,
      globalBurstActive,
      combatActive, live, commit, playerClassId, fever,
      currentSeal.damageReductionPct,
      isShieldBroken,
      arsenalBonuses,
      stanceSkills, stanceSkillBonuses, timingBonusMs, latency,
      forgerRank.damageMultiplier,
      currentVaultId,
      stanceWeave,
      serverFurnaceHeat,
      anvilPityCount,
      tutorialCompleted,
      tutorialStep,
      burnStacks,
      bossHp,
      currentVault,
      addLootToast,
      appendCombatLog,
      applyPersonalFractureDamage,
    ]
  );

  const handleTriggerGlobalBurst = useCallback(() => {
    if (globalSynergyPct < 100 || globalBurstActive) return;
    const r5Unlocked = stanceSkills.some((s) => s.id === 'r_tier_5' && s.unlocked);
    const burstDurationMs = r5Unlocked ? 23000 : 8000;
    const burstDamage = r5Unlocked ? 37500 : 25000;

    soundEngine.playGlobalBurstFanfare();
    setGlobalBurstActive(true);
    setGlobalSynergyPct(0);
    setBossHp((prev) => Math.max(0, prev - burstDamage));
    setPlayerTotalDamage((prev) => prev + burstDamage);
    setIsShieldBroken(true);
    setShieldBreakTimeLeft(r5Unlocked ? 45 : 30);
    appendCombatLog(
      r5Unlocked
        ? '[KHÚC KHẢI HOÀN] ĐẠI CỘNG HƯỞNG BÙNG NỔ. Giáng thiên lôi x1.5 (-37,500 DMG) & duy trì hào quang 23 giây.'
        : 'ĐẠI CỘNG HƯỞNG VẠN DÂN BÙNG NỔ. Giáng thiên lôi -25,000 DMG & vỡ giáp toàn vòm trời.',
      'gold'
    );
    setTimeout(() => setGlobalBurstActive(false), burstDurationMs);
  }, [globalSynergyPct, globalBurstActive, stanceSkills, appendCombatLog]);

  const handleUnlockStanceSkill = useCallback(
    (skillId: string) => {
      const rank = getForgerRank(playerTotalDamage);
      if (!canUnlockStanceSkill(skillId, stanceSkills, tinhHoa, rank.tier)) return;
      const target = stanceSkills.find((s) => s.id === skillId);
      if (!target) return;

      setTinhHoa((th) => th - target.costTinhHoa);
      setStanceSkills((prev) =>
        prev.map((s) => (s.id === skillId ? { ...s, unlocked: true } : s))
      );
      soundEngine.playGlobalBurstFanfare();
      const stanceName = HAMMER_STANCES[target.stance].name;
      appendCombatLog(
        `[LĨNH HỘI KỸ PHÁP] Đã khai mở [Tầng ${target.tier}: ${target.name}] của thế [${stanceName}].`,
        'gold'
      );
    },
    [stanceSkills, tinhHoa, playerTotalDamage, appendCombatLog]
  );

  // Phase 3: Celestial Vaults, Blacksmith Guilds & Quenching Handlers
  const handleSelectVault = useCallback(
    (vaultId: number) => {
      const v = getCelestialVault(vaultId);
      setCurrentVaultId(vaultId);
      setBossHp(v.maxHp);
      setBossTrailHp(v.maxHp);
      setBossShieldPct(100.0);
      setIsShieldBroken(false);
      setShieldBreakTimeLeft(0);
      setResonanceStrikes(0);
      soundEngine.playGlobalBurstFanfare();
      appendCombatLog(
        `[CHUYỂN VÒM TRỜI] Đã tiến vào ${v.title} (${v.name}). Trùm trấn thủ: [${v.bossName}] (${formatInteger(
          v.maxHp
        )} HP).`,
        'cyan'
      );
    },
    [appendCombatLog]
  );

  const handleSelectGuild = useCallback(
    (guildId: string) => {
      const g = getGuild(guildId);
      setUserGuildId(guildId);
      soundEngine.playStanceSwitch(g.preferredStance);
      appendCombatLog(
        `[GIA NHẬP PHƯỜNG RÈN] Bạn đã gia nhập [${g.name}]. Nhận hào quang: ${g.auraPerk}.`,
        'gold'
      );
    },
    [appendCombatLog]
  );

  const handleDonateHearth = useCallback(
    (guildId: string, amount: number) => {
      if (linhThach < amount) return;
      setLinhThach((lt) => lt - amount);
      setGuildHearths((prev) => {
        const current = prev[guildId] || { level: 1, exp: 0 };
        const nextExp = current.exp + amount;
        const expNeeded = current.level * 1000;
        let nextLevel = current.level;
        let remainingExp = nextExp;

        if (nextExp >= expNeeded && nextLevel < 10) {
          nextLevel += 1;
          remainingExp = nextExp - expNeeded;
          soundEngine.playGlobalBurstFanfare();
          appendCombatLog(
            `[ĐẠI HỎA LÒ THĂNG CẤP] Đại Hỏa Lò Phường Rèn đã đạt CẤP ${nextLevel}. Hào quang bang hội tăng thêm.`,
            'gold'
          );
        } else {
          soundEngine.playStanceSwitch('W');
          appendCombatLog(
            `[QUYÊN GÓP HỎA LÒ] Đã đóng góp +${amount} Tinh Thạch vào Đại Hỏa Lò.`,
            'cyan'
          );
        }

        return {
          ...prev,
          [guildId]: { level: nextLevel, exp: remainingExp },
        };
      });
    },
    [linhThach, appendCombatLog]
  );

  const handleQuenchItem = useCallback(
    (itemId: string, quenchType: QuenchType) => {
      if (linhThach < 150 || tinhHoa < 1) return;
      setLinhThach((lt) => lt - 150);
      setTinhHoa((th) => th - 1);

      const updateItem = (item: EquipmentItem | null) => {
        if (!item || item.id !== itemId) return item;
        return { ...item, quench: quenchType };
      };

      setEquippedItems((prev) => {
        const next = { ...prev };
        for (const key of Object.keys(next) as EquipmentSlotKey[]) {
          if (next[key]?.id === itemId) {
            next[key] = updateItem(next[key]);
          }
        }
        return next;
      });

      setInventory((prev) => prev.map((it) => (it.id === itemId ? updateItem(it)! : it)));

      soundEngine.playGlobalBurstFanfare();
      const quenchMeta = QUENCH_OPTIONS.find((q) => q.type === quenchType);
      appendCombatLog(
        `[TÔI LỬA NGUYÊN TỐ] Đã tôi [${quenchMeta?.name}] cho trang bị thành công.`,
        'gold'
      );
    },
    [linhThach, tinhHoa, appendCombatLog]
  );

  const handleBuyUpgrade = useCallback(
    (upgradeId: string) => {
      const eqCheck = checkForgeEquilibrium(upgrades, upgradeId);
      if (!eqCheck.allowed) {
        soundEngine.playComboStreakSound?.(1);
        appendCombatLog(
          `${eqCheck.reason}`,
          'red'
        );
        return;
      }

      setUpgrades((prev) =>
        prev.map((u) => {
          if (u.id !== upgradeId) return u;
          const cost = getUpgradeCost(u);
          if (linhThach < cost || u.level >= u.maxLevel) return u;
          setLinhThach((lt) => lt - cost);
          soundEngine.playStanceSwitch('E');
          appendCombatLog(`Rèn Cấp thành công: ${u.name} lên Cấp ${u.level + 1}.`, 'gold');
          return { ...u, level: u.level + 1 };
        })
      );
    },
    [linhThach, upgrades, appendCombatLog]
  );

  const handleUnlockSpiritNode = useCallback(
    (nodeId: string) => {
      if (!canUnlockSpiritNode(nodeId, spiritNodes, tinhHoa, tier2Unlocked)) return;
      const target = spiritNodes.find((n) => n.id === nodeId);
      if (!target) return;
      setTinhHoa((th) => th - target.costTinhHoa);
      setSpiritNodes((prev) =>
        prev.map((n) => (n.id === nodeId ? { ...n, unlocked: true } : n))
      );
      soundEngine.playGlobalBurstFanfare();
      appendCombatLog(
        `Khai mở Chòm Sao Thần Hồn: ${target.name} (+${Math.round(target.bonusMult * 100)}% Công Lực).`,
        'cyan'
      );
    },
    [spiritNodes, tinhHoa, tier2Unlocked, appendCombatLog]
  );

  // ARPG Equipment & Backpack Handlers (Equip, Unequip, Salvage, Quick Salvage)
  const handleEquipItem = useCallback(
    (item: EquipmentItem) => {
      const currentEquipped = equippedItems[item.slotKey];
      setEquippedItems((prev) => ({
        ...prev,
        [item.slotKey]: item,
      }));
      setInventory((prev) => {
        const withoutItem = prev.filter((it) => it.id !== item.id);
        return currentEquipped ? [currentEquipped, ...withoutItem] : withoutItem;
      });
      soundEngine.playStanceSwitch('E');
      appendCombatLog(`Đã trang bị: [${item.name}].`, 'gold');
    },
    [equippedItems, appendCombatLog]
  );

  const handleUnequipItem = useCallback(
    (slotKey: EquipmentSlotKey) => {
      const item = equippedItems[slotKey];
      if (!item) return;
      if (inventory.length >= MAX_INVENTORY_SLOTS) {
        appendCombatLog('Túi đồ đã đầy, không thể tháo trang bị.', 'red');
        return;
      }
      setEquippedItems((prev) => ({
        ...prev,
        [slotKey]: null,
      }));
      setInventory((prev) => [item, ...prev]);
      soundEngine.playStanceSwitch('Q');
      appendCombatLog(`Đã tháo [${item.name}] về túi đồ.`, 'cyan');
    },
    [equippedItems, inventory.length, appendCombatLog]
  );

  const handleSalvageItem = useCallback(
    (item: EquipmentItem) => {
      const yieldReward = getSalvageYield(item);
      setLinhThach((prev) => prev + yieldReward.linhThach);
      if (yieldReward.tinhHoa > 0) {
        setTinhHoa((prev) => prev + yieldReward.tinhHoa);
      }
      if (yieldReward.ironDust > 0) {
        setIronDust((prev) => prev + yieldReward.ironDust);
      }
      if (yieldReward.celestialStar > 0) {
        setCelestialStars((prev) => prev + yieldReward.celestialStar);
      }
      if (equippedItems[item.slotKey]?.id === item.id) {
        setEquippedItems((prev) => ({
          ...prev,
          [item.slotKey]: null,
        }));
      } else {
        setInventory((prev) => prev.filter((it) => it.id !== item.id));
      }
      soundEngine.playStanceSwitch('W');
      appendCombatLog(
        `Phân giải [${item.name}]: Thu được +${yieldReward.ironDust} Mạt Sắt, +${yieldReward.linhThach} Tinh Thạch${
          yieldReward.tinhHoa > 0 ? `, +${yieldReward.tinhHoa} Hỏa Tủy` : ''
        }${yieldReward.celestialStar > 0 ? `, +${yieldReward.celestialStar} Thiên Tinh` : ''}.`,
        'gold'
      );
    },
    [equippedItems, appendCombatLog]
  );

  const handleQuickSalvage = useCallback(
    (rarities: ItemRarity[]) => {
      const targetItems = inventory.filter((it) => rarities.includes(it.rarity));
      if (targetItems.length === 0) return;

      let totalLT = 0;
      let totalTH = 0;
      let totalDust = 0;
      let totalStars = 0;
      targetItems.forEach((it) => {
        const r = getSalvageYield(it);
        totalLT += r.linhThach;
        totalTH += r.tinhHoa;
        totalDust += r.ironDust;
        totalStars += r.celestialStar;
      });

      setLinhThach((prev) => prev + totalLT);
      if (totalTH > 0) setTinhHoa((prev) => prev + totalTH);
      if (totalDust > 0) setIronDust((prev) => prev + totalDust);
      if (totalStars > 0) setCelestialStars((prev) => prev + totalStars);

      setInventory((prev) => prev.filter((it) => !rarities.includes(it.rarity)));
      soundEngine.playGlobalBurstFanfare();
      appendCombatLog(
        `[PHÂN GIẢI NHANH] Đã tách ${targetItems.length} món trang bị. Thu được +${totalDust} Mạt Sắt, +${totalLT.toLocaleString(
          'en-US'
        )} Tinh Thạch${totalTH > 0 ? `, +${totalTH} Hỏa Tủy` : ''}${totalStars > 0 ? `, +${totalStars} Thiên Tinh` : ''}.`,
        'cyan'
      );
    },
    [inventory, appendCombatLog]
  );

  const handleToggleAutoSalvage = useCallback((tierKey: 'tierE' | 'tierD' | 'tierC') => {
    setAutoSalvageTiers((prev) => ({
      ...prev,
      [tierKey]: !prev[tierKey],
    }));
  }, []);

  // =========================================================================
  // PERMANENT ARSENAL HANDLERS: TEMPERING, ASCENSION & RUNE SOCKETING
  // =========================================================================
  const handleTemperEquipment = useCallback(
    (slotKey: EquipmentSlotKey) => {
      const item = equippedItems[slotKey];
      if (!item) return;
      const currentLvl = item.level || 1;
      if (currentLvl >= 20) {
        appendCombatLog(`[${item.name}] đã đạt cấp tối đa 20/20. Hãy thối hỏa đột phá bậc.`, 'gold');
        return;
      }
      const cost = getTemperCost(item);
      if (ironDust < cost.ironDust || linhThach < cost.linhThach) {
        appendCombatLog(
          `Không đủ tài nguyên Tôi Luyện. Cần ${cost.ironDust} Mạt Sắt & ${cost.linhThach.toLocaleString()} Tinh Thạch.`,
          'red'
        );
        return;
      }

      setIronDust((d) => d - cost.ironDust);
      setLinhThach((lt) => lt - cost.linhThach);

      const tempered = temperEquipment(item);
      setEquippedItems((prev) => ({
        ...prev,
        [slotKey]: tempered,
      }));

      soundEngine.playAnvilStrike('GREAT', activeStance, false);
      canvasHandleRef.current?.spawnCombatText(
        `CẤP ${tempered.level}.`,
        `+${tempered.baseStatValue} ${tempered.baseStatUnit}`,
        '#F59E0B',
        '#FFD700',
        true
      );
      appendCombatLog(
        `[TÔI LUYỆN] Đã rèn [${item.name}] lên Cấp ${tempered.level}/20! (${tempered.baseStatLabel}: +${tempered.baseStatValue} ${tempered.baseStatUnit})`,
        'cyan'
      );
    },
    [equippedItems, ironDust, linhThach, activeStance, appendCombatLog]
  );

  const handleAscendEquipment = useCallback(
    (slotKey: EquipmentSlotKey) => {
      const item = equippedItems[slotKey];
      if (!item) return;
      const currentLvl = item.level || 1;
      if (currentLvl < 20) {
        appendCombatLog(
          `Cần tôi luyện [${item.name}] đạt Cấp 20 mới có thể thối hỏa đột phá bậc! (Hiện tại: Cấp ${currentLvl}/20)`,
          'red'
        );
        return;
      }
      const cost = getAscensionCost(item);
      if (!cost) {
        appendCombatLog(`[${item.name}] đã đạt cảnh giới tối cao Thiên Đạo Thần Khí.`, 'gold');
        return;
      }
      if (ironDust < cost.ironDust || tinhHoa < cost.tinhHoa || celestialStars < cost.celestialStars) {
        appendCombatLog(
          `Chưa đủ nguyên liệu Đột Phá Bậc: Cần ${cost.ironDust.toLocaleString()} Mạt Sắt, ${cost.tinhHoa} Hỏa Tủy${
            cost.celestialStars > 0 ? `, ${cost.celestialStars} Thiên Tinh` : ''
          }.`,
          'red'
        );
        return;
      }

      setIronDust((d) => d - cost.ironDust);
      setTinhHoa((th) => th - cost.tinhHoa);
      if (cost.celestialStars > 0) {
        setCelestialStars((cs) => cs - cost.celestialStars);
      }

      const ascended = ascendEquipmentTier(item);
      if (!ascended) return;

      setEquippedItems((prev) => ({
        ...prev,
        [slotKey]: ascended,
      }));

      soundEngine.playGlobalBurstFanfare();
      canvasHandleRef.current?.spawnCombatText(
        'ĐỘT PHÁ THẦN KHÍ.',
        `${ascended.name} [${cost.targetTierName}]`,
        '#EC4899',
        '#F59E0B',
        true
      );
      appendCombatLog(
        `[THỐI HỎA ĐỘT PHÁ] Kỳ tích xuất hiện! [${item.name}] đã đột phá lên [${cost.targetTierName}] - [${ascended.name}]. Khai mở ${
          ascended.unlockedSockets || 0
        } Lỗ Khảm Phù Thạch.`,
        'gold'
      );
    },
    [equippedItems, ironDust, tinhHoa, celestialStars, appendCombatLog]
  );

  const handleSocketGem = useCallback(
    (slotKey: EquipmentSlotKey, socketIndex: number, gemId: string) => {
      const item = equippedItems[slotKey];
      if (!item) return;
      const unlocked = item.unlockedSockets || getUnlockedSockets(item.rarity);
      if (socketIndex < 0 || socketIndex >= unlocked) {
        appendCombatLog('Lỗ khảm này chưa mở khóa. Hãy đột phá phẩm bậc trang bị.', 'red');
        return;
      }

      const gem = runePouch.find((g) => g.id === gemId);
      if (!gem) return;

      const currentSockets = [...(item.sockets || [])];
      while (currentSockets.length < unlocked) currentSockets.push(null);

      const oldGem = currentSockets[socketIndex];
      currentSockets[socketIndex] = gem;

      setEquippedItems((prev) => ({
        ...prev,
        [slotKey]: {
          ...item,
          sockets: currentSockets,
        },
      }));

      setRunePouch((prev) => {
        const remaining = prev.filter((g) => g.id !== gemId);
        return oldGem ? [oldGem, ...remaining] : remaining;
      });

      soundEngine.playStanceSwitch('Q');
      appendCombatLog(`[KHẢM NẠM] Đã khảm [${gem.name}] vào ${item.slotName}! (+${gem.value} ${gem.statLabel})`, 'cyan');
    },
    [equippedItems, runePouch, appendCombatLog]
  );

  const handleUnsocketGem = useCallback(
    (slotKey: EquipmentSlotKey, socketIndex: number) => {
      const item = equippedItems[slotKey];
      if (!item || !item.sockets || !item.sockets[socketIndex]) return;

      const removedGem = item.sockets[socketIndex]!;
      const updatedSockets = [...item.sockets];
      updatedSockets[socketIndex] = null;

      setEquippedItems((prev) => ({
        ...prev,
        [slotKey]: {
          ...item,
          sockets: updatedSockets,
        },
      }));

      setRunePouch((prev) => [removedGem, ...prev]);
      soundEngine.playStanceSwitch('E');
      appendCombatLog(`[THÁO PHÙ THẠCH] Đã gỡ [${removedGem.name}] về Túi Phù Thạch an toàn.`, 'gold');
    },
    [equippedItems, appendCombatLog]
  );

  const handleAscendItem = useCallback(
    (item: EquipmentItem) => {
      if (item.rarity !== 'legendary') return;
      if (ironDust < 1000 || tinhHoa < 10 || celestialStars < 1) {
        appendCombatLog('Không đủ nguyên liệu Thăng Bậc (Cần 1,000 Mạt Sắt, 10 Hỏa Tủy, 1 Thiên Tinh).', 'red');
        return;
      }
      setIronDust((d) => d - 1000);
      setTinhHoa((th) => th - 10);
      setCelestialStars((s) => s - 1);

      const ascended = ascendEquipmentTier(item);
      if (!ascended) return;
      if (equippedItems[item.slotKey]?.id === item.id) {
        setEquippedItems((prev) => ({
          ...prev,
          [item.slotKey]: ascended,
        }));
      } else {
        setInventory((prev) => prev.map((it) => (it.id === item.id ? ascended : it)));
      }
      soundEngine.playGlobalBurstFanfare();
      canvasHandleRef.current?.spawnCombatText(
        'THẦN THÔNG TIER S.',
        ascended.name,
        '#FF1A53',
        '#FFD700',
        true
      );
      appendCombatLog(
        `[THĂNG BẬC THẦN KHÍ] Trang bị [${item.name}] đã đột phá lên Tier S: [${ascended.name}].`,
        'gold'
      );
    },
    [ironDust, tinhHoa, celestialStars, equippedItems, appendCombatLog]
  );

  // Balance Patch v3.3: Class Commitment & Active Class Skill Handlers
  const handleCommitClass = useCallback(
    (classId: PlayerClassId, name: string, skinId?: string) => {
      const targetSlot = creatingSlotId || activeSlotId;
      const finalSkinId = skinId || SECT_DEFAULT_SKIN[classId] || 'skin_default';
      const newProfile = createCharacterInSlot(targetSlot, name, classId, googleUser?.googleId, finalSkinId);
      const updatedSlots = loadCharacterSlots(googleUser?.googleId);
      setCharacterSlots(updatedSlots);
      loadSlotProfile(newProfile);
      setCreatingSlotId(null);
      setGameState('playing');
      safeStorage.setItem('phatroi_player_class', classId);
      safeStorage.setItem('phatroi_user_name', name);
      const cls = getPlayerClass(classId);
      setActiveStance(cls.stanceKey);
      setUserGuildId(cls.guildId);
      setEquippedSkinId(finalSkinId);
      safeStorage.setItem('phatroi_equipped_skin', finalSkinId);
      if (realtimeRoomRef.current) {
        realtimeRoomRef.current.updateIdentity(cls.stanceKey, cls.guildId, name, finalSkinId);
      }
      soundEngine.playGlobalBurstFanfare();
      appendCombatLog(`Gia nhập [${cls.name} · ${cls.sectTitle}]. Gõ Q để bắt đầu.`, 'gold');
    },
    [creatingSlotId, activeSlotId, googleUser, loadSlotProfile, appendCombatLog]
  );

  const handleEquipSkin = useCallback(
    (skinId: string) => {
      setEquippedSkinId(skinId);
      safeStorage.setItem('phatroi_equipped_skin', skinId);
      updateCharacterSkinInSlot(activeSlotId, skinId, googleUser?.googleId);
      const updated = loadCharacterSlots(googleUser?.googleId);
      setCharacterSlots(updated);
      if (realtimeRoomRef.current) {
        realtimeRoomRef.current.updateIdentity(undefined, undefined, undefined, skinId);
      }
      soundEngine.playAnvilStrike('PERFECT', 'Q', false);
      const sName = CHARACTER_SKINS[skinId]?.name || 'Trang Phục Mới';
      appendCombatLog(`[Y PHỤC] Bạn đã khoác lên [${sName}].`, 'cyan');
    },
    [activeSlotId, googleUser, appendCombatLog]
  );

  const handleSelectSlot = useCallback(
    (slotId: 1 | 2 | 3) => {
      const profile = characterSlots[slotId - 1];
      if (profile) {
        loadSlotProfile(profile);
        setGameState('playing');
        serverSyncClient.fetchBossState(currentVaultId).then((state) => {
          if (state && typeof state.currentHp === 'number') {
            setIsServerSynced(true);
            setBossHp(state.currentHp);
            setBossTrailHp(state.currentHp);
          }
        }).catch(() => {});
        appendCombatLog(`[XUẤT TRẬN] Thợ Rèn [${profile.characterName}] đã nhập trận tại Slot #${slotId}.`, 'gold');
      } else {
        setCreatingSlotId(slotId);
      }
    },
    [characterSlots, loadSlotProfile, currentVaultId, appendCombatLog]
  );

  const handleCreateNewInSlot = useCallback((slotId: 1 | 2 | 3) => {
    setCreatingSlotId(slotId);
  }, []);

  const handleDeleteSlot = useCallback(
    (slotId: 1 | 2 | 3) => {
      deleteCharacterSlot(slotId, googleUser?.googleId);
      const updated = loadCharacterSlots(googleUser?.googleId);
      setCharacterSlots(updated);
      appendCombatLog(`[GIẢI THỂ] Đã giải thể đệ tử tại Slot #${slotId}.`, 'red');
    },
    [googleUser, appendCombatLog]
  );

  const completeTutorialWithReward = useCallback(
    (bannerTitle: string, logMessage: string) => {
      safeStorage.setItem('phatroi_tutorial_seen', '1');
      setLinhThach((lt) => lt + 500);
      setIronDust((d) => d + 50);
      setTutorialCompleted(true);
      setTutorialStep(5);
      soundEngine.playGlobalBurstFanfare();
      canvasHandleRef.current?.spawnCombatText(bannerTitle, '+500 TT & +50 MẠT SẮT', '#10B981', '#FFD700', true);
      appendCombatLog(logMessage, 'gold');
      try {
        updateActiveSlotProgress(activeSlotId, {
          tutorialCompleted: true,
          tutorialStep: 5,
          linhThach: linhThach + 500,
          ironDust: ironDust + 50,
          lastActiveTimestamp: Date.now(),
        }, googleUser?.googleId);
      } catch {}
    },
    [activeSlotId, googleUser, linhThach, ironDust, appendCombatLog]
  );

  const handleClaimTutorialReward = useCallback(() => {
    completeTutorialWithReward(
      'LÒ ĐÃ NHÓM',
      '[QUÀ TÂN THỦ] Nhận 500 tinh thạch và 50 mạt sắt.'
    );
  }, [completeTutorialWithReward]);

  const handleSkipTutorial = useCallback(() => {
    completeTutorialWithReward(
      'BỎ QUA & NHẬN QUÀ.',
      '[QUÀ TÂN THỦ] Bạn đã nhận quà nhập môn: +500 Tinh Thạch & +50 Mạt Sắt.'
    );
  }, [completeTutorialWithReward]);

  const handleCastClassSkill = useCallback(
    (slotKey: 'W' | 'E' | 'R') => {
      if (!combatActive || live.current.choices.length) return;
      const cls = getPlayerClass(playerClassId || 'thunder');
      const sk = cls.skills[slotKey];
      const totalForgeLvl = upgrades.reduce((sum, u) => sum + u.level, 0);

      if (totalForgeLvl < sk.unlockLevel && !(slotKey === 'W' && trialW)) {
        appendCombatLog(`[CHƯA MỞ KHÓA] Kỹ năng [${sk.name}] yêu cầu Tổng Cấp Lò Rèn đạt Cấp ${sk.unlockLevel}.`, 'red');
        return;
      }

      // Tutorial Step 3 Progression
      if (trialW && slotKey === 'W' && skillCooldowns.W <= 0) {
        setTutorialSkillUsed(true);
        setTutorialStep(4);
        canvasHandleRef.current?.spawnCombatText('TUYỆT KỸ BÙNG NỔ.', 'MỞ LÒ RÈN NHẬN QUÀ.', '#06B6D4', '#F59E0B', true);
        appendCombatLog('[HƯỚNG DẪN TÂN THỦ] Hoàn thành Bước 3. Hãy bấm nút [LÒ RÈN] (phím ] ) để nhận Gói Quà Nhập Môn.', 'gold');
      }

      if (slotKey === 'W') {
        if (skillCooldowns.W > 0) return;
        setSkillCooldowns((prev) => ({ ...prev, W: sk.cooldownSec }));
        const vent = quench(live.current, basePower);
        commit(vent.run);
        if (vent.damage) {
          setBossHp(hp => Math.max(0, hp - vent.damage));
          setPlayerTotalDamage(n => n + vent.damage);
          applyPersonalFractureDamage(vent.damage);
          pendingServerBatchRef.current.damage += vent.damage;
          appendCombatLog('Xả nhiệt · ' + vent.damage + ' sát thương xuyên giáp', 'gold');
        }

        if (cls.id === 'thunder') {
          soundEngine.playStanceSwitch('Q');
          canvasHandleRef.current?.triggerThunderStorm(4, 1.4);
          canvasHandleRef.current?.spawnCombatText('ĐẠP LÔI', 'XUYÊN GIÁP · ' + vent.damage, '#00F0FF', '#FFFFFF', true);
        } else if (cls.id === 'fire') {
          soundEngine.playStanceSwitch('W');

          setServerFurnaceHeat((sf) => Math.min(10000, sf + 100));
          canvasHandleRef.current?.spawnCombatText('XẢ HƠI TÔI LỬA.', 'ĐIỀU HÒA LÒ & TRUYỀN +100°C VÀO SERVER', '#FF4D00', '#FFD700', true);
          appendCombatLog('[XẢ HƠI TÔI LỬA] Xả tối đa 260°C và bơm +100°C vào lò chung.', 'gold');
        } else if (cls.id === 'gravity') {
          soundEngine.playStanceSwitch('E');
          setArmorRegenFrozenTime(5);
          const dmg = Math.round(basePower * 3.5);
          setBossHp((hp) => Math.max(0, hp - dmg));
          setPlayerTotalDamage((prev) => prev + dmg);
          applyPersonalFractureDamage(dmg);
          canvasHandleRef.current?.spawnCombatText('KHÓA MẠCH.', `KHÓA HỒI GIÁP 5S · -${dmg} DMG`, '#A855F7', '#FFFFFF', true);
          appendCombatLog(`[KHÓA MẠCH] Đập nát Mái Vòm -${dmg} DMG và khóa cứng 100% tốc độ tự hồi giáp trong 5 giây.`, 'gold');
        } else if (cls.id === 'mystic') {
          soundEngine.playStanceSwitch('R');
          setServerAnvilHp((ahp) => Math.min(10000, ahp + 150));
          canvasHandleRef.current?.spawnCombatText('HỒI ĐE CỔ CHUNG.', 'HỒI PHỤC +150 ĐỘ BỀN ĐẠI ĐE SERVER', '#10B981', '#FFFFFF', true);
          appendCombatLog('[HỒI ĐE CỔ CHUNG] Sóng âm bao bọc xưởng rèn, hồi phục +150 Độ Bền Đại Đe Server.', 'cyan');
        }
      } else if (slotKey === 'E') {
        if (overdriveCharge < 8) {
          appendCombatLog('Kỹ năng [E] yêu cầu tối thiểu 8 ô Overdrive.', 'red');
          return;
        }
        if (skillCooldowns.E > 0) return;
        setOverdriveCharge((prev) => Math.max(0, prev - 8));
        setSkillCooldowns((prev) => ({ ...prev, E: sk.cooldownSec }));

        if (cls.id === 'thunder') {
          soundEngine.playGlobalBurstFanfare();
          const dmg = Math.round(basePower * 6 + combo * 25);
          setBossHp((hp) => Math.max(0, hp - dmg));
          setPlayerTotalDamage((prev) => prev + dmg);
          applyPersonalFractureDamage(dmg);
          canvasHandleRef.current?.triggerThunderStorm(8, 2.0);
          canvasHandleRef.current?.spawnCombatText('BÁT LÔI TRỤY.', `8 LUỒNG SÉT -${dmg} DMG`, '#00F0FF', '#FFD700', true);
          appendCombatLog(`[BÁT LÔI TRỤY] Xả 8 luồng sét giáng -${dmg} DMG vào Bầu Trời.`, 'gold');
        } else if (cls.id === 'fire') {
          soundEngine.playGlobalBurstFanfare();
          const detonateDmg = Math.round(burnStacks * 150 + basePower * 3.5);
          setBossHp((hp) => Math.max(0, hp - detonateDmg));
          setPlayerTotalDamage((prev) => prev + detonateDmg);
          applyPersonalFractureDamage(detonateDmg);
          setBurnStacks((prev) => Math.floor(prev * 0.5));
          canvasHandleRef.current?.spawnCombatText('LÒ NỔ TRO TÀN.', `KÍCH NỔ TRO TÀN: -${detonateDmg} DMG`, '#FF4D00', '#FFFFFF', true);
          appendCombatLog(`[LÒ NỔ TRO TÀN] Kích nổ Tro Tàn giáng -${detonateDmg} DMG và làm mềm giáp Bầu Trời -20%.`, 'gold');
        } else if (cls.id === 'gravity') {
          soundEngine.playGlobalBurstFanfare();
          const dmg = Math.round(basePower * 7.5);
          setBossHp((hp) => Math.max(0, hp - dmg));
          setPlayerTotalDamage((prev) => prev + dmg);
          applyPersonalFractureDamage(dmg);
          setResonanceStrikes((res) => Math.min(50, res + 20));
          canvasHandleRef.current?.spawnCombatText('TRẤN ĐỊA CHẤN.', `-20 ĐIỂM PHÁ GIÁP · -${dmg} DMG`, '#A855F7', '#FFFFFF', true);
          appendCombatLog(`[TRẤN ĐỊA CHẤN] Không gian nứt vỡ. Trừ thẳng -20 nhát Phá Giáp và giáng -${dmg} DMG.`, 'gold');
        } else if (cls.id === 'mystic') {
          soundEngine.playGlobalBurstFanfare();
          setOverdriveCharge((prev) => Math.min(OVERDRIVE_TOTAL_CAP, prev + 2));
          setServerAnvilHp((ahp) => Math.min(10000, ahp + 200));
          canvasHandleRef.current?.spawnCombatText('VẠN CHUNG CỘNG HƯỞNG.', '+2 OD & +15% CRIT TOÀN KÊNH', '#10B981', '#FFD700', true);
          appendCombatLog('[VẠN CHUNG CỘNG HƯỞNG] Năng lượng sóng âm vang vọng toàn kênh. Nạp +2 OD và tăng Crit cho toàn server.', 'cyan');
        }
      } else if (slotKey === 'R') {
        if (overdriveCharge < 16) {
          appendCombatLog('Kỹ năng Tối Thượng [R] yêu cầu nạp đầy Overdrive Tầng 3 (16+ điểm).', 'red');
          return;
        }
        if (skillCooldowns.R > 0) return;
        setOverdriveCharge((prev) => Math.max(0, prev - 16));
        setSkillCooldowns((prev) => ({ ...prev, R: sk.cooldownSec }));

        if (cls.id === 'thunder') {
          soundEngine.playGlobalBurstFanfare();
          const ultDmg = Math.round(basePower * 16);
          setBossHp((hp) => Math.max(0, hp - ultDmg));
          setPlayerTotalDamage((prev) => prev + ultDmg);
          applyPersonalFractureDamage(ultDmg);
          canvasHandleRef.current?.triggerThunderStorm(14, 2.8);
          canvasHandleRef.current?.spawnCombatText('CỬU THIÊN LÔI ẤN.', `CỘT LÔI TỐI THƯỢNG -${ultDmg} DMG`, '#00F0FF', '#FFD700', true);
          appendCombatLog(`[CỬU THIÊN LÔI ẤN] Đại chiêu thức thứ 4. Triệu hồi cột lôi xé toạc Mái Vòm -${ultDmg} DMG (khuếch đại x2.2 Raid).`, 'gold');
        } else if (cls.id === 'fire') {
          soundEngine.playGlobalBurstFanfare();
          const ultDmg = Math.round(basePower * 15);
          setBossHp((hp) => Math.max(0, hp - ultDmg));
          setPlayerTotalDamage((prev) => prev + ultDmg);
          applyPersonalFractureDamage(ultDmg);
          setServerFurnaceHeat((prev) => Math.min(10000, prev + 2000));
          setFurnaceOverheatTimeLeft(15);
          canvasHandleRef.current?.spawnCombatText('PHẦN THIÊN ĐỈNH.', `MẶT TRỜI RỰC CHÁY: -${ultDmg} DMG · +2,000°C · QUÁ NHIỆT 15S`, '#FF4D00', '#FFD700', true);
          appendCombatLog(`[PHẦN THIÊN ĐỈNH] Đại chiêu thức thứ 4. Lò Rèn bốc cháy ngút trời: Bơm +2,000°C và duy trì trạng thái Quá Nhiệt trong 15 giây.`, 'gold');
        } else if (cls.id === 'gravity') {
          soundEngine.playGlobalBurstFanfare();
          const mult = isShieldBroken || bossHp <= currentVault.maxHp * 0.3 ? 5.0 : 2.5;
          const ultDmg = Math.round(basePower * 16 * (mult / 2.5));
          setBossHp((hp) => Math.max(0, hp - ultDmg));
          setPlayerTotalDamage((prev) => prev + ultDmg);
          applyPersonalFractureDamage(ultDmg);
          canvasHandleRef.current?.spawnCombatText('ĐOẠN KHUNG CHÙY.', `TRẢM SÁT BẠO KÍCH: -${ultDmg} DMG`, '#A855F7', '#FF1A53', true);
          appendCombatLog(`[ĐOẠN KHUNG CHÙY] Đại chiêu thức thứ 4. Đại chùy phán quyết giáng đòn kết liễu -${ultDmg} DMG.`, 'gold');
        } else if (cls.id === 'mystic') {
          soundEngine.playGlobalBurstFanfare();
          const ultDmg = Math.round(basePower * 12);
          setBossHp((hp) => Math.max(0, hp - ultDmg));
          setPlayerTotalDamage((prev) => prev + ultDmg);
          applyPersonalFractureDamage(ultDmg);
          setShieldBreakTimeLeft((prev) => prev + 8);
          canvasHandleRef.current?.spawnCombatText('ĐỊNH NHỊP TRƯỜNG MINH.', `KÉO DÀI VỠ GIÁP +8S · +50% MF TOÀN RAID`, '#10B981', '#FFD700', true);
          appendCombatLog('[ĐỊNH NHỊP TRƯỜNG MINH] Đại chiêu thức thứ 4. Cố định trạng thái Vỡ Giáp thêm +8 giây và tăng +50% Magic Find cho toàn Raid.', 'gold');
        }
      }
    },
    [combatActive, live, commit, trialW, playerClassId, upgrades, skillCooldowns, overdriveCharge, basePower, combo, burnStacks, isShieldBroken, bossHp, currentVault, tutorialCompleted, tutorialStep, appendCombatLog, applyPersonalFractureDamage]
  );
  handleCastClassSkillRef.current = handleCastClassSkill;


  // Claim Personal Contribution Tier Handler
  const handleClaimMilestone = useCallback(
    (tierId: string) => {
      const tier = CONTRIBUTION_TIERS.find((t) => t.id === tierId);
      if (!tier || claimedMilestones.includes(tierId) || playerTotalDamage < tier.damageRequired) {
        return;
      }

      setClaimedMilestones((prev) => [...prev, tierId]);
      setLinhThach((lt) => lt + tier.rewardLinhThach);
      setTinhHoa((th) => th + tier.rewardTinhHoa);
      soundEngine.playGlobalBurstFanfare();

      appendCombatLog(
        `[CỐNG HIẾN] Mở khóa Cột Mốc [${tier.title}]. Nhận +${tier.rewardLinhThach} TT, +${tier.rewardTinhHoa} Hỏa Tủy.`,
        'gold'
      );
    },
    [claimedMilestones, playerTotalDamage, appendCombatLog]
  );

  const handleSendChat = useCallback((content: string) => {
    setChatMessages((prev) => [
      ...prev,
      {
        id: Date.now(),
        sender: 'Bạn · Đại Sư Rèn Đúc',
        realm: 'Cửu Trọng Thiên',
        content,
        isPlayer: true,
      },
    ]);
    realtimeRoomRef.current?.broadcastChat(content);
  }, []);

  useEffect(() => {
    handleHeroStrikeRef.current = handleHeroStrike;
  }, [handleHeroStrike]);

  useEffect(() => {
    const onPopState = () => {
      const next = parseUrlRoute();
      setAppMode(next.mode);
      setLiveRouteConfig({ room: next.room, bridge: next.bridge, demo: next.demo });
      if (next.mode === 'play') {
        setGameState((prev) => (prev === 'title' ? 'playing' : prev));
      } else if (next.mode === 'hub') {
        setIsFlexCardOpen(false);
        setGameState('title');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleEnterDrop1FromHub = useCallback(() => {
    setIsLoading(false);
    setAppMode('play');
    updateUrlMode('play');
    setGameState((prev) => (prev === 'playing' ? 'playing' : 'playing'));
  }, []);

  const handleOpenLiveMode = useCallback(() => {
    setIsFlexCardOpen(false);
    setLeftPanelOpen(false);
    setRightPanelOpen(false);
    setIsLoading(false);
    const nextDemo = !liveRouteConfig.room && liveRouteConfig.bridge === 'ws://localhost:8788' ? true : liveRouteConfig.demo;
    setLiveRouteConfig((prev) => ({ ...prev, demo: nextDemo }));
    setAppMode('live');
    updateUrlMode('live', {
      room: liveRouteConfig.room || undefined,
      bridge: liveRouteConfig.room ? liveRouteConfig.bridge : undefined,
      demo: nextDemo,
    });
  }, [liveRouteConfig]);

  const handleReturnToHub = useCallback(() => {
    setIsFlexCardOpen(false);
    setLeftPanelOpen(false);
    setRightPanelOpen(false);
    setIsLoading(false);
    setAppMode('hub');
    setGameState('title');
    updateUrlMode('hub');
  }, []);

  useEffect(() => {
    if (gameState === 'playing' && appMode === 'play') {
      window.focus();
      if (document.body) document.body.focus();
    }
  }, [gameState, appMode]);

  // Keyboard Shortcuts: Space, Q/W/E/R, P/Esc, M, [ and ]
  const heldKeysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const isInput =
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        (e.target instanceof HTMLElement && e.target.isContentEditable);
      if (isInput) return;

      // Never hijack keyboard on LandingHub, Live 9:16 mode, or while FlexCardModal is open
      if (
        appModeRef.current !== 'play' ||
        gameStateRef.current === 'title' ||
        dailyOpen || isFlexCardOpenRef.current || picking || isGuideModalOpen || !!offlineSummary?.eligible
      ) {
        return;
      }

      const isSpace =
        e.code === 'Space' ||
        e.key === ' ' ||
        e.key === 'Spacebar' ||
        e.keyCode === 32 ||
        e.which === 32;

      const isQ = e.code === 'KeyQ' || e.key === 'q' || e.key === 'Q';

      // Chống nuốt phím Space: Ngăn chặn cuộn trang & giải phóng focus khỏi nút bấm
      if (isSpace) {
        e.preventDefault();
        if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
          if (document.activeElement.tagName === 'BUTTON' || document.activeElement.tagName === 'A') {
            document.activeElement.blur();
          }
        }
      }

      // CHỐNG GIỮ IM PHÍM SPACE HOẶC CÁC PHÍM HÀNH ĐỘNG ĐỂ GÕ LIÊN TỤC (Anti-Key Hold Spam)
      // Bắt buộc người chơi phải nhấc tay ra và gõ từng nhát theo đúng nhịp điệu (1 cú nhấn = 1 cú nện)
      const keyId = e.code || e.key || String(e.keyCode);
      if (e.repeat || heldKeysRef.current.has(keyId)) {
        if (isSpace || isQ) { e.preventDefault(); e.stopPropagation(); }
        return;
      }
      heldKeysRef.current.add(keyId);

      const currentSt = gameStateRef.current;

      if (currentSt === 'character_select') {
        if (e.code === 'Escape' || e.key === 'Escape') {
          e.preventDefault();
          setGameState('playing');
          return;
        }
        if (isSpace || e.code === 'Enter' || e.key === 'Enter') {
          if (creatingSlotId !== null) return;
          e.preventDefault();
          e.stopPropagation();
          const targetSlot = activeSlotId || 1;
          const profile = characterSlots[targetSlot - 1];
          if (profile) {
            handleSelectSlot(targetSlot);
          } else {
            handleCreateNewInSlot(targetSlot);
          }
        }
        return;
      }

      if (e.code === 'KeyP' || e.code === 'Escape' || e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        e.preventDefault();
        // Priority: If side panels are open, close them first on Escape
        if ((e.code === 'Escape' || e.key === 'Escape') && (leftPanelOpen || rightPanelOpen)) {
          setLeftPanelOpen(false);
          setRightPanelOpen(false);
          return;
        }
        setGameState((prev) =>
          prev === 'playing' ? 'paused' : prev === 'paused' ? 'playing' : prev
        );
        return;
      }

      if (e.code === 'KeyM' || e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        setMuted((prev) => {
          const next = !prev;
          soundEngine.setMuted(next);
          return next;
        });
        return;
      }

      // Hotkeys for toggling UX/UI Side Panels
      if (e.code === 'BracketLeft') {
        e.preventDefault();
        setLeftPanelOpen((prev) => !prev);
        return;
      }
      if (e.code === 'BracketRight') {
        e.preventDefault();
        setRightPanelOpen((prev) => !prev);
        return;
      }

      if (e.code === 'KeyH' || e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        toggleHudVisibility();
        return;
      }

      if (currentSt !== 'playing') return;

      if (isSpace || isQ) {
        e.preventDefault();
        e.stopPropagation();
        handleHeroStrikeRef.current(false);
      } else if (e.code === 'KeyW' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        handleCastClassSkill('W');
      } else if (e.code === 'KeyE' || e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        handleCastClassSkill('E');
      } else if (e.code === 'KeyR' || e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleCastClassSkill('R');
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const keyId = e.code || e.key || String(e.keyCode);
      heldKeysRef.current.delete(keyId);
    };

    const onBlur = () => {
      heldKeysRef.current.clear();
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', onBlur);
    };
  }, [
    activeSlotId,
    characterSlots,
    creatingSlotId,
    handleSelectSlot,
    handleCreateNewInSlot,
    handleCastClassSkill,
    toggleHudVisibility, dailyOpen, picking, isGuideModalOpen, offlineSummary, leftPanelOpen, rightPanelOpen,
  ]);

  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [rankingPending, setRankingPending] = useState(false);
  const rankIndex = leaderboard.findIndex(entry => entry.isPlayer);
  const playerServerRank = rankIndex < 0 ? undefined : rankIndex + 1;
  const rankingsVisible = isFlexCardOpen || rightPanelOpen;
  const lastRankingUpdate = useRef(0);
  useEffect(() => {
    if (!rankingsVisible || Date.now() - lastRankingUpdate.current < 15000) return;
    let current = true;
    setRankingPending(true);
    void serverSyncClient.fetchLeaderboard(100).then(rows => {
      if (!current) return;
      setRankingPending(false);
      if (rows.length) lastRankingUpdate.current = Date.now();
      setLeaderboard(rows.map(row => ({
        id: row.player_id,
        name: row.player_name,
        sect: BLACKSMITH_GUILDS.find(guild => guild.id === row.guild_id)?.name || '',
        damage: row.total_damage,
        isPlayer: row.player_id === playerId,
      })));
    });
    return () => { current = false; };
  }, [rankingsVisible, playerId]);
  const activeGuildName = getGuild(userGuildId).name;
  const bossHpRatio = currentVault.maxHp > 0 ? Math.max(0, Math.min(1, bossHp / currentVault.maxHp)) : 1;

  const daily = dailyOpen && (
    <Suspense fallback={null}>
      <DailyTrial name={playerName} latency={latency} close={() => setDailyOpen(false)}
        onLatency={value => {
          safeStorage.setItem('phatroi_latency', String(value));
          setLatency(value);
        }} />
    </Suspense>
  );

  // MODE 1: TikTok LIVE 9:16 OBS Overlay (full-screen, skips gameplay panels & duplicate 3D stage)
  if (appMode === 'live') {
    return (
      <div
        key="mode-live"
        className="relative min-h-screen h-screen w-screen overflow-hidden bg-[#060914]"
      >
        <Suspense
          fallback={
            <div className="fixed inset-0 bg-[#060914] text-[#ece8df] flex items-center justify-center font-tech text-xs tracking-[0.2em] uppercase">
              ĐANG KHỞI TẠO CHẾ ĐỘ TIKTOK LIVE 9:16...
            </div>
          }
        >
          <LiveOverlayStage916
            initialRoom={liveRouteConfig.room}
            initialBridgeUrl={liveRouteConfig.bridge}
            demoMode={liveRouteConfig.demo}
            onExit={handleReturnToHub}
          />
        </Suspense>
      </div>
    );
  }

  // MODE 2: Interactive Drops Hub (Default landing route `/`)
  if (appMode === 'hub' || gameState === 'title') {
    return (
      <div
        key="mode-hub"
        className="relative min-h-screen w-screen bg-[#060914]"
      >
        <Suspense
          fallback={
            <div className="fixed inset-0 bg-[#060914] text-[#d4a24c] flex items-center justify-center font-tech text-xs tracking-[0.22em] uppercase">
              PHÁ TRỜI · PHATROI.COM
            </div>
          }
        >
          <LandingHub
            onDaily={() => setDailyOpen(true)}
            onStartDrop1={handleEnterDrop1FromHub}
            onOpenLiveMode={handleOpenLiveMode}
            googleProfile={googleUser}
            onGoogleLogin={handleGoogleLogin}
          />
        </Suspense>
        {daily}
      </div>
    );
  }

  // MODE 3: Drop #01 Gameplay (`/?mode=play`)
  return (
    <div
      key="mode-play"
      className="relative min-h-screen h-screen w-screen overflow-hidden bg-[#04060C] text-slate-100 select-none font-sans"
      data-stance={activeStance}
      data-overdrive={overdriveActive ? 'true' : 'false'}
      data-state={gameState}
    >
      {daily}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[1] hidden lg:block bg-[length:100%_100%] bg-no-repeat opacity-50"
        style={{backgroundImage:'url(./assets/art/foreground_pillars.webp)'}} />
      {picking && <RunRelicModal choices={run.choices} pick={pick} />}
      {combatActive && run.started && run.counter <= WARNING_MS && (
        <div className="pointer-events-none fixed left-1/2 top-[54%] z-20 -translate-x-1/2 -translate-y-1/2 text-center">
          <div className="mx-auto size-20 rounded-full border-2 border-[#f0c472]">
            <div className="size-full rounded-full border-2 border-[#e86d3c] motion-reduce:hidden"
              style={{ transform: 'scale(' + (1 + Math.max(0, run.counter) / 560) + ')' }} />
          </div>
          <div className="mt-2 rounded bg-[#060914] px-4 py-2 text-sm font-bold text-[#f0c472]">
            {run.counter <= parryWindow(playerClassId === 'gravity') ? 'GÕ NGAY · Q' : 'THIÊN PHẠT · ' + (run.counter / 1000).toFixed(1) + ' s'}
          </div>
        </div>
      )}
      {/* 0. Forge Atmospheric Loading Screen */}
      {isLoading && <LoadingScreen onLoaded={() => setIsLoading(false)} />}

      {/* 1. MAIN PLAYABLE SCENE: Lazy 2.5D Three.js Stage with 2D Panoramic Canvas Fallback */}
      <div className={`fixed inset-0 w-full z-0 pointer-events-auto ${hudVisible && effectiveRenderMode === '25d' ? 'max-md:bottom-[120px]' : ''}`}>
        {effectiveRenderMode === '25d' ? (
          <Suspense
            fallback={
              <CommunityPanoramicForgeCanvas
                ref={canvasHandleRef}
                bossHp={bossHp}
                bossMaxHp={currentVault.maxHp}
                activeStance={activeStance}
                gameState={gameState}
                playerName={playerName}
                onHeroStrikeAction={(isGolden) => handleHeroStrike(isGolden)}
                equippedSkinId={equippedSkinId}
                weaponTier={heroWeaponTier}
                autoForgeGolemActive={autoForgeSnapshot.autoHammerActive}
              />
            }
          >
            <CelestialForgeStage25D
              ref={canvasHandleRef}
              bossHp={bossHp}
              bossMaxHp={currentVault.maxHp}
              activeStance={activeStance}
              gameState={gameState}
              playerName={playerName}
              onHeroStrikeAction={(isGolden) => handleHeroStrike(isGolden)}
              equippedSkinId={equippedSkinId}
              weaponTier={heroWeaponTier}
              autoForgeGolemActive={autoForgeSnapshot.autoHammerActive}
              vaultId={currentVaultId}
              qualityTier={hardwareGraphicsProfile.qualityTier}
              onWebGLUnavailable={handleWebGLUnavailable}
            />
          </Suspense>
        ) : (
          <CommunityPanoramicForgeCanvas
            ref={canvasHandleRef}
            bossHp={bossHp}
            bossMaxHp={currentVault.maxHp}
            activeStance={activeStance}
            gameState={gameState}
            playerName={playerName}
            onHeroStrikeAction={(isGolden) => handleHeroStrike(isGolden)}
            equippedSkinId={equippedSkinId}
            weaponTier={heroWeaponTier}
            autoForgeGolemActive={autoForgeSnapshot.autoHammerActive}
          />
        )}
      </div>

      {/* Top Floating Diegetic Sky Health Header (Zero Sky Obstruction) */}
      <div className="pointer-events-none fixed top-1 sm:top-2.5 inset-x-0 z-20 pt-safe flex flex-col items-center gap-3">
        <TopBossHeader
          bossName={`${currentVault.name} · ${currentVault.bossName}`}
          bossHp={bossHp}
          bossMaxHp={currentVault.maxHp}
          bossTrailHp={bossTrailHp}
          bossShieldPct={isShieldBroken ? 0 : bossShieldPct}
          globalCountdownSec={globalCountdownSec}
          globalSynergyPct={globalSynergyPct}
          globalBurstActive={globalBurstActive}
          activeForgersCount={activeForgersCount}
          realOnlinePeersCount={onlinePeers.length}
          isOffline={isOffline}
          isCloudflareServerOnline={isServerSynced}
          googleProfile={googleUser}
          onGoogleLogin={handleGoogleLogin}
          onGoogleLogout={handleGoogleLogout}
          anvilHeat={Math.round(run.heat)}
          resonanceStrikes={resonanceStrikes}
          isShieldBroken={isShieldBroken}
          shieldBreakTimeLeft={shieldBreakTimeLeft}
          currentSealLayer={currentSeal}
          serverFurnaceHeat={serverFurnaceHeat}
          furnaceOverheatTimeLeft={furnaceOverheatTimeLeft}
          vaultMeltingThreshold={currentVault.meltingThreshold}
          serverChillRate={currentVault.serverChillPerSec}
          serverAnvilHp={serverAnvilHp}
          serverAnvilMaxHp={10000}
          activeArmorBreakPoints={Math.round(activeArmorBreakPoints)}
          armorBreakMaxPoints={currentVault.armorBreakMaxPoints}
          armorRegenRate={currentVault.armorRegenPerSec}
          isArmorRegenFrozen={armorRegenFrozenTime > 0}
          raidContributionScore={raidContributionScore}
          phaseCheckActive={phaseCheckActive}
          phaseCheckTimeLeft={Math.ceil(phaseCheckTimeLeft)}
          muted={muted}
          onToggleMute={() => {
            setMuted((prev) => {
              const next = !prev;
              soundEngine.setMuted(next);
              return next;
            });
          }}
          onOpenGuide={() => setIsGuideModalOpen(true)}
          onPause={() =>
            setGameState((prev) => (prev === 'playing' ? 'paused' : 'playing'))
          }
          onTriggerGlobalBurst={handleTriggerGlobalBurst}
          leftPanelOpen={leftPanelOpen}
          onToggleLeftPanel={() => setLeftPanelOpen((prev) => !prev)}
          rightPanelOpen={rightPanelOpen}
          onToggleRightPanel={() => setRightPanelOpen((prev) => !prev)}
          playerClass={getPlayerClass(playerClassId || 'thunder')}
          onSwitchCharacter={() => setGameState('character_select')}
          personalFractureProgress={personalFractureProgress}
          personalFractureMaxHp={personalFractureMaxHp}
          personalFractureCount={personalFractureCount}
          autoForgeDps={autoForgeSnapshot.dps}
          autoHammerUnlocked={autoForgeSnapshot.autoHammerUnlocked}
          autoHammerActive={autoForgeSnapshot.autoHammerActive}
          onToggleAutoHammer={() => handleToggleAutoForge('autoHammer')}
        />

        {/* Beginner Tutorial Guide HUD (Floating Daoist Jade Scroll) */}
        {gameState === 'playing' && !tutorialCompleted && (
          <Suspense fallback={null}>
            <BeginnerTutorialGuide
              currentStep={tutorialStep}
              strikesCount={tutorialStrikes}
              heatStrikesCount={tutorialHeatStrikes}
              hasUsedSkill={tutorialSkillUsed}
              rightPanelOpen={rightPanelOpen}
              playerClassName={getPlayerClass(playerClassId || 'thunder').name}
              onClaimReward={handleClaimTutorialReward}
              onSkipTutorial={handleSkipTutorial}
              onOpenForgePanel={() => setRightPanelOpen(true)}
            />
          </Suspense>
        )}
        {hudVisible && tutorialCompleted && gameState === 'playing' && (
          <div className="w-[min(92vw,560px)]">
            <SkyOracleBanner
              vaultId={currentVaultId}
              bossHpRatio={bossHpRatio}
              isShieldBroken={isShieldBroken}
              compact
            />
          </div>
        )}
      </div>

      {/* Anti-AI Editorial Quick Action Strip: Xuất Thẻ Sử Ký + Hub + Live 9:16 */}
      {hudVisible && gameState === 'playing' && (
        <div className="fixed bottom-[164px] right-3 md:bottom-16 sm:right-5 z-20 flex items-center gap-1.5 pointer-events-auto">
          <button type="button" onClick={() => setDailyOpen(true)} title="Thiên Phạt mỗi ngày · Độ trễ và bóng nhịp"
            className="rounded border border-[#d4a24c]/50 bg-[#181513] text-[#f0c472] text-xs font-bold px-2 py-1.5 cursor-pointer">
            Thiên Phạt<span className="hidden lg:inline"> mỗi ngày</span>
          </button>
          <button
            type="button"
            onClick={() => setIsFlexCardOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] bg-[#060914] hover:bg-[#121828] border border-[#d4a24c]/60 hover:border-[#d4a24c] text-[11px] font-tech font-bold tracking-[0.12em] uppercase text-[#ece8df] hover:text-[#d4a24c] transition-colors duration-150 cursor-pointer"
            title="Xuất ảnh Thẻ Sử Ký Thợ Rèn (9:16 Story & 1:1 Square)"
          >
            <Share2 className="w-3.5 h-3.5 text-[#d4a24c]" />
            <span className="hidden lg:inline">XUẤT THẺ SỬ KÝ</span><span className="lg:hidden">SỬ KÝ</span>
          </button>

          <button
            type="button"
            onClick={handleOpenLiveMode}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-[4px] bg-[#060914] hover:bg-[#121828] border border-[#2a3245] hover:border-[#d4a24c]/55 text-[11px] font-tech font-semibold tracking-[0.1em] uppercase text-[#b5b0a4] hover:text-[#ece8df] transition-colors duration-150 cursor-pointer"
            title="Mở chế độ TikTok LIVE 9:16"
          >
            <Radio className="w-3.5 h-3.5 text-[#c85a2b]" />
            <span className="hidden sm:inline">LIVE 9:16</span>
          </button>

          <button
            type="button"
            onClick={handleReturnToHub}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-[4px] bg-[#060914] hover:bg-[#121828] border border-[#2a3245] hover:border-[#d4a24c]/55 text-[11px] font-tech font-semibold tracking-[0.1em] uppercase text-[#b5b0a4] hover:text-[#ece8df] transition-colors duration-150 cursor-pointer"
            title="Quay về Trang Chủ Drops Hub"
          >
            <LayoutGrid className="w-3.5 h-3.5 text-[#d4a24c]" />
            <span className="hidden sm:inline">HUB</span>
          </button>
        </div>
      )}

      {/* 3. CORNER HUD DOCKS (Positioned at corners to leave the Center Hero & Anvil 100% Unobstructed) */}
      {/* 3A. Bottom-Left Dock: 4 Class Skills Q W E R + 3-Tier Overcharge Gauge */}
      <ClassSkillBar
        playerClass={getPlayerClass(playerClassId || 'thunder')}
        overdriveCharge={overdriveCharge}
        overdriveActive={overdriveActive}
        overdriveTimeLeft={overdriveTimeLeft}
        totalForgeLevel={trialW ? Math.max(3, totalForgeLevel) : totalForgeLevel}
        timingBonusMs={timingBonusMs}
        needle={needle}
        run={run}
        fever={fever}
        cooldowns={skillCooldowns}
        onCastSkill={handleCastClassSkill}
        onHeroStrike={() => handleHeroStrike(false)}
        hudVisible={hudVisible}
      />

      {/* 3B. Bottom-Right Controls: Primary Strike Trigger + Toggle HUD Button */}
      <div className="hidden lg:flex fixed bottom-3 right-3 sm:right-5 z-20 items-center gap-2 pointer-events-auto">
        {hudVisible && (
          <>
            <button
              type="button"
              onClick={() => setGameState('character_select')}
              className="px-3 py-2 sm:px-4 sm:py-2.5 rounded-md bg-[#0c101a]/90 hover:bg-slate-800 border border-[#d4a24c]/40 text-xs sm:text-sm font-tech font-bold text-[#e8bd76] tracking-wider shadow-lg hover:border-amber-400 transition-all cursor-pointer active:scale-95 whitespace-nowrap flex items-center gap-1.5"
              title="Đổi Nhân Vật (3 Slots) & Vào Bệ Đá Bát Quái"
            >
              <span>ĐỔI HỒ SƠ</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                (e.currentTarget as HTMLElement)?.blur();
                handleHeroStrike(false);
              }}
              className="px-4 py-2 sm:px-5 sm:py-2.5 rounded-md bg-[#d9b777] hover:bg-[#efd19a] border border-[#e0c182] text-xs sm:text-sm font-tech font-bold text-[#0b101c] tracking-wider shadow-lg hover:border-amber-400 transition-all cursor-pointer active:scale-95 whitespace-nowrap"
            >
              NỆN BÚA [SPACE]
            </button>
          </>
        )}

        {/* Toggle HUD Button [Phím H] */}
        <button
          type="button"
          onClick={toggleHudVisibility}
          className={`flex items-center gap-1.5 px-3 py-2 sm:py-2.5 rounded-md  border text-xs font-tech font-bold tracking-wider cursor-pointer transition-all shadow-lg ${
            !hudVisible
              ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-amber-500/25'
              : 'bg-[#060914]/85 hover:bg-[#0c101a] border-slate-800 text-slate-300 hover:text-[#e8bd76]'
          }`}
          title={hudVisible ? 'Ẩn thanh điều khiển [Phím H]' : 'Hiện thanh điều khiển [Phím H]'}
        >
          {hudVisible ? (
            <>
              <EyeOff className="w-4 h-4 text-slate-400" />
              <span className="hidden md:inline">Ẩn HUD [H]</span>
            </>
          ) : (
            <>
              <Eye className="w-4 h-4 text-slate-950" />
              <span>Hiện HUD [H]</span>
            </>
          )}
        </button>
      </div>

      {/* 4. SLIDE-OUT DRAWER 1 (LEFT): THẾ TRẬN, CỐNG HIẾN & CHAT */}
      <div
        className={`fixed inset-y-0 left-0 z-40 w-full sm:w-[380px] md:w-[420px] bg-[#060914]/95 border-r border-[#d4a24c]/30  shadow-2xl transform transition-transform duration-300 ease-in-out flex flex-col ${
          leftPanelOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-[#0c101a]/80">
          <div className="flex items-center gap-2 text-[#e8bd76] font-tech font-bold text-sm">
            <Shield className="w-4 h-4 text-[#e8bd76]" />
            <span>THẾ TRẬN & CỐNG HIẾN VẠN DÂN</span>
          </div>
          <button
            type="button"
            onClick={() => setLeftPanelOpen(false)}
            className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">
          <LeftTacticalPanel
            activeStance={activeStance}
            playerTotalDamage={playerTotalDamage}
            perfectCount={perfectCount}
            maxCombo={maxCombo}
            serverDps={2000}
            claimedMilestones={claimedMilestones}
            onClaimMilestone={handleClaimMilestone}
            combatLogs={combatLogs}
            chatMessages={chatMessages}
            onSendChat={handleSendChat}
            currentVaultId={currentVaultId}
            onSelectVault={handleSelectVault}
            userGuildId={userGuildId}
            onSelectGuild={handleSelectGuild}
            guildHearths={guildHearths}
            onDonateHearth={handleDonateHearth}
            linhThach={linhThach}
          />
        </div>
      </div>

      {/* Forge Rules & Mechanics Help Guide Modal */}
      {isGuideModalOpen && (
        <Suspense fallback={null}>
          <ForgeGuideHelpModal
            isOpen={isGuideModalOpen}
            onClose={() => setIsGuideModalOpen(false)}
            playerClassName={getPlayerClass(playerClassId || 'thunder').name}
          />
        </Suspense>
      )}

      {/* 5. SLIDE-OUT DRAWER 2 (RIGHT): NÂNG CẤP, THẦN HỒN & BẢNG VÀNG - CELESTIAL STELE BOARD */}
      <div
        className={`fixed inset-y-0 right-0 z-40 w-full sm:w-[420px] md:w-[460px] border-l-2 border-[#d4a24c]/70 shadow-[-16px_0_50px_rgba(245,158,11,0.3)] transform transition-transform duration-300 ease-in-out flex flex-col pt-safe pb-safe select-none ${
          rightPanelOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
        style={{
          backgroundImage: "linear-gradient(to bottom, rgba(8, 11, 20, 0.94), rgba(5, 7, 14, 0.97)), url('./assets/art/ui/arsenal/board_forge_texture.webp')",
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        {/* 4 Corner Antique Dragon Filigree Brackets */}
        <div className="absolute top-0 left-0 w-11 h-11 pointer-events-none z-30 opacity-90 drop-shadow">
          <img
            src="./assets/art/ui/arsenal/board_corner_bracket.webp"
            alt=""
            className="w-full h-full object-contain"
          />
        </div>
        <div className="absolute top-0 right-0 w-11 h-11 pointer-events-none z-30 opacity-90 drop-shadow">
          <img
            src="./assets/art/ui/arsenal/board_corner_bracket.webp"
            alt=""
            className="w-full h-full object-contain -scale-x-100"
          />
        </div>
        <div className="absolute bottom-0 left-0 w-11 h-11 pointer-events-none z-30 opacity-90 drop-shadow">
          <img
            src="./assets/art/ui/arsenal/board_corner_bracket.webp"
            alt=""
            className="w-full h-full object-contain -scale-y-100"
          />
        </div>
        <div className="absolute bottom-0 right-0 w-11 h-11 pointer-events-none z-30 opacity-90 drop-shadow">
          <img
            src="./assets/art/ui/arsenal/board_corner_bracket.webp"
            alt=""
            className="w-full h-full object-contain -scale-x-100 -scale-y-100"
          />
        </div>

        {/* Sculpted Celestial Plaque Header Banner */}
        <div className="relative pt-3 pb-2.5 px-3 border-b-2 border-[#d4a24c]/50 bg-gradient-to-b from-[#141C33]/90 via-[#0B1020]/95 to-[#070A14] shadow-xl flex items-center justify-between shrink-0 overflow-hidden">
          {/* Ornate Plaque Arch Frame Banner across Header */}
          <div className="absolute inset-0 flex items-center justify-center opacity-40 pointer-events-none">
            <img
              src="./assets/art/ui/arsenal/board_header_plaque.webp"
              alt=""
              className="w-full h-full object-cover scale-110"
            />
          </div>

          <div className="flex items-center gap-2.5 relative z-10 pl-2">
            <div className="w-10 h-10 rounded border border-[#cbaf78]/60 overflow-hidden flex items-center justify-center relative group brightness-125">
              <img
                src="./assets/art/items/item_hammer_celestial.webp"
                alt="Thần Chùy"
                className="w-full h-full object-contain drop-shadow group-hover:scale-110 transition-transform"
              />
            </div>
            <div>
              <div className="text-[#e8bd76] font-tech font-extrabold text-sm sm:text-base tracking-wider flex items-center gap-1.5">
                <span>LÒ RÈN, VŨ KHÍ & KỸ PHÁP</span>
              </div>
              <div className="text-[9.5px] text-[#e8bd76] font-tech tracking-widest uppercase flex items-center gap-1">
                <span>{getPlayerClass(playerClassId || 'thunder').name} · Tổng cấp lò {totalForgeLevel}</span>
              </div>
            </div>
          </div>

          {/* Antique Daoist Jade Bagua Seal Close Button */}
          <button
            type="button"
            onClick={() => setRightPanelOpen(false)}
            title="Đóng Bảng Thần Khí [ESC]"
            className="w-9 h-9 rounded-full border-2 border-amber-400/70 hover:border-amber-300 bg-black/90 hover:bg-amber-950 p-1 flex items-center justify-center  transition-all hover:scale-110 active:scale-90 cursor-pointer relative z-10 mr-1 group"
          >
            <img
              src="./assets/art/ui/arsenal/board_close_seal.webp"
              alt="Đóng"
              className="w-full h-full object-contain drop-shadow group-hover:rotate-90 transition-transform duration-300"
            />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-2.5 py-2.5 space-y-2">
          <Suspense fallback={null}>
            <RightProgressionPanel
              equippedItems={equippedItems}
              inventory={inventory}
              upgrades={upgrades}
              spiritNodes={spiritNodes}
              stanceSkills={stanceSkills}
              forgerRank={forgerRank}
              playerTotalDamage={playerTotalDamage}
              burnStacks={burnStacks}
              linhThach={linhThach}
              tinhHoa={tinhHoa}
              ironDust={ironDust}
              celestialStars={celestialStars}
              anvilPityCount={anvilPityCount}
              raidPityCount={raidPityCount}
              autoSalvageTiers={autoSalvageTiers}
              tier2Unlocked={tier2Unlocked}
              leaderboard={leaderboard}
              mobileDrawerOpen={rightPanelOpen}
              onCloseMobileDrawer={() => setRightPanelOpen(false)}
              onBuyUpgrade={handleBuyUpgrade}
              onUnlockSpiritNode={handleUnlockSpiritNode}
              onUnlockStanceSkill={handleUnlockStanceSkill}
              onEquipItem={handleEquipItem}
              onUnequipItem={handleUnequipItem}
              onSalvageItem={handleSalvageItem}
              onQuickSalvage={handleQuickSalvage}
              onQuenchItem={handleQuenchItem}
              onAscendItem={handleAscendItem}
              onToggleAutoSalvage={handleToggleAutoSalvage}
              playerClass={getPlayerClass(playerClassId || 'thunder')}
              runePouch={runePouch}
              onTemperEquipment={handleTemperEquipment}
              onAscendEquipment={handleAscendEquipment}
              onSocketGem={handleSocketGem}
              onUnsocketGem={handleUnsocketGem}
              autoForgeSettings={autoForgeSettings}
              autoForgeSnapshot={autoForgeSnapshot}
              onToggleAutoForge={handleToggleAutoForge}
            />
          </Suspense>
        </div>
      </div>

      {/* Modern Bottom-Right Loot Notification Stream */}
      <LootNotificationFeed
        notifications={lootToasts}
        onDismiss={dismissLootToast}
        onOpenInventory={() => setRightPanelOpen(true)}
      />

      {/* Backdrop Dimmer when either side drawer is open */}
      {(leftPanelOpen || rightPanelOpen) && (
        <div
          className="fixed inset-0 z-35 bg-black/50 backdrop-blur-[2px] transition-opacity cursor-pointer"
          onClick={() => {
            setLeftPanelOpen(false);
            setRightPanelOpen(false);
          }}
        />
      )}

      {/* Character Selection Hub (3 Slots Multi-Profile) */}
      {gameState === 'character_select' && (
        <Suspense fallback={null}>
          <CharacterSelectionModal
            slots={characterSlots}
            activeSlotId={activeSlotId}
            onSelectSlot={handleSelectSlot}
            onCreateNewInSlot={handleCreateNewInSlot}
            onDeleteSlot={handleDeleteSlot}
            onBackToTitle={handleReturnToHub}
          />
        </Suspense>
      )}

      {/* Character Creation Modal when creating in a slot */}
      {creatingSlotId !== null && (
        <Suspense fallback={null}>
          <CharacterCreationModal
            slotId={creatingSlotId}
            currentClassId={null}
            currentName=""
            isInitialCreation={true}
            onConfirm={handleCommitClass}
            onCancel={() => setCreatingSlotId(null)}
          />
        </Suspense>
      )}

      {/* Fallback Single-Class Commitment Modal (if playing without class) */}
      {(!playerClassId && gameState === 'playing' && creatingSlotId === null) && (
        <Suspense fallback={null}>
          <CharacterCreationModal
            slotId={activeSlotId}
            currentClassId={playerClassId}
            currentName={playerName}
            isInitialCreation={true}
            onConfirm={handleCommitClass}
          />
        </Suspense>
      )}

      {/* Offline Tọa Thiền Luyện Khí Claim Modal */}
      {offlineSummary?.eligible && (
        <Suspense fallback={null}>
          <OfflineMeditationModal
            summary={offlineSummary}
            onClaim={handleClaimOfflineRewards}
          />
        </Suspense>
      )}

      {/* Pause & Victory Status Modal */}
      {(gameState === 'paused' || gameState === 'gameover') && (
        <Suspense fallback={null}>
          <StatusModal
            mode={gameState}
            playerTotalDamage={playerTotalDamage}
            maxCombo={maxCombo}
            perfectCount={perfectCount}
            onResume={() => setGameState('playing')}
            onReturnTitle={handleReturnToHub}
            onRestart={handleStatusModalRestart}
            onSwitchCharacter={() => {
              setGameState('character_select');
            }}
            muted={muted}
            onToggleMute={() => {
              setMuted((prev) => {
                const next = !prev;
                soundEngine.setMuted(next);
                return next;
              });
            }}
            playerClass={getPlayerClass(playerClassId || 'thunder')}
            activeCharacterName={playerName}
            equippedSkinId={equippedSkinId}
            onEquipSkin={handleEquipSkin}
            onOpenGuide={() => setIsGuideModalOpen(true)}
            renderModePref={renderModePref}
            effectiveRenderMode={effectiveRenderMode}
            qualityTier={hardwareGraphicsProfile.qualityTier}
            webglSupported={effectiveWebglSupported}
            onChangeRenderMode={handleChangeRenderMode}
          />
        </Suspense>
      )}

      {/* Shareable Flex Card Modal (Phase 2 — Lazy Canvas 2D PNG Exporter) */}
      {isFlexCardOpen && (
        <Suspense fallback={null}>
          <FlexCardModal
            isOpen={isFlexCardOpen}
            onClose={() => setIsFlexCardOpen(false)}
            playerName={playerName || googleUser?.name || 'Thợ Rèn Vô Danh'}
            guildName={activeGuildName}
            sectId={playerClassId || 'thunder'}
            totalDamage={playerTotalDamage}
            forgeLevel={totalForgeLevel}
            rankLabel={forgerRank.title.split(' (')[0]}
            serverRank={playerServerRank}
            rankingPending={rankingPending}
            portraitUrl={(import.meta.env.BASE_URL || './') + getSkinOrDefault(equippedSkinId, playerClassId || 'thunder').cardPath}
            parries={run.parries}
            relicCount={run.relics.length}
            vaultName={`${currentVault.name} · ${currentVault.bossName}`}
          />
        </Suspense>
      )}
    </div>
  );
}

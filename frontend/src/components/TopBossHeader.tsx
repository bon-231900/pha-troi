import React from 'react';
import { AtmosphericSealLayer, getAtmosphericSealLayer, formatInteger } from '../game/rules';
import { GoogleUserProfile } from '../game/googleAuth';
import { PlayerClassMeta } from '../game/rules';
import { HEADER_FRAME_ASSETS, HEADER_ICON_ASSETS } from '../game/headerArtAssets';

export interface TopBossHeaderProps {
  bossName?: string;
  bossRealm?: string;
  bossHp: number; // Integer HP (e.g. 1,500,000,000)
  bossMaxHp: number;
  bossTrailHp: number;
  bossShieldPct: number;
  globalCountdownSec: number;
  globalSynergyPct: number;
  globalBurstActive: boolean;
  activeForgersCount: number;
  isCloudflareServerOnline?: boolean;
  isOffline?: boolean;
  realOnlinePeersCount?: number;
  anvilHeat?: number; // 100 - 1000°C (local)
  resonanceStrikes?: number; // legacy fallback
  isShieldBroken?: boolean;
  shieldBreakTimeLeft?: number;
  currentSealLayer?: AtmosphericSealLayer;
  // v3.1 World Raid additions
  serverFurnaceHeat?: number; // 0 - 10,000°C
  furnaceOverheatTimeLeft?: number; // >0 means Overheated (Chiêu R)
  vaultMeltingThreshold?: number; // e.g. 1,500 - 8,800°C
  serverChillRate?: number; // e.g. -60°C/s
  serverAnvilHp?: number; // 0 - 10,000 HP
  serverAnvilMaxHp?: number; // 10,000 HP
  activeArmorBreakPoints?: number; // 0 - armorBreakMaxPoints
  armorBreakMaxPoints?: number; // e.g. 500
  armorRegenRate?: number; // e.g. 15/s
  isArmorRegenFrozen?: boolean;
  raidContributionScore?: number;
  phaseCheckActive?: boolean;
  phaseCheckTimeLeft?: number;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onOpenGuide?: () => void;
  onTriggerGlobalBurst: () => void;
  leftPanelOpen?: boolean;
  onToggleLeftPanel?: () => void;
  rightPanelOpen?: boolean;
  onToggleRightPanel?: () => void;
  googleProfile?: GoogleUserProfile | null;
  onGoogleLogin?: () => void;
  onGoogleLogout?: () => void;
  playerClass?: PlayerClassMeta;
  onSwitchCharacter?: () => void;
  // Giai đoạn 1 Active-Idle: Mảnh Vòm Cá Nhân & Khôi Lỗi Auto-Forge
  personalFractureProgress?: number;
  personalFractureMaxHp?: number;
  personalFractureCount?: number;
  autoForgeDps?: number;
  autoHammerUnlocked?: boolean;
  autoHammerActive?: boolean;
  onToggleAutoHammer?: () => void;
}

export const TopBossHeader: React.FC<TopBossHeaderProps> = ({
  bossName = 'Vòm Trời Thiết Vân · Tầng 1',
  bossHp,
  bossMaxHp,
  bossTrailHp,
  bossShieldPct: _bossShieldPct,
  globalCountdownSec: _globalCountdownSec,
  globalSynergyPct,
  globalBurstActive,
  activeForgersCount,
  isCloudflareServerOnline = false,
  isOffline = false,
  realOnlinePeersCount = 0,
  anvilHeat: _anvilHeat = 100,
  resonanceStrikes: _resonanceStrikes = 0,
  isShieldBroken = false,
  shieldBreakTimeLeft = 0,
  currentSealLayer,
  serverFurnaceHeat = 600,
  furnaceOverheatTimeLeft = 0,
  vaultMeltingThreshold = 1500,
  serverChillRate: _serverChillRate = -60,
  serverAnvilHp = 10000,
  serverAnvilMaxHp = 10000,
  activeArmorBreakPoints = 0,
  armorBreakMaxPoints = 500,
  armorRegenRate = 15,
  isArmorRegenFrozen = false,
  raidContributionScore = 0,
  phaseCheckActive = false,
  phaseCheckTimeLeft = 30,
  muted: _muted,
  onToggleMute: _onToggleMute,
  onPause,
  onOpenGuide,
  onTriggerGlobalBurst,
  leftPanelOpen = false,
  onToggleLeftPanel,
  rightPanelOpen = false,
  onToggleRightPanel,
  googleProfile = null,
  onGoogleLogin,
  onGoogleLogout,
  playerClass: _playerClass,
  onSwitchCharacter: _onSwitchCharacter,
  personalFractureProgress = 0,
  personalFractureMaxHp = 180,
  personalFractureCount = 0,
  autoForgeDps = 0,
  autoHammerUnlocked = false,
  autoHammerActive = false,
  onToggleAutoHammer,
}) => {
  const safeMax = Math.max(1, bossMaxHp);
  const safeHp = Math.max(0, Math.min(safeMax, bossHp));
  const hpPct = Math.max(0, Math.min(100, (safeHp / safeMax) * 100));
  const trailPct = Math.max(hpPct, Math.min(100, (bossTrailHp / safeMax) * 100));
  const crackPct = Math.max(0, Math.min(100, 100 - hpPct));

  // Dynamic Combat Visual Ghost Trail:
  // Guarantees a visible 0.65% - 2.5% golden ghost bar decay on every hit, even when Boss has 1.5 Billion HP!
  const [visualTrailOffset, setVisualTrailOffset] = React.useState<number>(0);
  const [isHitFlashing, setIsHitFlashing] = React.useState<boolean>(false);
  const prevHpRef = React.useRef<number>(safeHp);

  React.useEffect(() => {
    if (safeHp < prevHpRef.current) {
      setIsHitFlashing(true);
      const flashTimer = setTimeout(() => setIsHitFlashing(false), 120);

      // Pop visual trail offset by 0.65% (visible 3-5px bar), stack up to 2.5% max on combos
      setVisualTrailOffset((prev) => Math.min(2.5, prev + 0.65));
      prevHpRef.current = safeHp;
      return () => clearTimeout(flashTimer);
    } else {
      prevHpRef.current = safeHp;
    }
  }, [safeHp]);

  // Smoothly decay visual trail offset back to 0
  React.useEffect(() => {
    if (visualTrailOffset > 0) {
      const timer = setTimeout(() => {
        setVisualTrailOffset((prev) => {
          const next = prev - 0.12;
          return next <= 0.02 ? 0 : next;
        });
      }, 30);
      return () => clearTimeout(timer);
    }
  }, [visualTrailOffset]);

  const effectiveTrailPct = Math.min(100, Math.max(trailPct, hpPct + visualTrailOffset));

  const seal = currentSealLayer || getAtmosphericSealLayer(safeHp, safeMax);

  return (
    <header
      aria-label="Trạng thái Vòm Trời Thiên Cấm"
      className="pointer-events-none fixed top-1 sm:top-2.5 inset-x-0 z-20 px-2 sm:px-5 pt-safe flex flex-col items-center select-none"
    >
      {/* ------------------------------------------------------------- */}
      {/* MOBILE COMPACT HEADER (< 768px): Zero-Overflow, 1-Hand Friendly */}
      {/* ------------------------------------------------------------- */}
      <div className="flex md:hidden flex-col gap-1 w-full pointer-events-auto bg-[#070A14]/95 border border-amber-500/40 px-2.5 py-1.5 rounded-2xl shadow-2xl backdrop-blur-md">
        {/* Row 1: Actions Left + Boss HP Center + Actions Right */}
        <div className="flex items-center justify-between gap-2">
          {/* Left Actions: Thế Trận */}
          <div className="flex items-center gap-1 shrink-0">
            {onToggleLeftPanel && (
              <button
                type="button"
                onClick={onToggleLeftPanel}
                className={`p-1.5 rounded-lg border text-xs font-tech font-bold cursor-pointer transition-all ${
                  leftPanelOpen
                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                    : 'bg-slate-900/90 border-amber-500/30 text-amber-300'
                }`}
                title="Bật/Tắt Thế Trận & Cống Hiến"
              >
                <img
                  src={HEADER_ICON_ASSETS.battleArray}
                  alt="Thế Trận"
                  className="w-4 h-4 object-contain filter drop-shadow-[0_0_4px_#06B6D4]"
                />
              </button>
            )}
          </div>

          {/* Center: Boss Title & HP % */}
          <div className="flex-1 min-w-0 flex flex-col items-center justify-center">
            <div className="flex items-center gap-1 text-[10px] font-display font-bold text-amber-200 truncate max-w-full justify-center">
              <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse shrink-0 shadow-[0_0_4px_#EF4444]" />
              <span className="truncate">{bossName}</span>
            </div>
            <div className="text-[10px] font-tech font-bold text-red-400 tabular-nums">
              {hpPct.toFixed(1)}% <span className="text-slate-400 font-normal">({safeHp >= 1e9 ? `${(safeHp / 1e9).toFixed(2)}B` : `${(safeHp / 1e6).toFixed(1)}M`} HP)</span>
            </div>
          </div>

          {/* Right Actions: Tạm Dừng [ESC] + Lò Rèn */}
          <div className="flex items-center gap-1 shrink-0">
            {onOpenGuide && (
              <button
                type="button"
                onClick={onOpenGuide}
                className="p-1.5 rounded-lg bg-slate-900/90 border border-cyan-500/40 text-cyan-300 hover:border-cyan-400 cursor-pointer active:scale-95 shadow-md"
                title="Cẩm Nang Quy Tắc Rèn Đúc & Chỉ Dẫn [?]"
              >
                <span className="w-4 h-4 flex items-center justify-center font-bold text-xs text-cyan-300">?</span>
              </button>
            )}

            <button
              type="button"
              onClick={onPause}
              className="p-1.5 rounded-lg bg-slate-900/90 border border-amber-500/30 text-amber-300 hover:border-amber-400 cursor-pointer active:scale-95 shadow-md"
              title="Tạm Dừng Lò Rèn & Cài Đặt (Đổi Tu Sĩ, Tắt/Bật Âm) [Phím ESC]"
            >
              <img
                src={HEADER_ICON_ASSETS.pauseTalisman}
                alt="Tạm Dừng"
                className="w-4 h-4 object-contain filter drop-shadow-[0_0_4px_#F59E0B]"
              />
            </button>

            {onToggleRightPanel && (
              <button
                type="button"
                onClick={onToggleRightPanel}
                className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-xs font-tech font-bold cursor-pointer transition-all shadow-md ${
                  rightPanelOpen
                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                    : 'bg-amber-500/20 border-amber-500/60 text-amber-300'
                }`}
                title="Lò Rèn, Vũ Khí & Thần Hồn"
              >
                <img
                  src={HEADER_ICON_ASSETS.forgeHammer}
                  alt="Lò Rèn"
                  className="w-3.5 h-3.5 object-contain filter drop-shadow-[0_0_4px_#F59E0B]"
                />
                <span className="text-[10px] font-bold">Lò Rèn</span>
              </button>
            )}
          </div>
        </div>

        {/* Row 2: Sleek Dragon Jade HP Track */}
        <div className="relative h-4 sm:h-4.5 w-full flex items-center justify-center my-0.5">
          {/* Active Trough Background & Bars */}
          <div className="absolute inset-x-[3.2%] top-[30%] bottom-[28%] rounded-sm overflow-hidden bg-black/90">
            {/* Visual Ghost Trail Bar (Máu tuột vàng rực) */}
            <div
              className="absolute inset-y-0 left-0 bg-gradient-to-r from-amber-200 via-amber-300 to-amber-500 shadow-[0_0_8px_#F59E0B] transition-all duration-300"
              style={{ width: `${effectiveTrailPct}%` }}
            />
            {/* Active HP Bar */}
            <div
              className={`absolute inset-y-0 left-0 bg-gradient-to-r from-red-600 via-orange-500 to-amber-400 transition-all duration-100 ${
                isHitFlashing ? 'brightness-150 shadow-[0_0_10px_#FFF]' : 'shadow-[0_0_8px_#F59E0B]'
              }`}
              style={{ width: `${hpPct}%` }}
            />
          </div>
          {/* Dragon Jade Well Bezel Frame */}
          <img
            src={HEADER_FRAME_ASSETS.hpWell}
            alt="HP Well"
            className="absolute inset-0 w-full h-full object-fill pointer-events-none z-20 drop-shadow-[0_0_4px_rgba(16,185,129,0.3)]"
          />
        </div>

        {/* Row 3: World Raid Mini Ticker */}
        <div className="flex items-center justify-between text-[9px] font-tech text-slate-400 pt-0.5 tabular-nums">
          <span className="flex items-center gap-1">
            <img src={HEADER_ICON_ASSETS.armorBreak} alt="Giáp" className="w-3 h-3 object-contain shrink-0" />
            {isShieldBroken ? (
              <b className="text-cyan-300">VỠ GIÁP ({shieldBreakTimeLeft.toFixed(0)}s)</b>
            ) : (
              <span>Giáp: <b className="text-purple-300">{activeArmorBreakPoints}</b>/{armorBreakMaxPoints}</span>
            )}
          </span>
          <span className="flex items-center gap-1">
            <img src={HEADER_ICON_ASSETS.furnaceHeat} alt="Lò" className="w-3 h-3 object-contain shrink-0" />
            Lò: <b className="text-amber-300">{serverFurnaceHeat}°C</b>
            {furnaceOverheatTimeLeft > 0 ? (
              <span className="text-[8px] font-bold text-red-400 animate-pulse">🔥({Math.ceil(furnaceOverheatTimeLeft)}s)</span>
            ) : serverFurnaceHeat >= vaultMeltingThreshold ? (
              <span className="text-[8px] font-bold text-emerald-400">🔥</span>
            ) : (
              <span className="text-[8px] font-bold text-cyan-400">❄️</span>
            )}
          </span>
          <span className="flex items-center gap-1 shrink-0" title={`Độ Bền Đại Đe Thần: ${serverAnvilHp.toLocaleString('en-US')}/${serverAnvilMaxHp.toLocaleString('en-US')} HP (${Math.round((serverAnvilHp / serverAnvilMaxHp) * 100)}%). Vỡ đe = Toàn server thất bại (Wipe)!`}>
            <img src={HEADER_ICON_ASSETS.greatAnvil} alt="Đe" className="w-3 h-3 object-contain shrink-0" />
            <span>Độ Bền Đe: <b className={`${serverAnvilHp < 2500 ? 'text-red-400 font-extrabold animate-pulse' : serverAnvilHp < 5000 ? 'text-amber-300' : 'text-emerald-300'}`}>{Math.round((serverAnvilHp / serverAnvilMaxHp) * 100)}%</b></span>
            <div className="w-6 h-1 rounded-full bg-slate-900 border border-slate-700 overflow-hidden shrink-0 hidden xs:block">
              <div
                className={`h-full transition-all duration-300 ${serverAnvilHp < 2500 ? 'bg-red-500' : serverAnvilHp < 5000 ? 'bg-amber-400' : 'bg-emerald-400'}`}
                style={{ width: `${Math.min(100, Math.max(0, (serverAnvilHp / serverAnvilMaxHp) * 100))}%` }}
              />
            </div>
          </span>
          <span className="flex items-center gap-1 text-amber-300 font-bold">
            <img src={HEADER_ICON_ASSETS.rcsMedal} alt="RCS" className="w-3 h-3 object-contain shrink-0" />
            {formatInteger(raidContributionScore)}
          </span>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* DESKTOP FULL HEADER (>= 768px): 3 Independent Floating Capsules */}
      {/* ------------------------------------------------------------- */}
      <div className="hidden md:flex flex-wrap xl:flex-nowrap items-start justify-between gap-2.5 xl:gap-3 w-full">
        {/* 1. Left Floating Capsule: Toggle Thế Trận & Online Counter */}
        <div className="pointer-events-auto flex items-center gap-2 shrink-0 order-1">
          {onToggleLeftPanel && (
            <button
              type="button"
              onClick={onToggleLeftPanel}
              className="relative flex items-center gap-1.5 px-3.5 py-2 rounded-xl select-none cursor-pointer group transition-all hover:brightness-125 active:scale-95 shadow-md overflow-hidden text-xs font-tech font-bold"
              title="Bật/Tắt Thế Trận & Cống Hiến [Phím [ ]"
            >
              <img
                src={leftPanelOpen ? HEADER_FRAME_ASSETS.tokenActive : HEADER_FRAME_ASSETS.tokenIdle}
                alt="Frame"
                className="absolute inset-0 w-full h-full object-fill pointer-events-none drop-shadow"
              />
              <img
                src={HEADER_ICON_ASSETS.battleArray}
                alt="Thế Trận"
                className="relative z-10 w-4 h-4 object-contain filter drop-shadow-[0_0_6px_#06B6D4] group-hover:scale-110 transition-transform"
              />
              <span className="relative z-10 text-amber-200 tracking-wider hidden sm:inline drop-shadow">
                Thế Trận
              </span>
            </button>
          )}

          <div className="hidden md:flex items-center gap-2 bg-[#070B16]/90 backdrop-blur-md border border-slate-800/90 px-3 py-1.5 rounded-xl font-tech text-xs text-slate-300 shadow-md">
            <img
              src={HEADER_ICON_ASSETS.cloudServer}
              alt="Server Seal"
              className="w-4 h-4 object-contain filter drop-shadow"
            />
            <span
              className={`w-2 h-2 rounded-full ${
                isOffline ? 'bg-amber-400' : 'bg-emerald-400 animate-pulse shadow-[0_0_6px_#34D399]'
              }`}
            />
            <span className="font-bold text-amber-300">
              {activeForgersCount.toLocaleString('en-US')}
            </span>
            <span className="text-slate-400 text-[11px]">
              {isCloudflareServerOnline && (
                <span className="text-emerald-400 font-bold bg-emerald-950/80 border border-emerald-500/40 px-1 py-0.5 rounded text-[10px] tracking-wide mr-1" title="Đã kết nối Serverless Cloudflare Edge API">
                  SERVER
                </span>
              )}
              {realOnlinePeersCount > 0 ? (
                <span className="text-cyan-400 font-bold">({realOnlinePeersCount + 1} Đồng Môn P2P)</span>
              ) : isOffline ? (
                'Độc Hành'
              ) : (
                'Vạn Dân'
              )}
            </span>
          </div>
        </div>

        {/* 2. Center Capsule: VÒM TRỜI THIẾT VÂN & WORLD RAID METERS */}
        <div
          aria-label="Thanh máu Vòm Trời & Trạng Thái World Raid"
          className="pointer-events-auto order-3 xl:order-2 basis-full xl:basis-auto xl:flex-1 min-w-0 max-w-2xl lg:max-w-3xl mx-auto px-3 sm:px-4 py-1.5 sm:py-2 rounded-2xl bg-[#060914]/92 border border-amber-500/40 shadow-[0_8px_30px_rgba(0,0,0,0.9)] backdrop-blur-md relative overflow-hidden"
        >
          <div className="absolute inset-0 bg-gradient-to-b from-amber-500/10 via-transparent to-black/40 pointer-events-none" />

          {/* Boss Title & HP Stats */}
          <div className="relative z-10 flex items-center justify-between gap-1.5 mb-1 min-w-0">
            <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 flex-1">
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse shrink-0 shadow-[0_0_6px_#EF4444]" />
              <span className="font-display text-[11px] sm:text-xs font-bold tracking-wider text-amber-300 uppercase truncate" title={bossName}>
                {bossName}
              </span>
              <span className="hidden xl:inline px-1.5 py-0.2 rounded bg-amber-500/20 border border-amber-500/40 text-[9px] font-tech text-amber-300 whitespace-nowrap shrink-0">
                {seal.shortName} (-{seal.damageReductionPct}%)
              </span>
            </div>

            <div className="font-tech text-[10px] sm:text-xs font-bold tabular-nums text-slate-200 whitespace-nowrap shrink-0 pl-1.5 flex items-center gap-1">
              <span className="text-red-400 font-extrabold">{safeHp.toLocaleString('en-US')}</span>
              <span className="text-slate-400 font-normal"> / {safeMax.toLocaleString('en-US')} HP</span>
              <span className="text-orange-400 font-semibold hidden lg:inline ml-0.5">(Nứt {crackPct.toFixed(1)}%)</span>
            </div>
          </div>

          {/* Ornate Dragon Jade HP Trough with Animated Ghost Bar */}
          <div className="relative z-10 h-5 sm:h-6 w-full flex items-center justify-center my-0.5">
            {/* Active Trough Background & Bars */}
            <div className="absolute inset-x-[3%] top-[30%] bottom-[28%] rounded-sm overflow-hidden bg-black/90 shadow-inner">
              {/* Visual Ghost Trail Bar (Máu tuột vàng rực) */}
              <div
                className="absolute inset-y-0 left-0 bg-gradient-to-r from-amber-200 via-amber-300 to-amber-500 shadow-[0_0_12px_#F59E0B] transition-all duration-300"
                style={{ width: `${effectiveTrailPct}%` }}
              />
              {/* Active HP Bar with Combat Hit Flash */}
              <div
                className={`absolute inset-y-0 left-0 bg-gradient-to-r from-red-600 via-orange-500 to-amber-400 transition-all duration-100 ${
                  isHitFlashing ? 'brightness-150 shadow-[0_0_14px_#FFF]' : 'shadow-[0_0_8px_#F59E0B]'
                }`}
                style={{ width: `${hpPct}%` }}
              />
            </div>
            {/* Dragon Jade Well Bezel Frame */}
            <img
              src={HEADER_FRAME_ASSETS.hpWell}
              alt="Dragon Jade Well"
              className="absolute inset-0 w-full h-full object-fill pointer-events-none z-20 drop-shadow-[0_0_6px_rgba(16,185,129,0.35)]"
            />
          </div>

          {/* World Raid v3.1 4-Meter HUD Row */}
          <div className="relative z-10 flex flex-wrap items-center justify-between text-[9px] sm:text-[10px] font-tech text-slate-300 mt-1.5 gap-x-2 gap-y-1 pt-1 border-t border-slate-800/80 tabular-nums">
            {/* Meter 1: Phá Giáp */}
            <div className="flex items-center gap-1 shrink-0" title="Thanh Phá Giáp Thiên Đạo: Bầu trời tự động hồi giáp mỗi giây!">
              <img
                src={HEADER_ICON_ASSETS.armorBreak}
                alt="Phá Giáp"
                className="w-3.5 h-3.5 object-contain filter drop-shadow-[0_0_4px_#A855F7] shrink-0"
              />
              {isShieldBroken ? (
                <span className="text-cyan-300 font-bold animate-pulse whitespace-nowrap">
                  VỠ GIÁP ({shieldBreakTimeLeft.toFixed(0)}s)
                </span>
              ) : (
                <span className="whitespace-nowrap">
                  Giáp: <b className="text-purple-300">{activeArmorBreakPoints}</b>/{armorBreakMaxPoints}
                  {isArmorRegenFrozen ? (
                    <span className="text-emerald-400 font-bold ml-0.5 text-[8px] sm:text-[9px]">(Băng hồi)</span>
                  ) : (
                    <span className="text-rose-400 font-semibold ml-0.5 text-[8px] sm:text-[9px]">(-{armorRegenRate}/s)</span>
                  )}
                </span>
              )}
            </div>

            {/* Meter 2: Đại Hỏa Hẩu */}
            <div className="flex items-center gap-1 shrink-0" title="Đại Hỏa Hẩu Toàn Server: Cần vượt ngưỡng để vòm trời nung chảy!">
              <img
                src={HEADER_ICON_ASSETS.furnaceHeat}
                alt="Hỏa Hẩu"
                className="w-3.5 h-3.5 object-contain filter drop-shadow-[0_0_4px_#F97316] shrink-0"
              />
              <span className="whitespace-nowrap">
                Lò: <b className="text-amber-300">{serverFurnaceHeat.toLocaleString('en-US')}°C</b>
              </span>
              {furnaceOverheatTimeLeft > 0 ? (
                <span className="px-1.5 py-0.2 rounded bg-red-500/25 text-red-300 border border-red-500/40 text-[8px] font-bold shrink-0 animate-pulse" title="Trạng thái Quá Nhiệt duy trì từ Chiêu R">
                  🔥 Quá Nhiệt ({Math.ceil(furnaceOverheatTimeLeft)}s)
                </span>
              ) : serverFurnaceHeat >= vaultMeltingThreshold ? (
                <span className="px-1 py-0.2 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[8px] font-bold shrink-0">
                  🔥 Nung
                </span>
              ) : (
                <span className="px-1 py-0.2 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-[8px] font-semibold shrink-0" title={`Cần đạt ${vaultMeltingThreshold}°C`}>
                  ❄️ Đông
                </span>
              )}
            </div>

            {/* Meter 3: Độ Bền Đại Đe */}
            <div className="flex items-center gap-1.5 shrink-0" title={`Độ Bền Đại Đe Thần: ${serverAnvilHp.toLocaleString('en-US')}/${serverAnvilMaxHp.toLocaleString('en-US')} HP (${Math.round((serverAnvilHp / serverAnvilMaxHp) * 100)}%). Vỡ đe = Toàn server thất bại (Wipe)!`}>
              <img
                src={HEADER_ICON_ASSETS.greatAnvil}
                alt="Đại Đe"
                className="w-3.5 h-3.5 object-contain filter drop-shadow-[0_0_4px_#10B981] shrink-0"
              />
              <div className="flex items-center gap-1.5">
                <span className="whitespace-nowrap">
                  Độ Bền Đe: <b className={`${serverAnvilHp < 2500 ? 'text-red-400 font-extrabold animate-pulse' : serverAnvilHp < 5000 ? 'text-amber-300' : 'text-emerald-300'}`}>{Math.round((serverAnvilHp / serverAnvilMaxHp) * 100)}%</b>
                </span>
                <div className="w-10 h-1.5 rounded-full bg-slate-900 border border-slate-700 overflow-hidden hidden xl:block">
                  <div
                    className={`h-full transition-all duration-300 ${serverAnvilHp < 2500 ? 'bg-red-500' : serverAnvilHp < 5000 ? 'bg-amber-400' : 'bg-emerald-400'}`}
                    style={{ width: `${Math.min(100, Math.max(0, (serverAnvilHp / serverAnvilMaxHp) * 100))}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Meter 4: RCS & Burst */}
            <div className="flex items-center justify-end gap-1 shrink-0">
              <div className="flex items-center gap-1 text-amber-300 whitespace-nowrap" title="Điểm Cống Hiến Raid (RCS): Tích lũy từ Sát thương, Phá giáp, Bơm nhiệt và Hàn đe!">
                <img
                  src={HEADER_ICON_ASSETS.rcsMedal}
                  alt="RCS"
                  className="w-3.5 h-3.5 object-contain filter drop-shadow-[0_0_4px_#F59E0B] shrink-0"
                />
                <span className="font-bold">{formatInteger(raidContributionScore)}</span>
                <span className="text-[8px] text-amber-400/80">RCS</span>
              </div>

              {globalSynergyPct >= 100 || globalBurstActive ? (
                <button
                  type="button"
                  onClick={onTriggerGlobalBurst}
                  className="relative flex items-center gap-1 px-2 py-0.5 rounded bg-gradient-to-r from-amber-500 to-red-600 border border-amber-300 text-white font-bold text-[8px] sm:text-[9px] cursor-pointer animate-pulse shrink-0 shadow-[0_0_10px_#F59E0B]"
                >
                  <img src={HEADER_ICON_ASSETS.burstBadge} alt="Burst" className="w-3 h-3 object-contain" />
                  <span>{globalBurstActive ? 'BÙNG NỔ!' : 'KÍCH HOẠT'}</span>
                </button>
              ) : null}
            </div>
          </div>

          {/* Giai đoạn 1 Active-Idle: Thanh Phá Mảnh Cá Nhân & Khôi Lỗi Auto-Forge */}
          <div className="relative z-10 mt-1.5 pt-1 border-t border-slate-800/70 flex items-center justify-between gap-2 text-[9px] sm:text-[10px] font-tech">
            <div
              className="flex-1 min-w-0 flex items-center gap-2"
              title="Thanh Phá Mảnh Vòm Trời Cá Nhân: Mỗi lần làm nứt vỡ hoàn toàn nhận ngay Linh Thạch, Bụi Thiết & Tinh Hoa!"
            >
              <span className="text-amber-300 font-bold whitespace-nowrap shrink-0">
                💎 Mảnh #{personalFractureCount + 1}
              </span>
              <div className="flex-1 h-2 rounded-full bg-slate-950/90 border border-amber-500/35 overflow-hidden relative">
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 via-amber-400 to-rose-400 transition-all duration-200"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(0, (personalFractureProgress / Math.max(1, personalFractureMaxHp)) * 100)
                    )}%`,
                  }}
                />
              </div>
              <span className="text-slate-300 tabular-nums whitespace-nowrap shrink-0 font-mono text-[9px]">
                {formatInteger(personalFractureProgress)}/{formatInteger(personalFractureMaxHp)}
              </span>
            </div>

            {autoHammerUnlocked && (
              <button
                type="button"
                onClick={onToggleAutoHammer}
                className={`px-2 py-0.5 rounded-md border text-[8.5px] sm:text-[9px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                  autoHammerActive
                    ? 'bg-emerald-950/80 border-emerald-400/60 text-emerald-300 shadow-[0_0_8px_rgba(16,185,129,0.3)]'
                    : 'bg-slate-900/90 border-slate-700 text-slate-400 hover:text-slate-200'
                }`}
                title="Bật/Tắt Khôi Lỗi Tự Động Rèn Đe"
              >
                {autoHammerActive ? `🤖 Khôi Lỗi ${formatInteger(autoForgeDps)} DPS` : '🤖 Khôi Lỗi: Tắt'}
              </button>
            )}
          </div>

          {/* Phase Check Alert (Tứ Trụ Khai Thiên) */}
          {phaseCheckActive && (
            <div className="relative z-10 mt-1.5 py-0.5 px-2 rounded-lg bg-red-950/80 border border-amber-500/60 flex items-center justify-center gap-1.5 text-amber-300 text-[9px] sm:text-[10px] font-tech font-bold animate-pulse shadow-md">
              <img src={HEADER_ICON_ASSETS.burstBadge} alt="Alert" className="w-3.5 h-3.5 object-contain shrink-0" />
              <span>[TỨ TRỤ KHAI THIÊN] Thiên Đạo Phán Quyết ({phaseCheckTimeLeft}s) — Hợp Lực 4 Phường Rèn!</span>
            </div>
          )}
        </div>

        {/* 3. Right Floating Capsule: Google Save + Tạm Dừng [ESC] + Toggle Lò Rèn */}
        <div className="pointer-events-auto flex items-center gap-2 shrink-0 order-2 xl:order-3">
          {/* Google Cloud Save Button or User Profile */}
          {googleProfile ? (
            <div className="flex items-center gap-1.5 bg-[#070B16]/90 backdrop-blur-md border border-emerald-500/40 px-2.5 py-1.5 rounded-xl text-xs font-tech text-slate-200 shadow-md">
              {googleProfile.avatar ? (
                <img src={googleProfile.avatar} alt="Avatar" className="w-5 h-5 rounded-full border border-emerald-400/50" />
              ) : (
                <span className="w-5 h-5 rounded-full bg-emerald-700 text-white flex items-center justify-center text-[10px] font-bold">
                  {googleProfile.name.charAt(0)}
                </span>
              )}
              <span className="hidden sm:inline font-bold text-emerald-300 max-w-[80px] truncate" title={googleProfile.email}>
                {googleProfile.name}
              </span>
              <span className="flex items-center gap-1 text-[10px] text-emerald-400 bg-emerald-950/80 px-1 py-0.5 rounded border border-emerald-500/30" title="Tiến độ đã tự động lưu lên Cloudflare D1">
                <img src={HEADER_ICON_ASSETS.cloudServer} alt="Cloud" className="w-3 h-3 object-contain" />
                Đã Lưu
              </span>
              {onGoogleLogout && (
                <button
                  type="button"
                  onClick={onGoogleLogout}
                  className="text-slate-400 hover:text-red-400 text-xs ml-0.5 transition cursor-pointer"
                  title="Đăng xuất tài khoản Google"
                >
                  ✕
                </button>
              )}
            </div>
          ) : onGoogleLogin ? (
            <button
              type="button"
              onClick={onGoogleLogin}
              className="flex items-center gap-1.5 bg-gradient-to-r from-[#0d1527] to-[#121c35] hover:from-slate-800 hover:to-slate-700 border border-cyan-500/40 hover:border-cyan-400/70 px-2.5 py-1.5 rounded-xl text-xs font-tech font-bold text-cyan-300 shadow-md transition-all cursor-pointer group"
              title="Đăng nhập Google để lưu trữ túi đồ và búa rèn vĩnh viễn trên mây"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              <span className="hidden sm:inline group-hover:text-cyan-200">Đăng Nhập</span>
            </button>
          ) : null}

          {/* Guide Help Trigger Button */}
          {onOpenGuide && (
            <button
              type="button"
              onClick={onOpenGuide}
              className="relative flex items-center gap-1.5 px-3 py-2 rounded-xl select-none cursor-pointer group transition-all hover:brightness-125 active:scale-95 shadow-md overflow-hidden text-xs font-tech font-bold"
              title="Cẩm Nang Quy Tắc Rèn Đúc & Chỉ Dẫn Nhập Môn"
            >
              <img
                src={HEADER_FRAME_ASSETS.tokenIdle}
                alt="Frame"
                className="absolute inset-0 w-full h-full object-fill pointer-events-none drop-shadow"
              />
              <span className="relative z-10 w-4 h-4 flex items-center justify-center font-extrabold text-cyan-300 rounded-full bg-cyan-950/80 border border-cyan-400/60 shadow-[0_0_8px_rgba(6,182,212,0.6)] group-hover:scale-110 transition-transform">
                ?
              </span>
              <span className="relative z-10 text-cyan-200 tracking-wider hidden sm:inline drop-shadow">
                Chỉ Dẫn
              </span>
            </button>
          )}

          {/* Pause Modal Trigger Token Button [ESC / P] */}
          <button
            type="button"
            onClick={onPause}
            className="relative flex items-center gap-1.5 px-3 py-2 rounded-xl select-none cursor-pointer group transition-all hover:brightness-125 active:scale-95 shadow-md overflow-hidden text-xs font-tech font-bold"
            title="Tạm dừng lò rèn & Cài đặt (Đổi Tu Sĩ, Tắt/Bật Âm) [Phím ESC hoặc P]"
          >
            <img
              src={HEADER_FRAME_ASSETS.tokenIdle}
              alt="Frame"
              className="absolute inset-0 w-full h-full object-fill pointer-events-none drop-shadow"
            />
            <img
              src={HEADER_ICON_ASSETS.pauseTalisman}
              alt="Tạm Dừng"
              className="relative z-10 w-4 h-4 object-contain filter drop-shadow-[0_0_6px_#F59E0B] group-hover:scale-110 transition-transform"
            />
            <span className="relative z-10 text-amber-200 tracking-wider hidden sm:inline drop-shadow">
              Tạm Dừng
            </span>
            <span className="relative z-10 text-[9px] font-mono text-amber-400 bg-amber-950/80 px-1 py-0.2 rounded border border-amber-500/30">
              ESC
            </span>
          </button>

          {/* Lò Rèn Toggle Button */}
          {onToggleRightPanel && (
            <button
              type="button"
              onClick={onToggleRightPanel}
              className="relative flex items-center gap-1.5 px-3.5 py-2 rounded-xl select-none cursor-pointer group transition-all hover:brightness-125 active:scale-95 shadow-md overflow-hidden text-xs font-tech font-bold"
              title="Bật/Tắt Lò Rèn & Thần Hồn [Phím ] ]"
            >
              <img
                src={rightPanelOpen ? HEADER_FRAME_ASSETS.tokenActive : HEADER_FRAME_ASSETS.tokenIdle}
                alt="Frame"
                className="absolute inset-0 w-full h-full object-fill pointer-events-none drop-shadow"
              />
              <img
                src={HEADER_ICON_ASSETS.forgeHammer}
                alt="Lò Rèn"
                className="relative z-10 w-4 h-4 object-contain filter drop-shadow-[0_0_6px_#F59E0B] group-hover:scale-110 transition-transform"
              />
              <span className="relative z-10 text-amber-200 tracking-wider hidden sm:inline drop-shadow">
                Lò Rèn
              </span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};

import React from 'react';
import { AtmosphericSealLayer, formatInteger } from '../game/rules';
import { GoogleUserProfile } from '../game/googleAuth';
import { PlayerClassMeta } from '../game/rules';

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

export function TopBossHeader(p: TopBossHeaderProps) {
  const hp = Math.max(0, Math.min(100, p.bossHp / Math.max(1, p.bossMaxHp) * 100));
  const shard = Math.min(p.personalFractureProgress ?? 0, p.personalFractureMaxHp ?? 1);
  const max = p.personalFractureMaxHp ?? 1;
  const armor = Math.max(0, Math.ceil(100 - (p.activeArmorBreakPoints ?? 0) * 100 / (p.armorBreakMaxPoints || 1)));
  const btn = 'pt-tactile pointer-events-auto rounded-[5px] border border-pt-hairline bg-pt-ink/88 px-2.5 py-1.5 text-pt-ivory cursor-pointer hover:border-pt-brass hover:bg-pt-stone hover:text-pt-brass-bright';
  return (
    <header aria-label="Trạng thái Vòm Trời Thiên Cấm"
      className="w-full grid grid-cols-1 xl:grid-cols-[1fr_minmax(0,620px)_1fr] items-start px-2 sm:px-5 gap-2 text-pt-ivory text-xs font-tech tabular-nums">
      <div className="flex gap-1.5 items-center">
        <button className={btn} onClick={p.onToggleLeftPanel} aria-expanded={p.leftPanelOpen}>Thế trận</button>
        <span className="hidden md:inline text-pt-ash">{p.isCloudflareServerOnline ? 'Trực tuyến' : 'Cục bộ'} · {p.activeForgersCount} thợ</span>
        <div className="ml-auto flex gap-1 xl:hidden">
          <button className={btn} onClick={p.onOpenGuide}>Chỉ dẫn</button>
          <button className={btn} onClick={p.onPause}>Tạm dừng</button>
          <button className={btn} onClick={p.onToggleRightPanel}>Lò rèn</button>
        </div>
      </div>
      <div className="pt-hud-strip mx-auto w-full max-w-[620px] border-t border-t-pt-hairline-strong border-x border-x-pt-hairline/70 px-3.5 py-2 rounded-[5px] space-y-1.5">
        <div className="flex items-baseline justify-between gap-3">
          <strong className="truncate font-display text-sm text-pt-brass-bright" title={p.bossName}>{p.bossName}</strong>
          <span className="shrink-0 text-pt-ivory-bright"><span className="hidden sm:inline">{formatInteger(p.bossHp)} / {formatInteger(p.bossMaxHp)} · </span>{hp.toFixed(3)}%</span>
        </div>
        <div className="relative h-1.5 bg-pt-stone-hover rounded-[2px] overflow-hidden">
          <div className="absolute inset-y-0 bg-pt-brass-bright" style={{width: Math.min(100, p.bossTrailHp * 100 / p.bossMaxHp) + '%'}} />
          <div className="absolute inset-y-0 bg-pt-cinnabar" style={{width: hp + '%'}} />
        </div>
        <div className="flex justify-between gap-1 text-[11px] text-pt-ash">
          <span>{p.isShieldBroken ? 'Vỡ giáp · ' + Math.ceil(p.shieldBreakTimeLeft ?? 0) + 's' : 'Giáp vòm ' + armor + '%'}</span>
          <span>Lò {Math.round(p.serverFurnaceHeat ?? 0)}°C</span>
          <span>Đe {Math.round((p.serverAnvilHp ?? 0) * 100 / (p.serverAnvilMaxHp || 10000))}%</span>
          <span className="hidden sm:inline">Cống hiến {formatInteger(p.raidContributionScore ?? 0)}</span>
          <button className="pointer-events-auto enabled:cursor-pointer text-pt-brass-bright hover:text-pt-ivory-bright" onClick={p.onTriggerGlobalBurst} disabled={p.globalSynergyPct < 100 || p.globalBurstActive}>
            {p.globalBurstActive ? 'Cộng hưởng ×2' : p.globalSynergyPct >= 100 ? 'Kích hoạt ×2' : 'Hợp lực ' + Math.floor(p.globalSynergyPct) + '%'}
          </button>
        </div>
        <div className="flex items-center gap-2 text-pt-brass-bright pt-1 pt-hairline-t">
          <span>Mảnh #{(p.personalFractureCount ?? 0) + 1}</span>
          <div className="flex-1 bg-pt-stone-hover h-1.5 rounded-[2px] overflow-hidden"><div className="h-full bg-pt-brass" style={{width: (shard / max) * 100 + '%'}} /></div>
          <span className="text-pt-ivory">{formatInteger(shard)} / {formatInteger(max)}</span>
          {p.autoHammerUnlocked && <button onClick={p.onToggleAutoHammer} className="pointer-events-auto cursor-pointer underline decoration-pt-brass/60 underline-offset-2">
            {p.autoHammerActive ? formatInteger(p.autoForgeDps ?? 0) + ' DPS' : 'Bật tự rèn'}
          </button>}
        </div>
        {p.phaseCheckActive && <div className="text-pt-cinnabar-bright">Thử thách bốn phái · {p.phaseCheckTimeLeft}s</div>}
      </div>
      <div className="hidden xl:flex justify-end gap-1.5">
        <button className={btn} onClick={p.googleProfile ? p.onGoogleLogout : p.onGoogleLogin} title={p.googleProfile?.name}>{p.googleProfile ? 'Đăng xuất' : 'Đăng nhập'}</button>
        <button className={btn} onClick={p.onOpenGuide}>Chỉ dẫn</button>
        <button className={btn} onClick={p.onPause}>Tạm dừng</button>
        <button className={btn} onClick={p.onToggleRightPanel} aria-expanded={p.rightPanelOpen}>Lò rèn</button>
      </div>
    </header>
  );
}

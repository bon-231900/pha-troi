import React, { useState } from 'react';
import { Send, Lock } from 'lucide-react';
import {
  HAMMER_STANCES,
  StanceKey,
  CONTRIBUTION_TIERS,
  formatInteger,
  CELESTIAL_VAULTS,
  getCelestialVault,
  BLACKSMITH_GUILDS,
  getGuild,
} from '../game/rules';
import type { GuildStandingEntry } from '../game/serverSync';

export interface CombatLogEntry {
  id: number;
  timestamp: string;
  text: string;
  tone: 'gold' | 'cyan' | 'red' | 'neutral';
}

export interface ChatMessage {
  id: number;
  sender: string;
  realm: string;
  content: string;
  isPlayer?: boolean;
}

interface LeftTacticalPanelProps {
  activeStance: StanceKey;
  playerTotalDamage: number;
  playerTotalDamageBillions?: number;
  perfectCount: number;
  maxCombo: number;
  serverDps?: number;
  serverDpsBillions?: number;
  claimedMilestones?: string[];
  onClaimMilestone?: (tierId: string) => void;
  combatLogs: CombatLogEntry[];
  chatMessages: ChatMessage[];
  onSendChat: (msg: string) => void;
  // Phase 3 additions:
  currentVaultId?: number;
  onSelectVault?: (vaultId: number) => void;
  userGuildId?: string;
  onSelectGuild?: (guildId: string) => void;
  guildHearths?: Record<string, { level: number; exp: number }>;
  guildStandings?: GuildStandingEntry[];
  onDonateHearth?: (guildId: string, amount: number) => void;
  linhThach?: number;
  stanceWeave?: { previousStance: StanceKey; timeLeftSec: number } | null;
}

export const LeftTacticalPanel: React.FC<LeftTacticalPanelProps> = ({
  activeStance,
  playerTotalDamage,
  playerTotalDamageBillions,
  perfectCount,
  maxCombo,
  serverDps = 2000,
  serverDpsBillions: _serverDpsBillions,
  claimedMilestones = [],
  onClaimMilestone,
  combatLogs,
  chatMessages,
  onSendChat,
  currentVaultId = 1,
  onSelectVault,
  userGuildId = 'guild_thien_thai',
  onSelectGuild,
  guildHearths = {},
  guildStandings = [],
  onDonateHearth,
  linhThach = 0,
  stanceWeave,
}) => {
  const [activeTab, setActiveTab] = useState<'tactical' | 'guild' | 'vaults'>('tactical');
  const [inputText, setInputText] = useState('');
  const stanceInfo = HAMMER_STANCES[activeStance];

  // Resolve current guild & vault
  const currentGuild = getGuild(userGuildId);
  const currentVault = getCelestialVault(currentVaultId);
  const hearthState = guildHearths[userGuildId] || { level: 1, exp: 0 };
  const expNeeded = hearthState.level * 1000;
  const hearthProgressPct = Math.min(100, Math.max(0, (hearthState.exp / expNeeded) * 100));

  // Resolve total damage integer
  const currentDamage = Math.round(
    typeof playerTotalDamage === 'number'
      ? playerTotalDamage
      : (playerTotalDamageBillions || 0) * 1e9
  );

  // Next milestone calculation
  const nextTier =
    CONTRIBUTION_TIERS.find((t) => currentDamage < t.damageRequired) ||
    CONTRIBUTION_TIERS[CONTRIBUTION_TIERS.length - 1];
  const prevReq =
    CONTRIBUTION_TIERS.slice()
      .reverse()
      .find((t) => currentDamage >= t.damageRequired)?.damageRequired || 0;
  const progressPct = Math.min(
    100,
    Math.max(
      0,
      ((currentDamage - prevReq) / Math.max(1, nextTier.damageRequired - prevReq)) * 100
    )
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed) return;
    onSendChat(trimmed);
    setInputText('');
  };

  return <div className="fl-panel">
    <nav aria-label="Chiến cuộc">
      {(['tactical','guild','vaults'] as const).map((key,i) => <button key={key} aria-pressed={activeTab===key}
        onClick={() => setActiveTab(key)}>{['Thế Trận','Phường Rèn','Cửu Trọng Thiên'][i]}</button>)}
    </nav>
    <section key={activeTab} className="fl-page">
      {activeTab==='tactical' && <>
        <div className="fl-line"><h3>{currentVault.name}</h3><span className="fl-tag">{activeStance} · {stanceInfo.name}</span></div>
        <div className="fl-resources">
          {Object.entries({'Sát thương':currentDamage,'Hoàng Kim':perfectCount,'Chuỗi cao nhất':maxCombo,'DPS toàn lò':serverDps}).map(([k,v]) =>
            <div key={k}><small>{k}</small><b>{formatInteger(v)}</b></div>)}
        </div>
        {stanceWeave && <p>Kế thừa 50% uy lực {stanceWeave.previousStance} · {stanceWeave.timeLeftSec}s</p>}
        <div className="fl-line"><h3>Mốc cống hiến</h3><small>{currentDamage >= nextTier.damageRequired ? 'Đã đạt mọi mốc' : 'Còn '+formatInteger(nextTier.damageRequired-currentDamage)+' sát thương'}</small></div>
        <progress aria-label="Tiến độ cống hiến" value={currentDamage>=nextTier.damageRequired ? 100 : progressPct} max={100}/>
        {CONTRIBUTION_TIERS.map(t => {
          const claimed = claimedMilestones.includes(t.id);
          const ready = currentDamage>=t.damageRequired;
          return <article key={t.id} className={'fl-row fl-rule'+(!claimed && ready?' fl-current':'')}>
            <div className="grow"><h4>{t.title} · {formatInteger(t.damageRequired)}</h4><small>{t.perkDescription}</small></div>
            {claimed ? <span className="fl-ready">Đã nhận</span> : ready ?
              <button className="fl-buy" disabled={!onClaimMilestone} onClick={() => onClaimMilestone?.(t.id)}>Nhận thưởng</button> : <Lock size={14}/>}
          </article>;
        })}
        <h3>Nhật ký trận</h3>
        <div className="fl-feed" tabIndex={0}>{combatLogs.map(e =>
          <div key={e.id}><time>{e.timestamp}</time><span className={e.tone==='red'?'text-pt-cinnabar-bright':e.tone==='gold'?'text-pt-brass-bright':''}>{e.text}</span></div>)}</div>
        <h3>Trò chuyện</h3>
        <div className="fl-feed" aria-label="Tin nhắn gần đây" tabIndex={0}>{chatMessages.slice().reverse().map(msg =>
          <div key={msg.id}>
            {msg.id>1e12 && <time>{new Date(msg.id).toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'})}</time>}
            <span><b title={msg.realm}>{msg.sender}</b> · {msg.content}</span>
          </div>)}</div>
        <form onSubmit={handleSubmit} className="fl-row">
          <input aria-label="Tin nhắn" value={inputText} onChange={e => setInputText(e.target.value)} maxLength={140} placeholder="Nhắn cho đồng đội…"/>
          <button className="fl-buy" disabled={!inputText.trim()} aria-label="Gửi"><Send size={16}/></button>
        </form>
      </>}
      {activeTab==='guild' && <>
        <div className="fl-line"><h3>{currentGuild.name}</h3><b>{formatInteger(linhThach)} Tinh Thạch</b></div>
        <article className="fl-card">
          <div className="fl-line"><h4>Lò chung · Cấp {hearthState.level}</h4><small>{hearthState.exp} / {expNeeded}</small></div>
          <progress aria-label="Kinh nghiệm lò" value={hearthProgressPct} max={100}/>
          <p>{currentGuild.auraPerk}</p>
          <div className="fl-actions">{[50,200].map(n => <button key={n} disabled={!onDonateHearth || linhThach<n} onClick={() => onDonateHearth?.(userGuildId,n)}>Góp {n} Tinh Thạch</button>)}</div>
        </article>
        <h3>Đua công trạng 4 phường rèn</h3>
        {(() => {
          const standingMap = new Map(guildStandings.map((s) => [s.guildId, s]));
          const totalGuildDmg = guildStandings.reduce((acc, s) => acc + s.totalDamage, 0);
          const orderedGuilds = [...BLACKSMITH_GUILDS].sort((a, b) => {
            const da = standingMap.get(a.id)?.totalDamage ?? 0;
            const db = standingMap.get(b.id)?.totalDamage ?? 0;
            return db - da;
          });
          return orderedGuilds.map((g, idx) => {
            const liveStanding = standingMap.get(g.id);
            const dmg = liveStanding?.totalDamage ?? 0;
            const members = liveStanding?.memberCount ?? 0;
            const pct = totalGuildDmg > 0 ? Math.round((dmg / totalGuildDmg) * 100) : 0;
            return <article key={g.id} className={'fl-card'+(g.id===userGuildId?' fl-current':'')}>
              <div className="fl-line">
                <h4>#{idx + 1} · {g.name} · {g.preferredStance}</h4>
                <small>{members > 0 ? `${members} thợ · ${formatInteger(dmg)} DMG` : 'Chưa ghi công'}</small>
              </div>
              {totalGuildDmg > 0 && <progress aria-label={g.name} value={pct} max={100} />}
              <p>{g.motto}</p><small>{g.auraPerk}</small>
              {g.id===userGuildId ? <span className="fl-ready">Đang tham gia</span> : <button disabled={!onSelectGuild} onClick={() => onSelectGuild?.(g.id)}>Gia nhập</button>}
            </article>;
          });
        })()}
      </>}
      {activeTab==='vaults' && <>
        <div className="fl-line"><h3>Chọn tầng trời</h3><b>Tầng {currentVaultId} / {CELESTIAL_VAULTS.length}</b></div>
        {CELESTIAL_VAULTS.map(v => <article key={v.id} className={'fl-card'+(v.id===currentVaultId?' fl-current':'')}>
          <div className="fl-row"><b>0{v.id}</b><div className="grow"><h4>{v.name}</h4><small>{v.bossName} · {v.recommendedPlayers.split(' (')[0]}</small></div>
            {v.id===currentVaultId ? <span className="fl-ready">Đang rèn</span> :
              <button disabled={!onSelectVault} onClick={() => onSelectVault?.(v.id)}>Chọn tầng</button>}
          </div>
          <details><summary>{formatInteger(v.maxHp)} HP · Giáp {v.damageReductionPct}% · {v.wipeMechanicName}</summary>
            <p>{v.wipeMechanicDesc}</p><small>Phá giáp {v.armorBreakMaxPoints} điểm · Hồi {v.armorRegenPerSec}/s · Nóng chảy {v.meltingThreshold}°C</small>
            <p>{v.loreSummary}</p>
          </details>
        </article>)}
      </>}
    </section>
  </div>;
};

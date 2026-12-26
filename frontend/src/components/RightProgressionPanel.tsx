import React, { useState } from 'react';
import {
  ForgeUpgrade,
  SpiritNode,
  EquipmentItem,
  EquipmentSlotKey,
  ItemRarity,
  SLOT_INFO,
  getUpgradeCost,
  calculateForgeDamage,
  getItemRarityMeta,
  getSalvageYield,
  calculateArsenalBonuses,
  checkForgeEquilibrium,
  ForgerRank,
  FORGER_RANKS,
  StanceSkillNode,
  canUnlockStanceSkill,
  StanceKey,
  HAMMER_STANCES,
  formatInteger,
  QuenchType,
  QUENCH_OPTIONS,
  PlayerClassMeta,
  RuneGem,
  RuneType,
  getTemperCost,
  getAscensionCost,
  getUnlockedSockets,
  INITIAL_EQUIPPED_SLOTS,
  formatItemDisplayStat,
  AutoForgeSettings,
  AutoForgeSnapshot,
  AUTO_FORGE_UNLOCK_LEVELS,
  getTotalForgeLevel,
  SUBCLASS_UNLOCK_FORGE_LEVEL,
  type SubClassChoice,
} from '../game/rules';

import {
  STAT_SIGIL_ASSETS,
  getRelicArt,
  getRuneArt,
  RUNE_ART_BY_TYPE,
} from '../game/arsenalArtAssets';
export interface LeaderboardEntry {
  id: string;
  name: string;
  sect: string;
  damage: number; // Integer DMG
  damageBillions?: number; // legacy fallback
  isPlayer?: boolean;
}

interface RightProgressionPanelProps {
  openUpgrades?: boolean;
  rankingPending?: boolean;
  equippedItems: Record<EquipmentSlotKey, EquipmentItem | null>;
  inventory: EquipmentItem[];
  upgrades: ForgeUpgrade[];
  spiritNodes?: SpiritNode[];
  stanceSkills: StanceSkillNode[];
  forgerRank: ForgerRank;
  playerTotalDamage: number;
  burnStacks?: number;
  linhThach: number;
  tinhHoa: number;
  ironDust?: number;
  celestialStars?: number;
  anvilPityCount?: number;
  raidPityCount?: number;
  tier2Unlocked?: boolean;
  leaderboard: LeaderboardEntry[];
  mobileDrawerOpen: boolean;
  onCloseMobileDrawer: () => void;
  onBuyUpgrade: (upgradeId: string) => void;
  onUnlockSpiritNode?: (nodeId: string) => void;
  onUnlockStanceSkill: (skillId: string) => void;
  onEquipItem: (item: EquipmentItem) => void;
  onUnequipItem: (slotKey: EquipmentSlotKey) => void;
  onSalvageItem: (item: EquipmentItem) => void;
  onQuickSalvage: (rarities: ItemRarity[]) => void;
  onQuenchItem?: (itemId: string, quenchType: QuenchType) => void;
  onAscendItem?: (item: EquipmentItem) => void;
  autoSalvageTiers?: { tierE: boolean; tierD: boolean; tierC: boolean };
  onToggleAutoSalvage?: (tierKey: 'tierE' | 'tierD' | 'tierC') => void;
  playerClass?: PlayerClassMeta;
  subClassChoice?: SubClassChoice | null;
  onSelectSubClass?: (choice: SubClassChoice) => void;
  runePouch?: RuneGem[];
  onTemperEquipment?: (slotKey: EquipmentSlotKey) => void;
  onAscendEquipment?: (slotKey: EquipmentSlotKey) => void;
  onSocketGem?: (slotKey: EquipmentSlotKey, socketIndex: number, gemId: string) => void;
  onUnsocketGem?: (slotKey: EquipmentSlotKey, socketIndex: number) => void;
  autoForgeSettings?: AutoForgeSettings;
  autoForgeSnapshot?: AutoForgeSnapshot;
  onToggleAutoForge?: (key: keyof AutoForgeSettings) => void;
}

type Props = RightProgressionPanelProps;
const slots = Object.keys(INITIAL_EQUIPPED_SLOTS) as EquipmentSlotKey[];
const runeNames = { all: 'Tất cả', thunder: 'Lôi', fire: 'Hỏa', gravity: 'Sơn', mystic: 'Huyền', fortune: 'Mệnh' };
const tabs = ['Kho Khí', 'Lò Rèn', 'Kỹ Pháp', 'Bảng Vàng'];
const socketCount = (item: EquipmentItem) => item.unlockedSockets ?? getUnlockedSockets(item.rarity);
const price = (n: number) => n.toLocaleString('vi-VN');
const compact = new Intl.NumberFormat('vi-VN',{notation:'compact', maximumFractionDigits:1});

function Bag({p}: {p: Props}) {
  const [pending, setPending] = useState<string>();
  const tiers = {tierE: ['common','tier_e'], tierD: ['uncommon','tier_d'], tierC: ['rare','tier_c']} as const;
  return <details className="fl-card fl-bag">
    <summary>Trang bị rời ({p.inventory.length}) · Phân giải</summary>
    {p.inventory.map(it => {
      const yieldItems = getSalvageYield(it);
      const locked = it.sockets?.some(Boolean);
      const confirm = pending === it.id;
      const reward = [
        yieldItems.ironDust + ' Mạt Sắt',
        yieldItems.linhThach && yieldItems.linhThach + ' Tinh Thạch',
        yieldItems.tinhHoa && yieldItems.tinhHoa + ' Hỏa Tủy',
        yieldItems.celestialStar && yieldItems.celestialStar + ' Tinh Vẫn',
      ].filter(Boolean).join(' · ');
      return <div className="fl-row" key={it.id}>
        <img width={40} src={getRelicArt(it.slotKey,it.rarity).primary} alt="" />
        <div className="grow">{it.name}
          <small>{confirm ? reward : formatItemDisplayStat(it).displayValue}</small>
          {locked && <small>Tháo đá trước khi phân giải</small>}
        </div>
        {confirm ? <>
          <button onClick={() => setPending(undefined)}>Hủy</button>
          <button className="fl-buy" onClick={() => {p.onSalvageItem(it); setPending(undefined);}}>Xác nhận</button>
        </> : <>
          <button onClick={() => p.onEquipItem(it)}>Trang bị</button>
          <button disabled={locked} onClick={() => setPending(it.id)}>Phân giải</button>
        </>}
      </div>;
    })}
    {p.onToggleAutoSalvage && <p>Tùy chọn phân giải tự động</p>}
    {(Object.keys(tiers) as (keyof typeof tiers)[]).map(k => {
      const matches = p.inventory.filter(it => tiers[k].some(r => it.rarity === r));
      return <div key={k} className="fl-line">
        {p.onToggleAutoSalvage && <label><input type="checkbox" checked={!!p.autoSalvageTiers?.[k]} onChange={() => p.onToggleAutoSalvage?.(k)} /> {getItemRarityMeta(tiers[k][0]).subName}</label>}
        {matches.length > 0 && <button disabled={matches.some(it => it.sockets?.some(Boolean))} onClick={() => {
          if (window.confirm('Phân giải ' + matches.length + ' món hạng ' + k.at(-1) + '?')) p.onQuickSalvage([...tiers[k]]);
        }}>Phân giải {matches.length} món</button>}
      </div>;
    })}
  </details>;
}

function Arsenal({p}: {p: Props}) {
  const [key,select] = useState<EquipmentSlotKey>('hammer');
  const [filter,setFilter] = useState<RuneType | 'all'>('all');
  const [quench,showQuench] = useState(false);
  const stats = calculateArsenalBonuses(p.equippedItems,p.upgrades).coreStats;
  const balance = checkForgeEquilibrium(p.upgrades,p.upgrades[0]?.id);
  const item = p.equippedItems[key];
  const count = item ? socketCount(item) : 0;
  const sockets = Array.from({length:count},(_,i) => item?.sockets?.[i] ?? null);
  const empty = sockets.indexOf(null);
  const pouch = (p.runePouch ?? []).filter(g => g && RUNE_ART_BY_TYPE[g.type]);
  const gems = pouch.filter(g => filter === 'all' || filter === g.type);
  const dust = p.ironDust ?? 0;
  const cost = item && getTemperCost(item);
  const asc = item && getAscensionCost(item);
  const meta = item && getItemRarityMeta(item.rarity);
  return <>
    <div className="fl-stats">
      {(Object.keys(STAT_SIGIL_ASSETS) as (keyof typeof STAT_SIGIL_ASSETS)[]).map(k => {
        const s = STAT_SIGIL_ASSETS[k];
        return <div key={k} title={s.desc}><img src={s.url} alt=""/><b>{stats[k]}</b><small>{s.label}</small></div>;
      })}
    </div>
    <div className="fl-line"><h3>Bản Mệnh Thần Khí</h3>
      <span className="fl-tag" title="Chênh lệch cấp lò tối đa là 15">Cân bằng lò · {balance.maxLevel-balance.minLevel}/15</span>
    </div>
    <div className="fl-slots">{slots.map(slot => {
      const it = p.equippedItems[slot];
      const edge = it && getItemRarityMeta(it.rarity);
      return <button key={slot} aria-pressed={key===slot} aria-label={SLOT_INFO[slot].name}
        style={{borderLeftColor:edge?.hex}} onClick={() => {select(slot); showQuench(false);}}>
        {it && edge ? <>
          <strong style={{color:edge.hex}}>{edge.tier}</strong>
          <span className="fl-lv">Lv.{it.level || 1}/20</span>
          <img src={getRelicArt(slot,it.rarity).primary} alt=""/>
          <span className="fl-dots" aria-label={socketCount(it)+' ô khảm đã mở'}>
            {[0,1,2,3].map(i => {
              const gem = it.sockets?.[i];
              const locked = i >= socketCount(it);
              return <i key={i} className={locked?'locked':''} title={locked?'Chưa mở':gem?.name || 'Ô trống'}
                style={gem ? {background:RUNE_ART_BY_TYPE[gem.type]?.elementVfxColor} : undefined}/>;
            })}
          </span>
        </> : SLOT_INFO[slot].name}
      </button>;
    })}</div>
    {item && meta && cost && <article className="fl-card fl-detail">
      <div className="fl-line"><h3>{item.baseName || item.name}</h3><b style={{color:meta.hex}}>{meta.subName}</b></div>
      <p><b>{formatItemDisplayStat(item,key).displayValue}</b>
        {[...(item.prefixes ?? []),...(item.suffixes ?? [])].map(a => <span key={a.id}> · {a.name} {a.label}</span>)}
        {item.quench && <span> · {QUENCH_OPTIONS.find(q => q.type===item.quench)?.name}</span>}
      </p>
      <div className="fl-actions">
        {(item.level || 1)<20 ?
          <button className="fl-buy" disabled={!p.onTemperEquipment || dust<cost.ironDust || p.linhThach<cost.linhThach}
            onClick={() => p.onTemperEquipment?.(key)}>Tôi Luyện<small>{price(cost.linhThach)} Tinh Thạch · {price(cost.ironDust)} Mạt Sắt</small></button>
          : asc ? <button className="fl-buy" disabled={!p.onAscendEquipment || dust<asc.ironDust || p.tinhHoa<asc.tinhHoa || (p.celestialStars ?? 0)<asc.celestialStars}
            onClick={() => p.onAscendEquipment?.(key)}>Đột Phá · {getItemRarityMeta(asc.targetTier).subName}
            <small>{price(asc.ironDust)} Mạt Sắt · {asc.tinhHoa} Hỏa Tủy{asc.celestialStars > 0 && ' · '+asc.celestialStars+' Tinh Vẫn'}</small></button>
          : <b>Đã đạt bậc tối đa</b>}
        {p.onQuenchItem && <button aria-expanded={quench} onClick={() => showQuench(!quench)}>Tôi Nước {quench?'−':'+'}</button>}
      </div>
      {quench && QUENCH_OPTIONS.map(q => <button key={q.type} className="fl-choice"
        disabled={item.quench===q.type || p.linhThach<q.costLinhThach || p.tinhHoa<q.costTinhHoa}
        onClick={() => {p.onQuenchItem?.(item.id,q.type); showQuench(false);}}>
        {q.name} · {item.quench===q.type?'Đã tôi':q.costLinhThach+' Tinh Thạch · '+q.costTinhHoa+' Hỏa Tủy'}
        <small>{q.bonusDesc}</small></button>)}
      {!!count && <div className="fl-sockets">
        {sockets.map((g,i) => g ? <button key={i} title={g.name+' · Tháo khỏi trang bị'} aria-label={'Tháo '+g.name}
          disabled={!p.onUnsocketGem} onClick={() => p.onUnsocketGem?.(key,i)}>
          <img width={26} alt="" src={getRuneArt(g.type)}/>×</button> : <span key={i}>＋</span>)}
        <small>{empty>=0?'Chọn đá trong túi':'Đã đầy'}{sockets.some(Boolean) && ' · Nhấn × để tháo'}</small>
      </div>}
    </article>}
    <div className="fl-line"><h3>Túi Phù Thạch · {pouch.length}</h3>{!count && <small>Đột phá để mở ô khảm</small>}</div>
    <div className="fl-filters">{(Object.keys(runeNames) as (keyof typeof runeNames)[]).map(k =>
      <button key={k} aria-pressed={filter===k} onClick={() => setFilter(k)}>{runeNames[k]}</button>)}</div>
    {gems.length ? <div className="fl-gems">{gems.map(g =>
      <button key={g.id} disabled={!p.onSocketGem || empty<0} title={[g.name,g.statLabel,g.specialPerk].filter(Boolean).join(' · ')}
        aria-label={'Khảm '+g.name} onClick={() => p.onSocketGem?.(key,empty,g.id)}>
        <img src={getRuneArt(g.type)} alt=""/><small>+{g.value}{g.statKey.endsWith('Pct')?'%':''} {g.statLabel}</small>
      </button>)}</div> : <p className="fl-empty">{filter==='all'?'Chưa có phù thạch trong túi.':'Chưa có phù thạch hệ '+runeNames[filter]+'.'}</p>}
    {(!!p.inventory.length || p.onToggleAutoSalvage) && <Bag p={p}/>}
  </>;
}

function delta({id,level}: ForgeUpgrade) {
  switch (id) {
    case 'celestial_hammer_core': return '+'+(calculateForgeDamage(level+1)-calculateForgeDamage(level))+' sát thương/nhát';
    case 'thunder_quench_oil': return '+1 sát thương/nhát';
    case 'nine_heavens_bellows': return '+4% tốc độ tích nhiệt';
    case 'ancient_anvil_rune': return level%4===3 ? '+1 Tinh Thạch · +1% phá giáp'
      : level%2===1 ? '+1 Tinh Thạch' : 'Thêm 1 Tinh Thạch ở cấp '+(level+2);
  }
}

const toggles = [
  ['autoKeepHeat', 'Giữ nhiệt', AUTO_FORGE_UNLOCK_LEVELS.KEEP_HEAT],
  ['autoHammer', 'Khôi lỗi nện búa', AUTO_FORGE_UNLOCK_LEVELS.AUTO_HAMMER],
  ['autoCastSkills', 'Tự dùng kỹ pháp', AUTO_FORGE_UNLOCK_LEVELS.AUTO_SKILLS],
] as const;

function Forge({p}: {p: Props}) {
  const total = getTotalForgeLevel(p.upgrades);
  return <>
    <div className="fl-line"><h3>Nâng cấp lò</h3><span className="fl-tag">Tổng cấp · {total}</span></div>
    {p.upgrades.map(up => {
      const cost = getUpgradeCost(up);
      const max = up.level>=up.maxLevel;
      const eq = checkForgeEquilibrium(p.upgrades,up.id);
      return <article key={up.id} className="fl-card">
        <div className="fl-row">
          <div className="grow"><h4>{up.name}</h4>
            <small>Cấp {up.level}/{up.maxLevel} · {max?'Đã tối đa':!eq.allowed?'Nâng các mục khác để cân bằng lò':delta(up)}</small></div>
          <button className="fl-buy" aria-label={'Nâng '+up.name} disabled={max || !eq.allowed || p.linhThach<cost}
            onClick={() => p.onBuyUpgrade(up.id)}>{max?'Tối đa':price(cost)+' TT'}</button>
        </div>
        <progress aria-label={up.name} value={up.level} max={up.maxLevel}/>
      </article>;
    })}
    <div className="fl-line"><h3>Rèn tự động</h3><b>{price(Math.round(p.autoForgeSnapshot?.dps || 0))} sát thương/giây</b></div>
    {toggles.map(([k,name,level]) => {
      const ready = total>=level;
      const enabled = ready && !!p.autoForgeSettings?.[k];
      return <div className="fl-row fl-rule" key={k}>
        <span className="fl-tag">Lv.{level}</span><h4 className="grow">{name}</h4>
        <button role="switch" aria-label={name} aria-checked={enabled} disabled={!ready || !p.onToggleAutoForge}
          onClick={() => p.onToggleAutoForge?.(k)}>{!ready?'Chưa mở':enabled?'Đang bật':'Đã tắt'}</button>
      </div>;
    })}
  </>;
}

function Skills({p}: {p: Props}) {
  const [stance,setStance] = useState<StanceKey>('Q');
  const next = FORGER_RANKS.find(rank => rank.tier>p.forgerRank.tier);
  const totalForge = getTotalForgeLevel(p.upgrades);
  const subUnlocked = totalForge >= SUBCLASS_UNLOCK_FORGE_LEVEL;
  return <>
    <div className="fl-line"><h3>{p.forgerRank.title.split(' (')[0]}</h3><small>{next ? formatInteger(next.damageRequired)+' sát thương để lên bậc' : 'Bậc tối đa'}</small></div>
    {p.playerClass && <>
      <div className="fl-line">
        <h3>Chuyển chức · {p.playerClass.name}</h3>
        <span className="fl-tag">{subUnlocked ? (p.subClassChoice ? 'Đã kích hoạt' : 'Sẵn sàng') : `Mở ở cấp lò ${SUBCLASS_UNLOCK_FORGE_LEVEL}`}</span>
      </div>
      <div className="grid grid-cols-1 gap-2">
        {(['a', 'b'] as const).map((branch) => {
          const meta = p.playerClass!.subClasses[branch];
          const active = p.subClassChoice === branch;
          return <article key={branch} className={'fl-card' + (active ? ' fl-current' : '')}>
            <div className="fl-row">
              <div className="grow">
                <h4>{meta.name}</h4>
                <small>{meta.focus}</small>
              </div>
              {active ? <span className="fl-ready">Đang dùng</span> :
                <button className="fl-buy" disabled={!subUnlocked || !p.onSelectSubClass} onClick={() => p.onSelectSubClass?.(branch)}>
                  {subUnlocked ? 'Chọn nhánh' : `Cấp ${SUBCLASS_UNLOCK_FORGE_LEVEL}`}
                </button>}
            </div>
            <p>{meta.desc}</p>
          </article>;
        })}
      </div>
    </>}
    <div className="fl-filters">{(['Q','W','E','R'] as const).map(k =>
      <button key={k} aria-pressed={stance===k} onClick={() => setStance(k)}>{k}<small>{HAMMER_STANCES[k].name}</small></button>)}</div>
    {p.stanceSkills.filter(node => node.stance===stance).map(node => {
      const can = canUnlockStanceSkill(node.id,p.stanceSkills,p.tinhHoa,p.forgerRank.tier);
      const parent = p.stanceSkills.find(n => n.id===node.requires);
      return <article key={node.id} className="fl-card">
        <div className="fl-row"><b>0{node.tier}</b><h4 className="grow">{node.name.split(' (')[0]}</h4>
          {node.unlocked ? <span className="fl-ready">Đã học</span> :
            <button className="fl-buy" disabled={!can} onClick={() => p.onUnlockStanceSkill(node.id)}>{node.costTinhHoa} Hỏa Tủy</button>}
        </div>
        <p>{node.description}</p>
        {!node.unlocked && parent && !parent.unlocked && <small>Cần học {parent.name}</small>}
        {node.tier>=4 && p.forgerRank.tier<3 && <small>Cần thợ rèn bậc 3</small>}
      </article>;
    })}
  </>;
}

export const RightProgressionPanel: React.FC<RightProgressionPanelProps> = (p) => {
  const [tab,setTab] = useState(p.openUpgrades ? 1 : 0);
  const resources = {'Tinh Thạch':p.linhThach, 'Mạt Sắt':p.ironDust ?? 0, 'Hỏa Tủy':p.tinhHoa, 'Tinh Vẫn':p.celestialStars ?? 0};
  return <div className="fl-panel">
    <div className="fl-resources">{Object.entries(resources).map(([name,n]) =>
      <div key={name}><small>{name}</small><b title={price(n)}>{n>=10000000 ? compact.format(n) : price(n)}</b></div>)}</div>
    <nav aria-label="Lò rèn">{tabs.map((label,i) =>
      <button key={label} aria-pressed={tab===i} onClick={() => setTab(i)}>{label}</button>)}</nav>
    <section key={tab} className="fl-page" aria-label={tabs[tab]}>
      {tab===0 ? <Arsenal p={p}/> : tab===1 ? <Forge p={p}/> : tab===2 ? <Skills p={p}/> :
        <>
          <div className="fl-line"><h3>Xếp hạng thợ rèn</h3><small>Tổng sát thương</small></div>
          {p.leaderboard.map((row,i) => <div key={row.id} className={'fl-row fl-rule'+(row.isPlayer?' fl-current':'')}>
            <b>{String(i+1).padStart(2,'0')}</b><div className="grow"><h4>{row.name}{row.isPlayer?' · Bạn':''}</h4><small>{row.sect}</small></div>
            <b>{price(row.damage ?? Math.round((row.damageBillions || 0)*1e9))}</b>
          </div>)}
          {!p.leaderboard.length && <p>{p.rankingPending ? 'Đang tải bảng xếp hạng…' : 'Chưa có dữ liệu xếp hạng.'}</p>}
        </>}
    </section>
  </div>;
};

export default RightProgressionPanel;

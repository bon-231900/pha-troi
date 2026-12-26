import React, { useEffect } from 'react';
import {
  EquipmentItem,
  getItemRarityMeta,
  RuneGem,
} from '../game/rules';
import { X } from 'lucide-react';

export interface LootToastItem {
  id: string;
  type: 'drop' | 'salvage' | 'full' | 'gem' | 'tinhHoa';
  item?: EquipmentItem;
  gem?: RuneGem;
  dustAmount?: number;
  tinhHoaAmount?: number;
  salvageYield?: { ironDust: number; linhThach: number; tinhHoa?: number };
  timestamp: number;
}

interface LootNotificationFeedProps {
  notifications: LootToastItem[];
  onDismiss: (id: string) => void;
  onOpenInventory: () => void;
}

import { RUNE_ART_BY_TYPE, getRelicArt, getRuneArt } from '../game/arsenalArtAssets';

const lifetime = 4600;

function LootCard({toast,onDismiss,onOpenInventory}: Omit<LootNotificationFeedProps,'notifications'> & {toast: LootToastItem}) {
  const {item,gem,type,id,timestamp,salvageYield:reward} = toast;
  const elapsed = React.useRef(Math.max(0,Date.now()-timestamp));
  useEffect(() => {
    const timer = window.setTimeout(() => onDismiss(id),Math.max(0,timestamp+lifetime-Date.now()));
    return () => window.clearTimeout(timer);
  },[id,timestamp,onDismiss]);
  const rarity = item && getItemRarityMeta(item.rarity);
  const rune = gem && RUNE_ART_BY_TYPE[gem.type];
  const art = rune?.url ?? (item ? getRelicArt(item.slotKey,item.rarity).primary :
    type==='tinhHoa' ? getRuneArt('fire') : getRelicArt('anvil','common').primary);
  const title = gem?.name || item?.name || (type==='tinhHoa' ? '+'+(toast.tinhHoaAmount ?? 1)+' Hỏa Tủy' : 'Kho đã đầy');
  const detail = type==='full' ? 'Kho đã đầy · Mở kho' : type==='salvage'
    ? ['Phân giải','+'+(reward?.ironDust ?? toast.dustAmount ?? 0)+' Mạt Sắt',reward?.linhThach && '+'+reward.linhThach+' TT',reward?.tinhHoa && '+'+reward.tinhHoa+' Hỏa Tủy'].filter(Boolean).join(' · ')
    : gem ? 'Phù thạch · +'+gem.value+' '+gem.statLabel : rarity ? item?.slotName+' · '+rarity.subName : 'Nguyên liệu rèn';
  return <article className="fl-toast" data-type={type}
    style={{'--edge':rarity?.hex ?? rune?.elementVfxColor ?? 'var(--pt-cinnabar)'} as React.CSSProperties}>
    <button className="fl-open" onClick={() => {onOpenInventory(); onDismiss(id);}} title="Mở Kho Khí">
      <img src={art} alt=""/><span><strong>{title}</strong><small>{detail}</small></span>
    </button>
    <button aria-label="Bỏ qua" onClick={() => onDismiss(id)}><X size={15}/></button>
    <i style={{animationDuration:lifetime+'ms', animationDelay:-elapsed.current+'ms'}}/>
  </article>;
}

export const LootNotificationFeed: React.FC<LootNotificationFeedProps> = ({notifications,...actions}) =>
  <div className="fl-notices" aria-live="polite">
    {notifications.map(t => <LootCard key={t.id} toast={t} {...actions}/>)}
  </div>;

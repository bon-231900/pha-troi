// ==============================================================================
// DỰ ÁN WEBGAME "PHÁ TRỜI" - THE CELESTIAL FORGE (phatroi.com)
// HỆ THỐNG ASSET ART CHO LÒ RÈN, BẢN MỆNH THẦN KHÍ & PHÙ THẠCH (ARSENAL)
// ==============================================================================

import type { EquipmentSlotKey, ItemRarity, RuneType } from './rules';

const base = import.meta.env?.BASE_URL || './';

/**
 * 6 Lục Đại Bản Mệnh Thần Khí (Vĩnh Cửu)
 */
export const RELIC_ART_ASSETS: Record<EquipmentSlotKey, { primary: string; fallback: string; title: string }> = {
  hammer: {
    primary: base + 'assets/art/items/item_hammer_celestial.webp',
    fallback: base + 'assets/art/items/item_hammer.webp',
    title: 'Khai Thiên Thần Chùy',
  },
  anvil: {
    primary: base + 'assets/art/items/item_anvil_primordial.webp',
    fallback: base + 'assets/art/items/item_anvil.webp',
    title: 'Vạn Cổ Thần Đe',
  },
  bellows: {
    primary: base + 'assets/art/items/item_bellows_samadhi.webp',
    fallback: base + 'assets/art/items/item_bellows.webp',
    title: 'Tam Muội Hỏa Lò',
  },
  gauntlets: {
    primary: base + 'assets/art/items/item_gauntlets_dragonscale.webp',
    fallback: base + 'assets/art/items/item_gauntlets.webp',
    title: 'Long Lân Rèn Thủ',
  },
  apron: {
    primary: base + 'assets/art/items/item_apron_celestial_mail.webp',
    fallback: base + 'assets/art/items/item_apron.webp',
    title: 'Tinh Thần Thiết Hộ',
  },
  relic: {
    primary: base + 'assets/art/items/item_relic_bagua_core.webp',
    fallback: base + 'assets/art/items/item_relic.webp',
    title: 'Định Thiên Linh Bảo',
  },
};

/**
 * Ngũ Đại Phù Thạch Thượng Cổ (5 Elemental Rune Gems)
 */
export const RUNE_ART_BY_TYPE: Record<RuneType, { url: string; elementVfxColor: string; name: string }> = {
  thunder: {
    url: base + 'assets/art/runes/gem_rune_thunder.webp',
    elementVfxColor: '#f0cf88',
    name: 'Lôi Quang Phù Thạch',
  },
  fire: {
    url: base + 'assets/art/runes/gem_rune_fire.webp',
    elementVfxColor: '#da5f4b',
    name: 'Địa Hỏa Tinh Thạch',
  },
  gravity: {
    url: base + 'assets/art/runes/gem_rune_gravity.webp',
    elementVfxColor: '#b49a76',
    name: 'Thái Sơn Trọng Thạch',
  },
  mystic: {
    url: base + 'assets/art/runes/gem_rune_mystic.webp',
    elementVfxColor: '#65ab8e',
    name: 'Huyền Chung Bích Ngọc',
  },
  fortune: {
    url: base + 'assets/art/runes/gem_rune_fortune.webp',
    elementVfxColor: '#e3bc70',
    name: 'Thiên Mệnh Thần Tinh',
  },
};

/**
 * Ngũ Đại Thuộc Tính Rèn (5 Stat Sigils/Emblems)
 */
export const STAT_SIGIL_ASSETS: Record<'str' | 'dex' | 'int' | 'pen' | 'spi', { url: string; label: string; color: string; desc: string }> = {
  str: {
    url: base + 'assets/art/sigils/sigil_stat_str.webp',
    label: 'Sức Mạnh',
    color: '#d88466',
    desc: 'Tăng sát thương vật lý gõ búa cơ bản',
  },
  dex: {
    url: base + 'assets/art/sigils/sigil_stat_agi.webp',
    label: 'Khéo Léo',
    color: '#65ab8e',
    desc: 'Mở rộng cửa sổ Hoàng Kim & Tốc độ ra đòn',
  },
  int: {
    url: base + 'assets/art/sigils/sigil_stat_int.webp',
    label: 'Trí Tuệ',
    color: '#decdaa',
    desc: 'Tăng sát thương kỹ pháp Q/W/E/R & Hiệu lực nguyên tố',
  },
  pen: {
    url: base + 'assets/art/sigils/sigil_stat_pen.webp',
    label: 'Xuyên Giáp',
    color: '#c8a25a',
    desc: 'Bào mòn khiên Vòm Trời nhanh gấp bội',
  },
  spi: {
    url: base + 'assets/art/sigils/sigil_stat_spr.webp',
    label: 'Tâm Thần',
    color: '#b49a76',
    desc: 'Kéo dài thời gian Bạo Phát Overdrive & Tỉ lệ rớt ngọc',
  },
};

export function getRelicArt(slotKey: EquipmentSlotKey, rarity?: ItemRarity): { primary: string; fallback: string; title: string } {
  const art = RELIC_ART_ASSETS[slotKey];
  if (art && rarity && !['epic', 'legendary', 'mythic', 'tier_b', 'tier_a', 'tier_s'].includes(rarity)) {
    return { ...art, primary: art.fallback };
  }
  return art || {
    primary: base + 'assets/art/items/item_hammer.webp',
    fallback: base + 'assets/art/items/item_hammer.webp',
    title: 'Thần Khí',
  };
}

export function getRuneArt(type: RuneType): string {
  return RUNE_ART_BY_TYPE[type]?.url || base + 'assets/art/runes/gem_rune_thunder.webp';
}


import type { StanceKey } from '../game/rules';
import type { WeaponTierKey } from '../game/modularCutout';

export interface RemotePeerStrikePayload {
  peerId: string;
  name: string;
  slotIndex: number;
  stance: StanceKey;
  damage: number;
  isGolden: boolean;
  isCrit?: boolean;
}

export interface RemotePeerInfo {
  peerId: string;
  name: string;
  guildId?: string;
  stance: StanceKey;
  slotIndex: number;
}

export interface CommunityPanoramicForgeCanvasHandle {
  triggerHeroStrike: (forceGolden?: boolean) => void;
  triggerThunderStorm: (count?: number, power?: number) => void;
  triggerPeerWave: () => void;
  triggerRemotePeerStrike: (payload: RemotePeerStrikePayload) => void;
  updateRemotePeers: (peers: RemotePeerInfo[]) => void;
  spawnCombatNumber: (
    damage: number,
    grade: 'NORMAL' | 'GREAT' | 'PERFECT' | 'GLANCING',
    multiplier: number,
    isCrit: boolean,
    isGolden: boolean,
    stanceKey: StanceKey
  ) => void;
  spawnCombatText: (
    text: string,
    subtext: string,
    color: string,
    glowColor: string,
    isGolden: boolean
  ) => void;
  triggerAutoForgeStrike: (damage: number) => void;
  reset: () => void;
}

export interface CommunityPanoramicForgeCanvasProps {
  bossHp: number;
  bossMaxHp: number;
  activeStance: StanceKey;
  gameState: 'title' | 'character_select' | 'playing' | 'paused' | 'gameover';
  playerName?: string;
  onHeroStrikeAction?: (forceGolden: boolean) => void;
  onPeerAutonomousDamage?: (damageAmount: number) => void;
  className?: string;
  equippedSkinId?: string;
  weaponTier?: WeaponTierKey;
  autoForgeGolemActive?: boolean;
}

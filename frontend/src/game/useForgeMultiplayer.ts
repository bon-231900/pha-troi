import { useEffect, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import type { ChatMessage, CombatLogEntry } from '../components/LeftTacticalPanel';
import type { CommunityPanoramicForgeCanvasHandle } from '../components/stageTypes';
import { soundEngine } from './audio';
import { MultiplayerClient } from './multiplayer';
import {
  RealtimeRoomClient,
  type PeerPresence,
  type WorldStateSyncMessage,
} from './realtimeRoom';
import { getGuild, type StanceKey } from './rules';

export interface UseForgeMultiplayerOptions {
  currentVaultId: number;
  activeStance: StanceKey;
  userGuildId: string;
  activeStanceRef: MutableRefObject<StanceKey>;
  userGuildIdRef: MutableRefObject<string>;
  latestWorldStateRef: MutableRefObject<WorldStateSyncMessage>;
  hasReceivedInitialSyncRef: MutableRefObject<boolean>;
  canvasHandleRef: MutableRefObject<CommunityPanoramicForgeCanvasHandle | null>;
  mpClientRef: MutableRefObject<MultiplayerClient | null>;
  realtimeRoomRef: MutableRefObject<RealtimeRoomClient | null>;
  appendCombatLog: (text: string, tone?: CombatLogEntry['tone']) => void;
  setIsOffline: Dispatch<SetStateAction<boolean>>;
  setActiveForgersCount: Dispatch<SetStateAction<number>>;
  setGlobalCountdownSec: Dispatch<SetStateAction<number>>;
  setGlobalSynergyPct: Dispatch<SetStateAction<number>>;
  setGlobalBurstActive: Dispatch<SetStateAction<boolean>>;
  setBossHp: Dispatch<SetStateAction<number>>;
  setBossTrailHp: Dispatch<SetStateAction<number>>;
  setChatMessages: Dispatch<SetStateAction<ChatMessage[]>>;
  setOnlinePeers: Dispatch<SetStateAction<PeerPresence[]>>;
  setCurrentVaultId: Dispatch<SetStateAction<number>>;
  setServerFurnaceHeat: Dispatch<SetStateAction<number>>;
  setServerAnvilHp: Dispatch<SetStateAction<number>>;
  setActiveArmorBreakPoints: Dispatch<SetStateAction<number>>;
  setIsShieldBroken: Dispatch<SetStateAction<boolean>>;
  setShieldBreakTimeLeft: Dispatch<SetStateAction<number>>;
}

/**
 * Manages MultiplayerClient + RealtimeRoomClient (WebRTC / Nostr P2P + BroadcastChannel)
 * lifecycle, peer strike/chat fan-in, and world state synchronization across tabs/peers.
 */
export function useForgeMultiplayer({
  currentVaultId,
  activeStance,
  userGuildId,
  activeStanceRef,
  userGuildIdRef,
  latestWorldStateRef,
  hasReceivedInitialSyncRef,
  canvasHandleRef,
  mpClientRef,
  realtimeRoomRef,
  appendCombatLog,
  setIsOffline,
  setActiveForgersCount,
  setGlobalCountdownSec,
  setGlobalSynergyPct,
  setGlobalBurstActive,
  setBossHp,
  setBossTrailHp,
  setChatMessages,
  setOnlinePeers,
  setCurrentVaultId,
  setServerFurnaceHeat,
  setServerAnvilHp,
  setActiveArmorBreakPoints,
  setIsShieldBroken,
  setShieldBreakTimeLeft,
}: UseForgeMultiplayerOptions): void {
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

    const room = new RealtimeRoomClient({
      onPeerJoined: (peer) => {
        setIsOffline(false);
        appendCombatLog(
          `[VẠN DÂN HỢP LỰC] Đồng môn [${peer.name}] vừa bước vào Đại Công Trường.`,
          'gold'
        );
        soundEngine.playComboStreakSound?.(4);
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

        appendCombatLog(
          `[ĐỒNG MÔN LIÊN THỦ] ${strike.name} nện búa gây -${strike.damage} DMG.`,
          'cyan'
        );
      },
      onRemoteChat: (chat) => {
        setChatMessages((prev) => [
          ...prev.slice(-49),
          {
            id: Date.now(),
            sender: `${chat.author}`,
            realm: chat.guildId ? getGuild(chat.guildId)?.name || 'Vạn Dân' : 'Vạn Dân',
            content: chat.text,
            isPlayer: false,
          },
        ]);
      },
      onPeersChange: (peers) => {
        setOnlinePeers(peers);
        canvasHandleRef.current?.updateRemotePeers(
          peers.map((p) => ({
            peerId: p.id,
            name: p.name,
            guildId: p.guildId,
            stance: p.stance,
            slotIndex: p.slotIndex,
          }))
        );
        setActiveForgersCount(peers.length > 0 ? peers.length + 1 : 1);
        setIsOffline(peers.length === 0);
      },
      onRequestWorldState: () => latestWorldStateRef.current,
      onWorldStateSync: (state) => {
        if (!state || typeof state.bossHp !== 'number') return;

        if (typeof state.vaultId === 'number' && state.vaultId >= 1 && state.vaultId <= 9) {
          setCurrentVaultId((prevVault) => (prevVault !== state.vaultId ? state.vaultId : prevVault));
        }

        if (typeof state.bossHp === 'number') {
          setBossHp((localHp) => (Math.abs(localHp - state.bossHp) > 10 ? state.bossHp : localHp));
        }

        if (typeof state.serverFurnaceHeat === 'number') {
          setServerFurnaceHeat((localHeat) =>
            Math.abs(localHeat - state.serverFurnaceHeat) > 20 || !hasReceivedInitialSyncRef.current
              ? state.serverFurnaceHeat
              : localHeat
          );
        }

        if (typeof state.serverAnvilHp === 'number') {
          setServerAnvilHp((localAnvil) =>
            Math.abs(localAnvil - state.serverAnvilHp) > 20 || !hasReceivedInitialSyncRef.current
              ? state.serverAnvilHp
              : localAnvil
          );
        }

        if (typeof state.activeArmorBreakPoints === 'number') {
          setActiveArmorBreakPoints((localBreak) =>
            Math.abs(localBreak - state.activeArmorBreakPoints) > 5 ||
            !hasReceivedInitialSyncRef.current
              ? state.activeArmorBreakPoints
              : localBreak
          );
        }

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
}

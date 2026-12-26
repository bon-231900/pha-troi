import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from 'react';
import type { LeaderboardEntry } from '../components/RightProgressionPanel';
import { BLACKSMITH_GUILDS } from './rules';
import { serverSyncClient, type GuildStandingEntry } from './serverSync';

export interface PendingServerStrikeBatch {
  damage: number;
  raidContribution: number;
  shatterPoints: number;
  furnaceCooling: number;
  anvilRepair: number;
}

export interface UseServerWorldSyncOptions {
  currentVaultId: number;
  playerId: string;
  playerName: string;
  userGuildId: string;
  rankingsVisible: boolean;
  guildsVisible: boolean;
  hasReceivedInitialSyncRef: MutableRefObject<boolean>;
  pendingServerBatchRef: MutableRefObject<PendingServerStrikeBatch>;
  setIsServerSynced: Dispatch<SetStateAction<boolean>>;
  setBossHp: Dispatch<SetStateAction<number>>;
  setBossTrailHp: Dispatch<SetStateAction<number>>;
  setServerFurnaceHeat: Dispatch<SetStateAction<number>>;
  setServerAnvilHp: Dispatch<SetStateAction<number>>;
  setIsShieldBroken: Dispatch<SetStateAction<boolean>>;
}

export interface UseServerWorldSyncResult {
  leaderboard: LeaderboardEntry[];
  guildStandings: GuildStandingEntry[];
  rankingPending: boolean;
  playerServerRank: number | undefined;
}

/**
 * Handles Cloudflare Worker single-source-of-truth synchronization:
 * - Immediate + 10s periodic Boss state polling
 * - 3s batched strike flush
 * - On-demand leaderboard fetching with 15s throttle when panel/card is open
 */
export function useServerWorldSync({
  currentVaultId,
  playerId,
  playerName,
  userGuildId,
  rankingsVisible,
  guildsVisible,
  hasReceivedInitialSyncRef,
  pendingServerBatchRef,
  setIsServerSynced,
  setBossHp,
  setBossTrailHp,
  setServerFurnaceHeat,
  setServerAnvilHp,
  setIsShieldBroken,
}: UseServerWorldSyncOptions): UseServerWorldSyncResult {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [guildStandings, setGuildStandings] = useState<GuildStandingEntry[]>([]);
  const [rankingPending, setRankingPending] = useState(false);
  const lastRankingUpdate = useRef(0);
  const lastGuildsUpdate = useRef(0);

  // 1. Initial Global World State Fetch & Periodic Poll (10s)
  // Guard in-flight polls and debounce rapid vault switches to avoid superseded ERR_ABORTED spam.
  useEffect(() => {
    let isCancelled = false;
    let inFlight = false;
    let hasFetchedOnce = false;

    const syncWithServer = async () => {
      if (isCancelled || inFlight) return;
      inFlight = true;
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
            const pendingDmg = pendingServerBatchRef.current?.damage || 0;
            const targetHp = Math.max(0, state.currentHp - pendingDmg);
            return Math.abs(localHp - targetHp) > 10 ? targetHp : localHp;
          });

          if (typeof state.serverFurnaceHeat === 'number') {
            setServerFurnaceHeat((localHeat) =>
              Math.abs(localHeat - state.serverFurnaceHeat) > 20
                ? state.serverFurnaceHeat
                : localHeat
            );
          }
          if (typeof state.serverAnvilHp === 'number') {
            setServerAnvilHp((localAnvil) =>
              Math.abs(localAnvil - state.serverAnvilHp) > 20 ? state.serverAnvilHp : localAnvil
            );
          }
          if (state.isShieldBroken !== undefined) {
            setIsShieldBroken(state.isShieldBroken);
          }
        } else if (!isCancelled) {
          setIsServerSynced(false);
        }
      } catch {
        if (!isCancelled) setIsServerSynced(false);
      } finally {
        inFlight = false;
        hasFetchedOnce = true;
      }
    };

    const debounceTimer = setTimeout(() => {
      void syncWithServer();
    }, hasReceivedInitialSyncRef.current ? 180 : 0);
    const pollTimer = setInterval(() => {
      if (hasFetchedOnce) void syncWithServer();
    }, 10000);

    return () => {
      isCancelled = true;
      clearTimeout(debounceTimer);
      clearInterval(pollTimer);
    };
  }, [currentVaultId]);

  // 2. 3-Second Batched Strike Flush
  useEffect(() => {
    const flushBatch = async () => {
      const batch = pendingServerBatchRef.current;
      if (batch.damage <= 0 && batch.raidContribution <= 0 && batch.shatterPoints <= 0) {
        return;
      }

      const payload = {
        playerId,
        playerName,
        guildId: userGuildId,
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
          setServerFurnaceHeat((localHeat) =>
            Math.abs(localHeat - resState.serverFurnaceHeat) > 20
              ? resState.serverFurnaceHeat
              : localHeat
          );
        }
        if (typeof resState.serverAnvilHp === 'number') {
          setServerAnvilHp((localAnvil) =>
            Math.abs(localAnvil - resState.serverAnvilHp) > 20 ? resState.serverAnvilHp : localAnvil
          );
        }
      }
    };

    const batchTimer = setInterval(flushBatch, 3000);
    return () => clearInterval(batchTimer);
  }, [playerId, playerName, userGuildId, currentVaultId]);

  // 3. On-Demand Leaderboard Fetch (15s cooldown)
  useEffect(() => {
    if (!rankingsVisible || Date.now() - lastRankingUpdate.current < 15000) return;
    let current = true;
    setRankingPending(true);
    void serverSyncClient.fetchLeaderboard(100).then((rows) => {
      if (!current) return;
      setRankingPending(false);
      if (rows.length) lastRankingUpdate.current = Date.now();
      setLeaderboard(
        rows.map((row) => ({
          id: row.player_id,
          name: row.player_name,
          sect: BLACKSMITH_GUILDS.find((guild) => guild.id === row.guild_id)?.name || '',
          damage: row.total_damage,
          isPlayer: row.player_id === playerId,
        }))
      );
    });
    return () => {
      current = false;
    };
  }, [rankingsVisible, playerId]);

  // 4. On-Demand 4-Guild War Standings Fetch (15s cooldown)
  useEffect(() => {
    if (!guildsVisible || Date.now() - lastGuildsUpdate.current < 15000) return;
    let current = true;
    void serverSyncClient.fetchGuildStandings().then((rows) => {
      if (!current || !rows.length) return;
      lastGuildsUpdate.current = Date.now();
      setGuildStandings(rows);
    });
    return () => {
      current = false;
    };
  }, [guildsVisible]);

  const rankIndex = leaderboard.findIndex((entry) => entry.isPlayer);
  const playerServerRank = rankIndex < 0 ? undefined : rankIndex + 1;

  return { leaderboard, guildStandings, rankingPending, playerServerRank };
}

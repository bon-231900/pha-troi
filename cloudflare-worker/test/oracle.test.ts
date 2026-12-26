import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

import { createApp, createMemoryStore, type Env } from '../src/index.ts';
import {
  GEMINI_FLASH_ENDPOINT,
  ORACLE_AWESTRUCK_DAMAGE_THRESHOLD,
  ORACLE_CACHE_TTL_MS,
  ORACLE_MAX_TAUNT_CHARS,
  clampTauntText,
  generateDeterministicOracleTaunt,
  getOrGenerateOracleTaunt,
  listChronicles,
  recordVaultChronicle,
  selectOracleMood,
  type ChronicleEntry,
  type OracleMood,
} from '../src/oracle.ts';
import { createCanonicalBossState } from '../src/vaults.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCHEMA_SQL = fs.readFileSync(path.resolve(__dirname, '../schema.sql'), 'utf8');

const BASE_NOW_MS = 1_750_000_000_000;
const TEST_ADMIN_KEY = 'oracle-test-admin-secret-key';

function createSqliteD1(): { db: D1Database; raw: DatabaseSync } {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(SCHEMA_SQL);

  const makeStatement = (sql: string, bound: unknown[] = []): D1PreparedStatement => {
    const stmt = {
      bind(...values: unknown[]) {
        return makeStatement(sql, values);
      },
      async first<T = Record<string, unknown>>(colName?: string): Promise<T | null> {
        const prepared = sqlite.prepare(sql);
        const row = prepared.get(
          ...(bound as Array<string | number | bigint | Uint8Array | null>)
        ) as Record<string, unknown> | undefined;
        if (!row) return null;
        if (colName) {
          return (row[colName] as T) ?? null;
        }
        return row as T;
      },
      async run<T = Record<string, unknown>>(): Promise<D1Result<T>> {
        const prepared = sqlite.prepare(sql);
        const info = prepared.run(
          ...(bound as Array<string | number | bigint | Uint8Array | null>)
        );
        return {
          success: true,
          results: [] as T[],
          meta: {
            duration: 0,
            size_after: 0,
            rows_read: 0,
            rows_written: Number(info.changes),
            last_row_id: Number(info.lastInsertRowid ?? 0),
            changed_db: Number(info.changes) > 0,
            changes: Number(info.changes),
          },
        };
      },
      async all<T = Record<string, unknown>>(): Promise<D1Result<T>> {
        const prepared = sqlite.prepare(sql);
        const rows = prepared.all(
          ...(bound as Array<string | number | bigint | Uint8Array | null>)
        ) as T[];
        return {
          success: true,
          results: rows,
          meta: {
            duration: 0,
            size_after: 0,
            rows_read: rows.length,
            rows_written: 0,
            last_row_id: 0,
            changed_db: false,
            changes: 0,
          },
        };
      },
      async raw<T = unknown[]>(): Promise<T[]> {
        const prepared = sqlite.prepare(sql);
        return prepared.all(
          ...(bound as Array<string | number | bigint | Uint8Array | null>)
        ) as T[];
      },
    };
    return stmt as unknown as D1PreparedStatement;
  };

  const db = {
    prepare(query: string) {
      return makeStatement(query);
    },
    async dump(): Promise<ArrayBuffer> {
      return new ArrayBuffer(0);
    },
    async batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
      const results: D1Result<T>[] = [];
      for (const s of statements) {
        results.push(await s.run<T>());
      }
      return results;
    },
    async exec(query: string): Promise<D1ExecResult> {
      sqlite.exec(query);
      return { count: 1, duration: 0 };
    },
  } as unknown as D1Database;

  return { db, raw: sqlite };
}

function postJson(pathUrl: string, body: unknown, headers: Record<string, string> = {}): Request {
  return new Request(`https://phatroi.com${pathUrl}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

async function readJson<T = Record<string, unknown>>(res: Response): Promise<T> {
  return (await res.json()) as T;
}

describe('Oracle Mood Selection & Taunt Utilities', () => {
  it('selects mood with exact priority: cracking -> furious -> awestruck -> mocking', () => {
    const baseState = createCanonicalBossState(1, BASE_NOW_MS);

    // 1. Default intact boss + low damage -> mocking
    assert.equal(
      selectOracleMood(baseState, [{ total_damage: 100_000 }], BASE_NOW_MS),
      'mocking'
    );

    // 2. Huge totalDamage + intact shield + HP >= 25% -> awestruck
    assert.equal(
      selectOracleMood(
        baseState,
        [{ total_damage: ORACLE_AWESTRUCK_DAMAGE_THRESHOLD }],
        BASE_NOW_MS
      ),
      'awestruck'
    );

    // 3. Shield broken (armor <= 0 or active shatter_until) beats awestruck -> furious
    const brokenShieldState = {
      ...baseState,
      current_armor: 0,
      shatter_until: BASE_NOW_MS + 30_000,
    };
    assert.equal(
      selectOracleMood(
        brokenShieldState,
        [{ total_damage: ORACLE_AWESTRUCK_DAMAGE_THRESHOLD * 3 }],
        BASE_NOW_MS
      ),
      'furious'
    );

    // 4. HP ratio < 0.25 beats furious and awestruck -> cracking
    const crackingState = {
      ...brokenShieldState,
      current_hp: Math.floor(baseState.max_hp * 0.24),
    };
    assert.equal(
      selectOracleMood(
        crackingState,
        [{ total_damage: ORACLE_AWESTRUCK_DAMAGE_THRESHOLD * 5 }],
        BASE_NOW_MS
      ),
      'cracking'
    );

    // Boundary: HP ratio === 0.25 is NOT cracking
    const boundaryState = {
      ...baseState,
      current_hp: baseState.max_hp * 0.25,
    };
    assert.equal(selectOracleMood(boundaryState, [], BASE_NOW_MS), 'mocking');
  });

  it('clamps taunts cleanly to <= 110 characters and strips quotes/newlines', () => {
    const messy = `“Thiên Đạo phán xét:\n${'Lôi điện giáng xuống phàm trần '.repeat(8)}”`;
    const clamped = clampTauntText(messy, ORACLE_MAX_TAUNT_CHARS);
    assert.ok(clamped.length <= ORACLE_MAX_TAUNT_CHARS);
    assert.ok(!clamped.includes('\n'));
    assert.ok(!clamped.startsWith('“'));
    assert.ok(!clamped.endsWith('”'));
  });
});

describe('Oracle Taunt Caching (90s TTL), Fallback & Gemini Integration', () => {
  it('generates deterministic Vietnamese fallback referencing live player, guild, vault, HP% and caches 90s in both MemoryStore and D1', async () => {
    const sqlite = createSqliteD1();
    const backends: Array<{ label: string; env: Env; setupLeader: () => void }> = [
      {
        label: 'memoryStore',
        env: {},
        setupLeader: () => {},
      },
      {
        label: 'D1 SQLite',
        env: { DB: sqlite.db },
        setupLeader: () => {
          sqlite.raw
            .prepare(
              `INSERT INTO leaderboard (player_id, player_name, guild_id, total_damage, raid_score, last_hit_at)
               VALUES (?, ?, ?, ?, ?, ?)`
            )
            .run('top-1', 'Lôi Thần Chùy', 'Lôi Tông', 75_000_000, 1000, BASE_NOW_MS);
        },
      },
    ];

    for (const backend of backends) {
      let fakeNow = BASE_NOW_MS;
      const memoryStore = createMemoryStore();
      if (backend.label === 'memoryStore') {
        memoryStore.leaderboard.set('top-1', {
          player_id: 'top-1',
          player_name: 'Lôi Thần Chùy',
          guild_id: 'Lôi Tông',
          total_damage: 75_000_000,
          raid_score: 1000,
          last_hit_at: fakeNow,
        });
      } else {
        backend.setupLeader();
      }

      const app = createApp({ now: () => fakeNow, memoryStore });

      // First request -> generated fallback with awestruck mood (75M damage)
      const res1 = await app.fetch(
        new Request('https://phatroi.com/api/oracle/taunt?vaultId=1'),
        backend.env
      );
      assert.equal(res1.status, 200, backend.label);
      const data1 = await readJson<{
        success: boolean;
        vaultId: number;
        vaultName: string;
        taunt: string;
        mood: OracleMood;
        targetName: string;
        source: string;
        generatedAt: number;
      }>(res1);

      assert.equal(data1.success, true, backend.label);
      assert.equal(data1.vaultId, 1, backend.label);
      assert.equal(data1.vaultName, 'Thiết Vân Vòm', backend.label);
      assert.equal(data1.mood, 'awestruck', backend.label);
      assert.equal(data1.targetName, 'Lôi Thần Chùy', backend.label);
      assert.equal(data1.source, 'fallback', backend.label);
      assert.equal(data1.generatedAt, fakeNow, backend.label);
      assert.ok(data1.taunt.length > 0 && data1.taunt.length <= ORACLE_MAX_TAUNT_CHARS, backend.label);
      assert.ok(data1.taunt.includes('Lôi Thần Chùy'), backend.label);
      assert.ok(data1.taunt.includes('Lôi Tông'), backend.label);
      assert.ok(data1.taunt.includes('Thiết Vân Vòm'), backend.label);
      assert.ok(data1.taunt.includes('100%'), backend.label);

      // Second request at +89.999s -> served from cache
      fakeNow += ORACLE_CACHE_TTL_MS - 1;
      const res2 = await app.fetch(
        new Request('https://phatroi.com/api/oracle/taunt?vaultId=1'),
        backend.env
      );
      assert.equal(res2.status, 200, backend.label);
      const data2 = await readJson<typeof data1>(res2);
      assert.equal(data2.source, 'cache', backend.label);
      assert.equal(data2.taunt, data1.taunt, backend.label);
      assert.equal(data2.generatedAt, data1.generatedAt, backend.label);

      // Independent vaultId=2 is NOT polluted by vaultId=1 cache
      const resVault2 = await app.fetch(
        new Request('https://phatroi.com/api/oracle/taunt?vaultId=2'),
        backend.env
      );
      const dataVault2 = await readJson<typeof data1>(resVault2);
      assert.equal(dataVault2.vaultId, 2, backend.label);
      assert.equal(dataVault2.vaultName, 'Cổ Đồng Thiên', backend.label);
      assert.equal(dataVault2.source, 'fallback', backend.label);

      // At +90_000ms from data1 -> vault 1 cache expires and refreshes
      fakeNow = BASE_NOW_MS + ORACLE_CACHE_TTL_MS;
      const res3 = await app.fetch(
        new Request('https://phatroi.com/api/oracle/taunt?vaultId=1'),
        backend.env
      );
      const data3 = await readJson<typeof data1>(res3);
      assert.equal(data3.source, 'fallback', backend.label);
      assert.equal(data3.generatedAt, fakeNow, backend.label);
    }
  });

  it('uses Gemini Flash when GEMINI_API_KEY is set, caches AI output for 90s, and falls back on API error or timeout', async () => {
    let fakeNow = BASE_NOW_MS;
    const memoryStore = createMemoryStore();
    let geminiCalls = 0;
    let lastCapturedPrompt = '';
    let lastCapturedKeyHeader = '';

    const successFetch: typeof fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      assert.equal(url, GEMINI_FLASH_ENDPOINT);
      geminiCalls += 1;

      const headers = new Headers(init?.headers);
      lastCapturedKeyHeader = headers.get('x-goog-api-key') ?? '';
      const payload = JSON.parse(String(init?.body ?? '{}')) as {
        contents?: Array<{ parts?: Array<{ text?: string }> }>;
      };
      lastCapturedPrompt = payload.contents?.[0]?.parts?.[0]?.text ?? '';

      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: '"Thiết Vân Vòm bất diệt! Hỏa Đế của Hỏa Tông chỉ như đom đóm trước Thiên Đạo!"',
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const envWithKey: Env = { GEMINI_API_KEY: 'test-gemini-api-key' };
    const boss = createCanonicalBossState(1, fakeNow);
    const leaders = [
      {
        player_id: 'p-fire',
        player_name: 'Hỏa Đế',
        guild_id: 'Hỏa Tông',
        total_damage: 1_000_000,
      },
    ];

    const first = await getOrGenerateOracleTaunt(
      envWithKey,
      { fetch: successFetch, now: () => fakeNow, memoryStore },
      boss,
      leaders
    );
    assert.equal(geminiCalls, 1);
    assert.equal(lastCapturedKeyHeader, 'test-gemini-api-key');
    assert.ok(lastCapturedPrompt.includes('Hỏa Đế'));
    assert.ok(lastCapturedPrompt.includes('Hỏa Tông'));
    assert.ok(lastCapturedPrompt.includes('Thiết Vân Vòm'));
    assert.equal(first.source, 'ai');
    assert.equal(first.mood, 'mocking');
    assert.equal(first.taunt, 'Thiết Vân Vòm bất diệt. Hỏa Đế của Hỏa Tông chỉ như đom đóm trước Thiên Đạo.');

    // Within 90s TTL -> returns cached without calling Gemini again
    fakeNow += 45_000;
    const second = await getOrGenerateOracleTaunt(
      envWithKey,
      { fetch: successFetch, now: () => fakeNow, memoryStore },
      boss,
      leaders
    );
    assert.equal(geminiCalls, 1);
    assert.equal(second.source, 'cache');
    assert.equal(second.taunt, first.taunt);

    // After TTL expires + Gemini returns HTTP 500 -> graceful deterministic fallback
    fakeNow += ORACLE_CACHE_TTL_MS;
    const errorFetch: typeof fetch = async () =>
      new Response(JSON.stringify({ error: 'rate limited' }), { status: 500 });

    const afterError = await getOrGenerateOracleTaunt(
      envWithKey,
      { fetch: errorFetch, now: () => fakeNow, memoryStore },
      boss,
      leaders
    );
    assert.equal(afterError.source, 'fallback');
    assert.ok(afterError.taunt.includes('Hỏa Đế'));
    assert.ok(afterError.taunt.length <= ORACLE_MAX_TAUNT_CHARS);

    // After TTL expires + Gemini hangs beyond timeout -> aborts and falls back cleanly
    fakeNow += ORACLE_CACHE_TTL_MS;
    let aborted = false;
    const hangingFetch: typeof fetch = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          aborted = true;
          reject(new Error('Aborted'));
        });
      });

    const afterTimeout = await getOrGenerateOracleTaunt(
      envWithKey,
      { fetch: hangingFetch, now: () => fakeNow, memoryStore, timeoutMs: 25 },
      boss,
      leaders
    );
    assert.equal(aborted, true);
    assert.equal(afterTimeout.source, 'fallback');
    assert.ok(afterTimeout.taunt.length > 0 && afterTimeout.taunt.length <= ORACLE_MAX_TAUNT_CHARS);
  });

  it('validates vaultId on GET /api/oracle/taunt (defaults to 1, rejects invalid with 400)', async () => {
    const app = createApp({ now: () => BASE_NOW_MS });

    const defaultRes = await app.fetch(new Request('https://phatroi.com/api/oracle/taunt'), {});
    assert.equal(defaultRes.status, 200);
    const defaultBody = await readJson<{ success: boolean; vaultId: number }>(defaultRes);
    assert.equal(defaultBody.success, true);
    assert.equal(defaultBody.vaultId, 1);

    for (const invalid of ['0', '10', '-1', 'abc', '1.5', '1abc', '']) {
      const res = await app.fetch(
        new Request(`https://phatroi.com/api/oracle/taunt?vaultId=${encodeURIComponent(invalid)}`),
        {}
      );
      assert.equal(res.status, 400, `Expected 400 for vaultId=${JSON.stringify(invalid)}`);
    }
  });
});

describe('Chronicles Auto-Recording on 0 HP & GET /api/chronicles', () => {
  it('auto-records chronicle exactly once when boss HP transitions >0 -> 0 in both MemoryStore and D1 SQLite', async () => {
    const scenarios: Array<{ label: string; createEnv: () => { env: Env; setVaultHp: (vaultId: number, hp: number) => void; seedGuild: (playerId: string, name: string, guild: string, dmg: number) => void; memoryStore: ReturnType<typeof createMemoryStore> } }> = [
      {
        label: 'memoryStore',
        createEnv: () => {
          const memoryStore = createMemoryStore();
          return {
            env: { ADMIN_API_KEY: TEST_ADMIN_KEY },
            memoryStore,
            setVaultHp: (vaultId, hp) => {
              const s = createCanonicalBossState(vaultId, BASE_NOW_MS);
              s.current_hp = hp;
              memoryStore.bossState[vaultId] = s;
            },
            seedGuild: (playerId, name, guild, dmg) => {
              memoryStore.leaderboard.set(playerId, {
                player_id: playerId,
                player_name: name,
                guild_id: guild,
                total_damage: dmg,
                raid_score: 500,
                last_hit_at: BASE_NOW_MS,
              });
            },
          };
        },
      },
      {
        label: 'D1 SQLite',
        createEnv: () => {
          const { db, raw } = createSqliteD1();
          const memoryStore = createMemoryStore();
          return {
            env: { DB: db, ADMIN_API_KEY: TEST_ADMIN_KEY },
            memoryStore,
            setVaultHp: (vaultId, hp) => {
              raw.prepare('UPDATE boss_state SET current_hp = ? WHERE vault_id = ?').run(hp, vaultId);
            },
            seedGuild: (playerId, name, guild, dmg) => {
              raw
                .prepare(
                  `INSERT INTO leaderboard (player_id, player_name, guild_id, total_damage, raid_score, last_hit_at)
                   VALUES (?, ?, ?, ?, ?, ?)`
                )
                .run(playerId, name, guild, dmg, 500, BASE_NOW_MS);
            },
          };
        },
      },
    ];

    for (const scenario of scenarios) {
      let fakeNow = BASE_NOW_MS;
      const { env, setVaultHp, seedGuild, memoryStore } = scenario.createEnv();
      const app = createApp({ now: () => fakeNow, memoryStore });

      // Initially empty chronicles
      const emptyRes = await app.fetch(new Request('https://phatroi.com/api/chronicles'), env);
      assert.equal(emptyRes.status, 200, scenario.label);
      const emptyData = await readJson<{ success: boolean; chronicles: ChronicleEntry[] }>(emptyRes);
      assert.equal(emptyData.success, true, scenario.label);
      assert.deepEqual(emptyData.chronicles, [], scenario.label);

      // Seed top guild & put Vault 1 at 5000 HP
      seedGuild('p-carry', 'Đại Sư Hỏa Tông', 'Hỏa Tông', 90_000_000);
      setVaultHp(1, 5_000);

      // Partial strike (HP 5000 -> 2000): must NOT record a chronicle
      fakeNow += 1_000;
      const partialRes = await app.fetch(
        postJson('/api/boss/strike', {
          vaultId: 1,
          playerId: 'p-helper',
          playerName: 'Thợ Rèn Phụ',
          damage: 3_000,
        }),
        env
      );
      assert.equal(partialRes.status, 200, scenario.label);
      const partialBody = await readJson<{ state: { currentHp: number }; chronicle?: ChronicleEntry }>(partialRes);
      assert.equal(partialBody.state.currentHp, 2_000, scenario.label);
      assert.equal(partialBody.chronicle, undefined, scenario.label);

      const stillEmpty = await readJson<{ chronicles: ChronicleEntry[] }>(
        await app.fetch(new Request('https://phatroi.com/api/chronicles'), env)
      );
      assert.equal(stillEmpty.chronicles.length, 0, scenario.label);

      // Killing blow (HP 2000 -> 0): MUST auto-record chronicle
      fakeNow += 2_000;
      const killTime = fakeNow;
      const killRes = await app.fetch(
        postJson('/api/boss/strike', {
          vaultId: 1,
          playerId: 'p-finisher',
          playerName: 'Thiên Lôi Kết Liễu',
          damage: 10_000,
        }),
        env
      );
      assert.equal(killRes.status, 200, scenario.label);
      const killBody = await readJson<{ state: { currentHp: number }; chronicle?: ChronicleEntry }>(killRes);
      assert.equal(killBody.state.currentHp, 0, scenario.label);
      assert.ok(killBody.chronicle, scenario.label);
      assert.equal(killBody.chronicle.vaultId, 1, scenario.label);
      assert.equal(killBody.chronicle.vaultName, 'Thiết Vân Vòm', scenario.label);
      assert.equal(killBody.chronicle.lastHitPlayer, 'Thiên Lôi Kết Liễu', scenario.label);
      assert.equal(killBody.chronicle.topGuild, 'Hỏa Tông', scenario.label);
      assert.equal(killBody.chronicle.totalContributors, 3, scenario.label);
      assert.equal(killBody.chronicle.shatteredAt, killTime, scenario.label);
      assert.ok(killBody.chronicle.chronicleText.includes('Thiết Vân Vòm'), scenario.label);
      assert.ok(killBody.chronicle.chronicleText.includes('Thiên Lôi Kết Liễu'), scenario.label);

      // Subsequent strike on already-0-HP vault MUST NOT duplicate chronicle
      fakeNow += 3_000;
      const overkillRes = await app.fetch(
        postJson('/api/boss/strike', {
          vaultId: 1,
          playerId: 'p-late',
          playerName: 'Người Đến Muộn',
          damage: 50_000,
        }),
        env
      );
      const overkillBody = await readJson<{ state: { currentHp: number }; chronicle?: ChronicleEntry }>(overkillRes);
      assert.equal(overkillBody.state.currentHp, 0, scenario.label);
      assert.equal(overkillBody.chronicle, undefined, scenario.label);

      // Shatter Vault 3 later and check ordering (newest first) & limit param
      setVaultHp(3, 1_000);
      fakeNow += 5_000;
      const killVault3Time = fakeNow;
      await app.fetch(
        postJson('/api/boss/strike', {
          vaultId: 3,
          playerId: 'p-finisher-3',
          playerName: 'Huyền Giả',
          damage: 1_000,
        }),
        env
      );

      const listRes = await app.fetch(
        new Request('https://phatroi.com/api/chronicles?limit=20'),
        env
      );
      assert.equal(listRes.status, 200, scenario.label);
      const listBody = await readJson<{ success: boolean; chronicles: ChronicleEntry[] }>(listRes);
      assert.equal(listBody.success, true, scenario.label);
      assert.equal(listBody.chronicles.length, 2, scenario.label);
      assert.equal(listBody.chronicles[0].vaultId, 3, scenario.label);
      assert.equal(listBody.chronicles[0].vaultName, 'Lôi Tiêu Điện', scenario.label);
      assert.equal(listBody.chronicles[0].lastHitPlayer, 'Huyền Giả', scenario.label);
      assert.equal(listBody.chronicles[0].shatteredAt, killVault3Time, scenario.label);
      assert.equal(listBody.chronicles[1].vaultId, 1, scenario.label);
      assert.equal(listBody.chronicles[1].shatteredAt, killTime, scenario.label);

      // Respects ?limit=1
      const limitedRes = await app.fetch(
        new Request('https://phatroi.com/api/chronicles?limit=1'),
        env
      );
      const limitedBody = await readJson<{ chronicles: ChronicleEntry[] }>(limitedRes);
      assert.equal(limitedBody.chronicles.length, 1, scenario.label);
      assert.equal(limitedBody.chronicles[0].vaultId, 3, scenario.label);

      // Handles NaN limit safely (falls back to default 20)
      const nanLimitRes = await app.fetch(
        new Request('https://phatroi.com/api/chronicles?limit=notanumber'),
        env
      );
      const nanLimitBody = await readJson<{ chronicles: ChronicleEntry[] }>(nanLimitRes);
      assert.equal(nanLimitBody.chronicles.length, 2, scenario.label);
    }
  });

  it('supports direct recordVaultChronicle & listChronicles helpers with custom chronicleText', async () => {
    const memoryStore = createMemoryStore();
    const recorded = await recordVaultChronicle(
      {},
      { now: () => BASE_NOW_MS, memoryStore },
      {
        vaultId: 9,
        vaultName: 'Hỗn Độn Thiên',
        lastHitPlayer: 'Phá Thiên Đế',
        topGuild: 'Huyền Tông',
        totalContributors: 999,
        chronicleText: 'Hỗn Độn Thiên chính thức sụp đổ dưới búa Phá Thiên Đế!',
      }
    );

    assert.equal(recorded.id, 1);
    assert.equal(recorded.vaultId, 9);
    assert.equal(recorded.shatteredAt, BASE_NOW_MS);
    assert.equal(recorded.chronicleText, 'Hỗn Độn Thiên chính thức sụp đổ dưới búa Phá Thiên Đế!');

    const list = await listChronicles({}, { memoryStore }, 10);
    assert.equal(list.length, 1);
    assert.deepEqual(list[0], recorded);
  });
});

it('keeps each vault voice distinct in every mood within the banner budget', () => {
  for (const mood of ['mocking', 'cracking', 'furious', 'awestruck'] as const) {
    const lines = new Set<string>();
    for (let vaultId = 1; vaultId <= 9; vaultId++) {
      const text = generateDeterministicOracleTaunt({ vaultId, mood, vaultName: 'Vòm', hpPercentText: '95%',
        targetName: 'Mặc Lôi', topGuild: 'Bắc', now: 42 });
      assert.ok(text.length <= 110 && !/[!\p{Extended_Pictographic}]/u.test(text));
      lines.add(text);
    }
    assert.equal(lines.size, 9);
  }
});

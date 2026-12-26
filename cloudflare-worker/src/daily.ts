import { challenge, dayKey, END, evaluate, validTaps, type Row } from '../../shared/daily.ts';

// Device IDs and run tickets are private. Only the ten highest display names and scores are public.
export async function dailyRoute(request: Request, db: D1Database | undefined, now: number,
  json: (value: unknown, status?: number) => Response) {
  const day = dayKey(now);
  const fail = (status: number) => json({day, success: false}, status);
  if (!db) return fail(503);
  async function board(database: D1Database, rank?: number) {
    const top = await database.prepare(
      'SELECT name,score,perfect,parries FROM daily_trials WHERE day=? AND score IS NOT NULL ORDER BY score DESC, name LIMIT 10'
    ).bind(day).all<Row>();
    const response = json({day, top: top.results, rank});
    response.headers.set('Cache-Control', 'no-store');
    return response;
  }
  if (request.method === 'GET') return board(db);
  if (request.method !== 'POST') return fail(405);
  if (Number(request.headers.get('Content-Length')) > 2048) return fail(413);
  const text = await request.text();
  if (text.length > 2048) return fail(413);
  let body;
  try { body = JSON.parse(text); } catch { return fail(400); }
  if (!body || body.day !== day) return fail(409);
  const { device, action, token, taps, seal, name } = body;
  if (typeof device !== 'string' || !/^[a-f0-9-]{36}$/.test(device)) return fail(400);
  if (action === 'start') {
    const ticket = crypto.randomUUID();
    const result = await db.prepare(
      `INSERT INTO daily_trials(day,device,token,started) VALUES(?,?,?,?)
       ON CONFLICT(day,device) DO UPDATE SET token=excluded.token, started=excluded.started
       WHERE daily_trials.started <= ?`
    ).bind(day, device, ticket, now, now - 2000).run();
    if (!result.meta.changes) return fail(429);
    return json({day, token: ticket});
  }
  const pattern = challenge(day);
  if (action !== 'submit' || typeof token !== 'string' || !pattern.choices.includes(seal) ||
    typeof name !== 'string' || !validTaps(taps)) return fail(400);
  const display = name.replace(/[\p{C}<>]/gu, '').trim().slice(0, 32) || 'Thợ rèn';
  const {score, perfect, parries} = evaluate(taps, pattern.counters, seal);
  // Consume exactly once, including retries below the device's personal best.
  const row = await db.prepare(
    `UPDATE daily_trials SET token=NULL,
      name=CASE WHEN score IS NULL OR score<? THEN ? ELSE name END,
      perfect=CASE WHEN score IS NULL OR score<? THEN ? ELSE perfect END,
      parries=CASE WHEN score IS NULL OR score<? THEN ? ELSE parries END,
      score=MAX(COALESCE(score,0),?)
      WHERE day=? AND device=? AND token=? AND started BETWEEN ? AND ? RETURNING score`
  ).bind(score,display,score,perfect,score,parries,score,day,device,token,now-180000,now-END).first<{score:number}>();
  if (!row) return fail(409);
  const rank = await db.prepare('SELECT COUNT(*)+1 AS place FROM daily_trials WHERE day=? AND score>?')
    .bind(day, row.score).first<{place:number}>();
  return board(db, rank?.place);
}

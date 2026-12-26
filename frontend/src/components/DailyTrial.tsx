import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BEATS, END, INTRO, PERIOD, beatIndex, calibration, challenge, dailyWindow, dayKey, evaluate,
  seals, target, validTaps, type Board, type Seal, type Tap,
} from '../../../shared/daily';
import { safeStorage } from '../game/storage';
import { soundEngine } from '../game/audio';
import { serverSyncClient } from '../game/serverSync';

const sealIcons: Record<Seal, string> = {
  breath:'flame_w', stone:'mountain_e', echo:'music_e', spark:'thunder_e', needle:'thunder_r',
};
const deviceKey = 'phatroi_trial_device';
const bestKey = 'phatroi_trial_best_v1';
const ghostKey = 'phatroi_show_ghost';
const button = 'pt-btn-bronze px-3.5 py-2 text-sm cursor-pointer disabled:opacity-50';
const primary = 'pt-btn-brass px-5 py-3 text-sm cursor-pointer disabled:opacity-50';
type Best = { day: string; seal: Seal; taps: Tap[] };
type Mode = 'lobby' | 'waiting' | 'calibrate' | 'run' | 'result';
function readBest(day: string) {
  try {
    const b: Best = JSON.parse(safeStorage.getItem(bestKey) || 'null');
    if (b?.day === day && challenge(day).choices.includes(b.seal) && validTaps(b.taps)) return b;
  } catch {}
  return null;
}
function deviceId() {
  const saved = safeStorage.getItem(deviceKey);
  if (saved) return saved;
  const id = crypto.randomUUID();
  safeStorage.setItem(deviceKey, id);
  return id;
}

export default function DailyTrial({ name, latency, onLatency, close }: {
  name: string; latency: number; onLatency: (ms: number) => void; close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<Mode>('lobby');
  const [day, setDay] = useState(() => dayKey(Date.now()));
  const pattern = useMemo(() => challenge(day), [day]);
  const [choice, setChoice] = useState(0);
  const seal = pattern.choices[choice];
  const [board, setBoard] = useState<Board>();
  const [notice, setNotice] = useState('Đang lấy bảng xếp hạng…');
  const [practice, setPractice] = useState(false);
  const [best, setBest] = useState(() => readBest(day));
  const [showGhost, setShowGhost] = useState(() => safeStorage.getItem(ghostKey) !== 'off');
  const [elapsed, setElapsed] = useState(0);
  const startTime = useRef(0);
  const hits = useRef<Tap[]>([]);
  const ticket = useRef<{device: string; token: string} | null>(null);
  const [feedback, setFeedback] = useState('');
  const [measured, setMeasured] = useState<number | null>(null);
  const active = mode === 'run' || mode === 'calibrate';
  const tuning = mode === 'calibrate';
  const count = tuning ? 8 : BEATS;
  const end = tuning ? INTRO + count * PERIOD : END;
  const index = beatIndex(elapsed);
  const beat = Math.min(count - 1, Math.max(0, index));
  const counterWindow = seal === 'stone' ? 190 : 140;
  const next = pattern.counters.find(i => target(i) >= elapsed - counterWindow);
  const until = next == null ? Infinity : target(next) - elapsed;
  const warning = !tuning && until < 1150;
  const marker = 50 + (elapsed - target(beat)) / 6;
  const windowPct = (tuning ? 85 : dailyWindow(seal)) / 6;
  const ghost = showGhost && !tuning && best?.day === day ? best : null;
  const ghostTap = ghost?.taps[beat];
  const score = evaluate(hits.current, pattern.counters, seal);
  const bestScore = best ? evaluate(best.taps, pattern.counters, best.seal).score : 0;
  const through = Math.max(0, Math.min(BEATS, index));
  const gap = ghost ? evaluate(hits.current, pattern.counters, seal, through).score -
    evaluate(ghost.taps, pattern.counters, ghost.seal, through).score : 0;
  const requestId = useRef(0);

  function loadDay(key: string) {
    setDay(key); setBest(readBest(key)); setChoice(0);
  }

  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    const id = ++requestId.current;
    void serverSyncClient.daily().then(data => {
      if (requestId.current !== id) return;
      if (data.day !== day) loadDay(data.day);
      setBoard(data); setNotice('');
    }).catch(() => {
      if (requestId.current === id) setNotice('Chưa kết nối bảng xếp hạng. Bạn có thể tập trên máy.');
    });
    return () => { requestId.current++; el.close(); };
  }, []);

  async function start(calibrate: boolean, local: boolean) {
    const id = ++requestId.current;
    soundEngine.pauseBgm();
    setNotice(''); setMeasured(null); setFeedback('');
    ticket.current = null;
    if (!calibrate && day !== dayKey(Date.now())) {
      try {
        const current = await serverSyncClient.daily();
        if (requestId.current !== id) return;
        setBoard(current);
        if (current.day !== day) {
          loadDay(current.day); setNotice('Đề mới đã mở. Hãy chọn lại ấn.'); return;
        }
      } catch {
        if (requestId.current !== id) return;
        setBoard(undefined); loadDay(dayKey(Date.now()));
        setNotice('Đề mới đã mở. Hãy chọn lại ấn.'); return;
      }
    }
    if (!calibrate && !local) {
      setMode('waiting');
      try {
        const device = deviceId();
        const data = await serverSyncClient.daily({action: 'start', day, device});
        if (requestId.current !== id) return;
        if (!data.token || data.day !== day) throw new Error();
        ticket.current = {device, token: data.token};
      } catch {
        if (requestId.current !== id) return;
        setMode('lobby');
        setNotice('Chưa mở được lượt xếp hạng. Thử lại hoặc chọn tập trên máy.');
        return;
      }
    }
    hits.current = Array(calibrate ? 8 : BEATS).fill(null);
    startTime.current = performance.now();
    setPractice(local); setElapsed(0); setMode(calibrate ? 'calibrate' : 'run');
  }

  function cancel() {
    requestId.current++;
    setMode('lobby'); setNotice('Đã dừng. Lượt chưa xong không ghi điểm.');
  }
  function finish() {
    const taps = hits.current;
    if (tuning) {
      const value = calibration(taps.filter((n): n is number => n !== null));
      setMeasured(value); setMode('lobby');
      setNotice(value === null ? 'Cần đủ 8 lần gõ gần tiếng phách. Hãy thử lại.' : 'Đã đo đủ 8 nhịp. Có thể thử lại trước khi lưu.');
      return;
    }
    const result = evaluate(taps, pattern.counters, seal);
    if (!best || result.score > bestScore) {
      const record = {day, seal, taps};
      setBest(record); safeStorage.setItem(bestKey, JSON.stringify(record));
    }
    setMode('result');
    setNotice('Lượt tập · Chỉ lưu trên thiết bị.');
    if (!ticket.current) return;
    const id = ++requestId.current;
    setNotice('Đang ghi điểm…');
    void serverSyncClient.daily({action:'submit', day, name, ...ticket.current, seal, taps}).then(data => {
      if (id !== requestId.current) return;
      setBoard(data); setNotice('Hạng tốt nhất hôm nay · #' + data.rank);
    }).catch(() => {
      if (id === requestId.current) setNotice('Không ghi được điểm lên bảng ngày. Kỷ lục trên máy vẫn được giữ.');
    });
  }

  useEffect(() => {
    if (!active) return;
    let frame: number, click = 0, warned = -1;
    function tick() {
      const time = performance.now() - startTime.current;
      if (time >= end) { finish(); return; }
      if (click < count && time >= target(click) - 95) {
        if (target(click) > time - 70) soundEngine.beatClick(target(click) - time, !tuning && pattern.counters.includes(click));
        click++;
      }
      if (!tuning) {
        const incoming = pattern.counters.find(i => target(i) >= time);
        if (incoming != null && incoming !== warned && target(incoming) - time <= 1150) {
          warned = incoming; soundEngine.warnCounter();
        }
      }
      setElapsed(time);
      frame = requestAnimationFrame(tick);
    }
    function hide() { if (document.hidden) cancel(); }
    frame = requestAnimationFrame(tick);
    document.addEventListener('visibilitychange', hide);
    return () => { cancelAnimationFrame(frame); document.removeEventListener('visibilitychange', hide); };
  }, [mode]);

  function tap() {
    if (!active) return;
    const time = Math.round(performance.now() - startTime.current - (tuning ? 0 : latency));
    const i = beatIndex(time);
    if (i < 0 || i >= count || hits.current[i] !== null) return;
    const delta = time - target(i);
    const previous = hits.current[i - 1];
    if (previous != null && PERIOD + delta - previous < 100) return;
    hits.current[i] = delta;
    const counter = !tuning && pattern.counters.includes(i) && Math.abs(delta) <= counterWindow;
    setFeedback(tuning ? 'Đã gõ ' + hits.current.filter(n => n !== null).length + '/8' :
      (counter ? 'Phản chấn' : Math.abs(delta) <= dailyWindow(seal) ? 'Chính nhịp' : delta < 0 ? 'Sớm' : 'Muộn') +
      ' · ' + (delta > 0 ? '+' : '') + delta + ' ms');
  }

  return (
    <dialog ref={dialog} aria-labelledby="daily-name"
      onCancel={e => { e.preventDefault(); active ? cancel() : close(); }}
      onKeyDown={e => {
        if (active && ['Space','KeyQ'].includes(e.code)) {
          e.preventDefault();
          if (!e.repeat) tap();
        } else if (mode === 'lobby' && /^[123]$/.test(e.key)) setChoice(Number(e.key)-1);
      }}
      className="pt-modal-sheet pt-grain m-auto w-[min(95vw,740px)] max-h-[94dvh] overflow-y-auto backdrop:bg-[#0d0b09]/85 font-sans-vn">
      <div className="p-5 sm:p-6 border-b border-pt-hairline bg-cover bg-center" style={{backgroundImage: 'linear-gradient(90deg, rgba(13,11,9,0.96) 0%, rgba(21,18,15,0.72) 100%), url(./assets/art/drops/drop01_boss_raid.webp)'}}>
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="pt-kicker">{day.split('-').reverse().join('.')} · 00:00 GIỜ VIỆT NAM</div>
            <h2 id="daily-name" className="pt-heading-display text-2xl sm:text-3xl font-bold mt-1">{tuning ? 'Hiệu chỉnh độ trễ' : 'Thiên Phạt mỗi ngày'}</h2>
          </div>
          <button type="button" className={button} onClick={active ? cancel : close}>{active ? 'Dừng' : 'Đóng'}</button>
        </div>
      </div>
      <div className="p-5 sm:p-6 space-y-5 text-sm">
        {active ? <>
          <div className="flex justify-between gap-2 text-pt-brass-bright pt-numeral">
            <span>{tuning ? 'Gõ theo tiếng phách' : (practice ? 'Luyện tập' : 'Xếp hạng') + ' · ' + seals[seal][0]}</span>
            <span>Nhịp {beat + 1}/{count}</span>
          </div>
          <div className="flex gap-0.5 h-2" aria-hidden>
            {hits.current.map((d,i) => <div key={i} className={'flex-1 ' + (d != null ? Math.abs(d) <= dailyWindow(seal) ? 'bg-pt-brass-bright' : 'bg-pt-brass-deep' : i === beat ? 'bg-pt-ivory-bright' : !tuning && pattern.counters.includes(i) ? 'bg-pt-cinnabar' : 'bg-pt-stone-hover')} />)}
          </div>
          <button autoFocus className="relative w-full overflow-hidden touch-none select-none cursor-pointer bg-pt-stone-deep rounded-[5px] border border-pt-hairline-strong py-6 sm:py-10"
            onPointerDown={e => { if (e.button === 0) { e.preventDefault(); tap(); } }}
            onClick={e => { if (e.detail === 0) tap(); }} aria-label="Gõ theo nhịp">
            <div className="h-24 relative grid place-items-center">
              <div className={'absolute size-24 rounded-full border-2 ' + (warning ? 'border-pt-cinnabar-bright' : 'border-pt-brass/65')} />
              {warning && <div className="absolute size-24 rounded-full border border-pt-cinnabar-bright motion-reduce:hidden" style={{transform:'scale('+(1+Math.max(0,until)/550)+')'}} />}
              <strong className={'relative text-lg ' + (warning ? 'text-pt-cinnabar-bright' : 'text-pt-brass-bright')}>
                {elapsed < INTRO - 300 ? Math.ceil((INTRO - elapsed)/PERIOD) : warning ? until > counterWindow ? 'Thiên phạt' : 'Gõ ngay' : Math.abs(target(beat)-elapsed)<85 ? 'Gõ' : '·'}
              </strong>
            </div>
            <div className="relative mx-5 mt-5 h-4 bg-pt-stone">
              <span className="absolute inset-y-0 bg-pt-brass-deep/80" style={{left: (50-windowPct)+'%', width:windowPct*2+'%'}} />
              {marker >= 0 && marker < 100 && <span className="absolute -inset-y-1 w-1 bg-pt-ivory-bright" style={{left:marker+'%'}} />}
              {ghostTap != null && <span className="absolute top-full mt-1 w-1 h-3 bg-pt-jade" style={{left: (50 + ghostTap/6)+'%'}} />}
            </div>
            <div className="mt-7 font-bold text-pt-brass-bright">{feedback || 'Chạm tại đây · Q hoặc phím cách'}</div>
          </button>
          {ghost && <p className="text-pt-jade">Vạch ngọc là bóng nhịp · {gap >= 0 ? '+' : ''}{gap} điểm sau {through} nhịp</p>}
          <div className="flex justify-between text-xs sm:text-sm pt-numeral text-pt-ash">
            {tuning ? 'Gõ tám lần theo phách hoặc khi vạch trắng qua giữa.' : <><span>{score.perfect} chính nhịp</span><span>{score.parries}/6 phản chấn</span><strong className="text-pt-ivory-bright">{score.score} điểm</strong></>}
          </div>
        </> : <>
          {mode === 'result' ? <div className="space-y-2.5">
            <div className="text-3xl font-display font-bold text-pt-brass-bright">{score.score.toLocaleString('vi-VN')} điểm</div>
            <p className="text-pt-ivory">{score.perfect}/90 chính nhịp · {score.parries}/6 phản chấn · {seals[seal][0]}</p>
            <p className="text-pt-ash">Kỷ lục trên máy hôm nay · {bestScore} điểm</p>
            <div className="pt-2">
              <button type="button" className={primary} onClick={() => {setMode('lobby'); setNotice('');}}>Chọn ấn và chơi lại</button>
            </div>
          </div> : <>
            <p className="text-pt-ivory/90 leading-relaxed">90 nhịp · 100 BPM · 6 lần Thiên Phạt. Mỗi nhịp chỉ tính nhát đầu tiên. Chính nhịp +100 điểm, phản chấn +300. Trang bị và sát thương lò chung không ảnh hưởng.</p>
            <div className="grid sm:grid-cols-3 gap-3">
              {pattern.choices.map((id,i) => <button type="button" key={id} aria-pressed={id === seal} disabled={mode === 'waiting'} onClick={() => setChoice(i)}
                className={'pt-tactile p-3.5 rounded-[5px] text-left border cursor-pointer ' + (id === seal ? 'bg-pt-stone-hover border-pt-brass' : 'border-pt-hairline bg-pt-stone-deep hover:border-pt-hairline-strong hover:bg-pt-stone')}>
                <img src={'./assets/art/ui/skills/skill_' + sealIcons[id] + '.webp'} alt="" className="size-10 rounded-[4px] float-left mr-3 sm:float-none sm:mb-2" />
                <strong className="text-pt-brass-bright">{i+1} · {seals[id][0]}</strong>
                <span className="block text-xs text-pt-ash mt-1 leading-relaxed">{seals[id][1]}</span>
              </button>)}
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <button type="button" className={primary} disabled={mode === 'waiting'} onClick={() => start(false,false)}>{mode === 'waiting' ? 'Đang kết nối…' : 'Thi xếp hạng'}</button>
              <button type="button" className={button} disabled={mode === 'waiting'} onClick={() => start(false,true)}>Tập trên máy</button>
            </div>
            <p className="text-xs text-pt-ash-muted">Khi thi, tên {name} và điểm cao nhất trên thiết bị sẽ hiện trên bảng ngày. Đổi thẻ trình duyệt sẽ dừng lượt.</p>
            <div className="pt-hairline-y py-3.5 space-y-3">
              <label className="flex gap-2 items-center text-pt-jade cursor-pointer">
                <input type="checkbox" checked={showGhost} onChange={e => {setShowGhost(e.target.checked);safeStorage.setItem(ghostKey,e.target.checked?'on':'off');}} />
                Bóng nhịp · {best ? 'Kỷ lục ' + bestScore + ' điểm' : 'Có sau lượt đầu tiên trong ngày'}
              </label>
              <div className="flex flex-wrap items-center gap-2.5 text-pt-ash">
                <button type="button" className={button} disabled={mode === 'waiting'} onClick={() => start(true,true)}>Đo độ trễ · 8 nhịp</button>
                <span className="pt-numeral text-pt-ivory">Đang bù {latency} ms</span>
                <button type="button" className="underline cursor-pointer text-xs text-pt-ash hover:text-pt-brass-bright" onClick={() => {onLatency(0); setMeasured(null);setNotice('Đã đặt lại độ trễ.');}}>Đặt lại</button>
                {measured != null && <button type="button" className={primary} onClick={() => {onLatency(measured); setMeasured(null);setNotice('Đã áp dụng cho cả lò rèn và thử thách.');}}>Lưu {measured} ms</button>}
              </div>
            </div>
          </>}
          <div role="status" className="text-pt-brass text-sm">{notice}</div>
          {board?.day === day && <div className="pt-1">
            <h3 className="pt-heading-display text-lg font-bold mb-2">Bảng ngày</h3>
            {!board.top.length && <p className="text-pt-ash-muted">Chưa có lượt ghi điểm.</p>}
            {board.top.map((r,i) => <div key={i} className="flex gap-3 border-t border-pt-hairline-subtle py-2.5 pt-numeral">
              <span className="text-pt-ash-muted w-6">{board.top.findIndex(x=>x.score===r.score)+1}</span><span className="flex-1 truncate text-pt-ivory">{r.name}</span>
              <span className="text-pt-brass-bright font-semibold">{r.score}</span>
            </div>)}
          </div>}
        </>}
      </div>
    </dialog>
  );
}

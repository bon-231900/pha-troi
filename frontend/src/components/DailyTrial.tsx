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
const button = 'rounded border border-[#ccaa6f]/45 px-3 py-2 text-sm text-[#f6d28c] cursor-pointer hover:bg-[#c59642]/10';
const primary = 'rounded bg-[#e3b664] px-5 py-3 font-bold text-[#0a0e18] cursor-pointer hover:bg-[#f5cf8e] disabled:opacity-50';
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
      className="m-auto w-[min(95vw,720px)] max-h-[94dvh] overflow-y-auto rounded-md border border-[#c69a55]/55 bg-[#080d17] text-[#f1e9d6] backdrop:bg-black/80 font-sans-vn">
      <div className="p-4 sm:p-6 border-b border-[#d4a24c]/30 bg-cover bg-center" style={{backgroundImage: 'linear-gradient(90deg,#060914f5,#06091477), url(./assets/art/drops/drop01_boss_raid.webp)'}}>
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] tracking-widest text-[#f0c472]">{day.split('-').reverse().join('.')} · 00:00 GIỜ VIỆT NAM</div>
            <h2 id="daily-name" className="font-display text-2xl sm:text-3xl mt-1">{tuning ? 'Hiệu chỉnh độ trễ' : 'Thiên Phạt mỗi ngày'}</h2>
          </div>
          <button className={button} onClick={active ? cancel : close}>{active ? 'Dừng' : 'Đóng'}</button>
        </div>
      </div>
      <div className="p-4 sm:p-6 space-y-4 text-sm">
        {active ? <>
          <div className="flex justify-between gap-2 text-[#edc580] tabular-nums">
            <span>{tuning ? 'Gõ theo tiếng phách' : (practice ? 'Luyện tập' : 'Xếp hạng') + ' · ' + seals[seal][0]}</span>
            <span>Nhịp {beat + 1}/{count}</span>
          </div>
          <div className="flex gap-0.5 h-2" aria-hidden>
            {hits.current.map((d,i) => <div key={i} className={'flex-1 ' + (d != null ? Math.abs(d) <= dailyWindow(seal) ? 'bg-[#edc580]' : 'bg-[#c97a55]' : i === beat ? 'bg-white' : !tuning && pattern.counters.includes(i) ? 'bg-[#b64d31]' : 'bg-[#343a49]')} />)}
          </div>
          <button autoFocus className="relative w-full overflow-hidden touch-none select-none cursor-pointer bg-[#0e1522] rounded-md border border-[#ccaa6f]/40 py-6 sm:py-10"
            onPointerDown={e => { if (e.button === 0) { e.preventDefault(); tap(); } }}
            onClick={e => { if (e.detail === 0) tap(); }} aria-label="Gõ theo nhịp">
            <div className="h-24 relative grid place-items-center">
              <div className={'absolute size-24 rounded-full border-2 ' + (warning ? 'border-[#f47a44]' : 'border-[#c89e5d]/60')} />
              {warning && <div className="absolute size-24 rounded-full border border-[#ff713d] motion-reduce:hidden" style={{transform:'scale('+(1+Math.max(0,until)/550)+')'}} />}
              <strong className={'relative text-lg ' + (warning ? 'text-[#ff9860]' : 'text-[#f3cf87]')}>
                {elapsed < INTRO - 300 ? Math.ceil((INTRO - elapsed)/PERIOD) : warning ? until > counterWindow ? 'Thiên phạt' : 'Gõ ngay' : Math.abs(target(beat)-elapsed)<85 ? 'Gõ' : '·'}
              </strong>
            </div>
            <div className="relative mx-5 mt-5 h-4 bg-[#252f42]">
              <span className="absolute inset-y-0 bg-[#996635]" style={{left: (50-windowPct)+'%', width:windowPct*2+'%'}} />
              {marker >= 0 && marker < 100 && <span className="absolute -inset-y-1 w-1 bg-white" style={{left:marker+'%'}} />}
              {ghostTap != null && <span className="absolute top-full mt-1 w-1 h-3 bg-[#8fd0cf]" style={{left: (50 + ghostTap/6)+'%'}} />}
            </div>
            <div className="mt-7 font-bold text-[#f3cf87]">{feedback || 'Chạm tại đây · Q hoặc phím cách'}</div>
          </button>
          {ghost && <p className="text-[#8fd0cf]">Vạch xanh là bóng nhịp · {gap >= 0 ? '+' : ''}{gap} điểm sau {through} nhịp</p>}
          <div className="flex justify-between text-xs sm:text-sm tabular-nums">
            {tuning ? 'Gõ tám lần theo phách hoặc khi vạch trắng qua giữa.' : <><span>{score.perfect} chính nhịp</span><span>{score.parries}/6 phản chấn</span><strong>{score.score} điểm</strong></>}
          </div>
        </> : <>
          {mode === 'result' ? <div className="space-y-2">
            <div className="text-3xl font-display text-[#f0c472]">{score.score.toLocaleString('vi-VN')} điểm</div>
            <p>{score.perfect}/90 chính nhịp · {score.parries}/6 phản chấn · {seals[seal][0]}</p>
            <p>Kỷ lục trên máy hôm nay · {bestScore} điểm</p>
            <button className={primary} onClick={() => {setMode('lobby'); setNotice('');}}>Chọn ấn và chơi lại</button>
          </div> : <>
            <p>90 nhịp · 100 BPM · 6 lần Thiên Phạt. Mỗi nhịp chỉ tính nhát đầu tiên. Chính nhịp +100 điểm, phản chấn +300. Trang bị và sát thương lò chung không ảnh hưởng.</p>
            <div className="grid sm:grid-cols-3 gap-2">
              {pattern.choices.map((id,i) => <button key={id} aria-pressed={id === seal} disabled={mode === 'waiting'} onClick={() => setChoice(i)}
                className={'p-3 rounded text-left border cursor-pointer ' + (id === seal ? 'bg-[#302519] border-[#e3b664]' : 'border-[#49402e] bg-[#101625]')}>
                <img src={'./assets/art/ui/skills/skill_' + sealIcons[id] + '.webp'} alt="" className="size-10 rounded float-left mr-3 sm:float-none sm:mb-2" />
                <strong className="text-[#efc279]">{i+1} · {seals[id][0]}</strong>
                <span className="block text-xs mt-1 leading-relaxed">{seals[id][1]}</span>
              </button>)}
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <button className={primary} disabled={mode === 'waiting'} onClick={() => start(false,false)}>{mode === 'waiting' ? 'Đang kết nối…' : 'Thi xếp hạng'}</button>
              <button className={button} disabled={mode === 'waiting'} onClick={() => start(false,true)}>Tập trên máy</button>
            </div>
            <p className="text-xs text-[#bbb7ad]">Khi thi, tên {name} và điểm cao nhất trên thiết bị sẽ hiện trên bảng ngày. Đổi thẻ trình duyệt sẽ dừng lượt.</p>
            <div className="border-y border-[#c69a55]/25 py-3 space-y-3">
              <label className="flex gap-2 items-center text-[#9ed9d6] cursor-pointer">
                <input type="checkbox" checked={showGhost} onChange={e => {setShowGhost(e.target.checked);safeStorage.setItem(ghostKey,e.target.checked?'on':'off');}} />
                Bóng nhịp · {best ? 'Kỷ lục ' + bestScore + ' điểm' : 'Có sau lượt đầu tiên trong ngày'}
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <button className={button} disabled={mode === 'waiting'} onClick={() => start(true,true)}>Đo độ trễ · 8 nhịp</button>
                <span>Đang bù {latency} ms</span>
                <button className="underline cursor-pointer text-xs" onClick={() => {onLatency(0); setMeasured(null);setNotice('Đã đặt lại độ trễ.');}}>Đặt lại</button>
                {measured != null && <button className={primary} onClick={() => {onLatency(measured); setMeasured(null);setNotice('Đã áp dụng cho cả lò rèn và thử thách.');}}>Lưu {measured} ms</button>}
              </div>
            </div>
          </>}
          <div role="status" className="text-[#edc580] text-sm">{notice}</div>
          {board?.day === day && <div>
            <h3 className="text-lg font-display">Bảng ngày</h3>
            {!board.top.length && <p className="text-[#c7c3bb]">Chưa có lượt ghi điểm.</p>}
            {board.top.map((r,i) => <div key={i} className="flex gap-3 border-t border-white/10 py-2 tabular-nums">
              <span>{board.top.findIndex(x=>x.score===r.score)+1}</span><span className="flex-1 truncate">{r.name}</span>
              <span className="text-[#efc279]">{r.score}</span>
            </div>)}
          </div>}
        </>}
      </div>
    </dialog>
  );
}

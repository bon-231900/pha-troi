import type { CommunityPanoramicForgeCanvasHandle as Stage } from './stageTypes';

const styles = {
  normal: [24, '#ece5d8', 0.83],
  great: [28, '#f0cf88', 0.9],
  perfect: [38, '#f7d98c', 1.16],
  crit: [42, '#ff7355', 1.16],
  double: [46, '#ff7355', 1.28],
  glance: [21, '#a88a7a', 0.58],
  auto: [20, '#c8a25a', 0.72],
} as const;

type Tier = keyof typeof styles;
type Hit = { tier: Tier; amount: string; factor: string; age: number; side: number };
type Context = CanvasRenderingContext2D;
const ink = '#0d0b09';
const digits = new Intl.NumberFormat('vi-VN');
const clamp = (n: number) => Math.max(0, Math.min(1, n));

function drawRibbon(c: Context, title: string, detail: string, positive: boolean, width: number) {
  const mobile = width < 1280;
  const w = Math.min(width - 24, mobile ? 364 : 296);
  const h = mobile ? 41 : 65;
  const accent = positive ? '#c8a25a' : '#da5f4b';
  c.translate(-w, 0);
  const wash = c.createLinearGradient(0, 0, w, 0);
  wash.addColorStop(0, 'rgba(13,11,9,0.68)');
  wash.addColorStop(0.18, ink);
  wash.addColorStop(1, '#1c1814');
  c.fillStyle = wash;
  c.beginPath();
  c.moveTo(12, 0);
  for (const [x,y] of [[w,0],[w,h],[1,h],[17,h-7],[4,h-4],[13,h*0.45],[0,h*0.7],[18,5],[7,8]]) c.lineTo(x,y);
  c.fill();
  c.fillStyle = accent;
  c.fillRect(19, 0, w-19, 1);
  c.fillRect(9, h-1, w-9, 1);
  c.fillRect(w-4, 0, 4, h);
  c.textAlign = 'right';
  c.textBaseline = 'middle';
  c.font = `bold ${mobile ? 15 : 19}px "Playfair Display", Georgia, serif`;
  c.fillStyle = positive ? '#f7d98c' : '#ff987d';
  c.fillText(title, w-14, h*0.34, w-42);
  c.font = `${mobile ? 10 : 11}px Consolas, monospace`;
  c.fillStyle = '#ece5d8';
  c.fillText(detail, w-14, h*0.76, w-39);
}

function paintHit(c: Context, hit: Hit, stamp: HTMLImageElement, narrow: boolean) {
  const {tier, age, amount, factor} = hit;
  const [size, color, life] = styles[tier];
  const crit = tier === 'crit' || tier === 'double';
  const heavy = crit || tier === 'perfect';
  const pop = heavy ? 0.42 : tier === 'great' ? 0.22 : 0.07;
  const rise = clamp(age / (heavy ? 0.11 : 0.07));
  const settle = clamp((age - 0.11) / 0.24);
  const scale = 0.5 + rise * (0.5 + pop * (1-settle)**2 * Math.cos(settle*5));
  const k = narrow ? Math.min(scale, 1.18) * (heavy ? 0.74 : 0.9) : scale;
  c.scale(k,k);
  c.globalAlpha = clamp((life-age) / 0.26);
  c.lineJoin = 'round';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `900 ${size}px Georgia, serif`;
  const width = Math.min(heavy ? 129 : 107, c.measureText(amount).width);
  if (heavy) {
    c.save();
    c.globalAlpha *= clamp(1-age/0.48);
    if (crit) c.rotate(-0.44);
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(-84, 4);
    c.lineTo(26,crit ? -8 : 1);
    c.lineTo(90, -2);
    c.lineTo(8,crit ? 8 : 4);
    c.fill();
    c.restore();
    const metal = c.createLinearGradient(0,-size*0.43,0,size*0.4);
    metal.addColorStop(0,crit ? '#ff7355' : '#fff6d4');
    metal.addColorStop(0.53,crit ? '#ff985c' : color);
    metal.addColorStop(1,crit ? '#f7d98c' : '#c58b38');
    c.fillStyle = metal;
    c.lineWidth = 7;
    c.strokeStyle = '#8a6c34';
    c.strokeText(amount,0,0,width);
    if (stamp.naturalWidth) c.drawImage(stamp,-60,-size/2-39,120,40);
  } else c.fillStyle = color;
  c.strokeStyle = ink;
  c.lineWidth = heavy ? 5 : 3;
  c.strokeText(amount,0,0,width);
  c.fillText(amount,0,0,width);
  const label = crit ? factor : tier === 'glance' ? 'DỘI BÚA' : tier === 'auto' ? 'KHÔI LỖI' : '';
  if (label) {
    c.font = 'bold 12px Consolas, monospace';
    const half = c.measureText(label).width/2+6;
    c.translate(0,size/2+10);
    c.fillStyle = ink;
    c.lineWidth = 1;
    c.strokeStyle = color;
    c.beginPath();
    c.roundRect(-half,-10,half*2,20,4);
    c.fill();
    c.stroke();
    c.fillStyle = crit ? '#f7d98c' : color;
    c.fillText(label,0,1);
  }
}

export function createCombatOverlay(base: string) {
  const gold = new Image(), red = new Image();
  gold.src = base + 'assets/art/ui/badge_hoang_kim.webp';
  red.src = base + 'assets/art/ui/badge_bao_kich.webp';
  const hits: Hit[] = [];
  let side = -1;
  let ribbon: {title: string; detail: string; positive: boolean; age: number} | undefined;
  function add(tier: Tier, damage: number, factor = 1) {
    if (tier !== 'auto') side *= -1;
    hits.unshift({tier, amount: digits.format(Math.round(damage)), age: 0,
      factor: '×' + Number(factor.toFixed(2)), side: tier === 'auto' ? 0 : side});
    if (hits.length > 16) hits.pop();
  }
  const spawn: Stage['spawnCombatNumber'] = (damage,grade,factor,crit,golden) => {
    const perfect = golden || grade === 'PERFECT';
    add(grade === 'GLANCING' ? 'glance' : crit ? perfect ? 'double' : 'crit'
      : perfect ? 'perfect' : grade === 'GREAT' ? 'great' : 'normal',damage,factor);
  };
  const announce: Stage['spawnCombatText'] = (title,detail,_color,_glow,positive) => {
    ribbon = {title: title.replace(/\.$/,''), detail, positive, age: 0};
  };
  function draw(c: Context, w: number, h: number, dt: number, warning: number) {
    const narrow = w < 768;
    const ceiling = [Infinity, Infinity, Infinity];
    // Newest strikes own the impact lane. Displace older labels towards the rim.
    for (let i = 0; i < hits.length;) {
      const hit = hits[i];
      const t = (hit.age += dt) / styles[hit.tier][2];
      if (t >= 1) { hits.splice(i,1); continue; }
      i++;
      const heavy = styles[hit.tier][0] >= 38;
      const auto = hit.side === 0;
      const arc = hit.tier === 'glance' ? -36*t : (narrow ? 46 : 100)*(2*t-t*t);
      const dx = narrow ? w*0.316 + 10*t : Math.min(w*0.276, 194+82*t);
      const x = auto ? w-(narrow ? 48 : 78) : w/2 + hit.side*dx;
      let y = auto ? h*0.84-26*t : h*(narrow ? hit.side > 0 ? 0.69 : 0.56 : 0.62)-arc;
      if (warning && hit.side === 1) y = Math.max(y,h*0.68);
      const lane = hit.side+1;
      const half = heavy ? narrow ? 40 : 58 : hit.tier === 'normal' || hit.tier === 'great' ? 19 : 33;
      y = Math.min(y,ceiling[lane]-half);
      if (auto && narrow && y < h*0.78) continue;
      if (warning && hit.side === 1 && y < h*0.65) continue;
      if (y < (narrow ? h*0.44 : 205)+half) continue;
      ceiling[lane] = y-half-6;
      c.save();
      c.translate(x,y);
      paintHit(c,hit,hit.tier === 'perfect' ? gold : red,narrow);
      c.restore();
    }
    if (ribbon && (ribbon.age += dt) > 2.1) ribbon = undefined;
    if (ribbon) {
      const alpha = clamp(Math.min(ribbon.age/0.14,(2.1-ribbon.age)/0.36));
      c.save();
      c.globalAlpha = alpha;
      c.translate(w-(narrow ? 12 : 22)+42*(1-alpha)**2,w < 1280 ? 156 : 146);
      drawRibbon(c,ribbon.title,ribbon.detail,ribbon.positive,w);
      c.restore();
    }
    const coverOracle = w < 1280 && !!ribbon;
    if (coverOracle !== c.canvas.hasAttribute('data-announcing')) {
      c.canvas.toggleAttribute('data-announcing', coverOracle);
    }
  }
  return {spawn, announce, auto: (damage: number) => add('auto',damage), draw,
    reset() { hits.length = 0; ribbon = undefined; side = -1; }};
}


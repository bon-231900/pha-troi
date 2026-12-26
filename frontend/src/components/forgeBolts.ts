import { Vector3 } from 'three';
import type { StanceKey } from '../game/rules';

export const strikeInk = {
  Q: { core: '#fff8e7', glow: '#e3bc70' },
  W: { core: '#f59e0b', glow: '#d4523b' },
  E: { core: '#f5db95', glow: '#c8a25a' },
  R: { core: '#fff8e7', glow: '#b84231' },
};

type Point = { x: number; y: number };
type Path = { points: Point[]; width: number; ink: typeof strikeInk.Q };
type Bolt = { from: Vector3; paths: Path[]; age: number; strength: number; heavy: boolean };

// Normalized polyline, projected anew at both ends so camera shake and recoil never detach it.
function split(a: Point, b: Point, depth: number, out: Point[]) {
  if (!depth) { out.push(b); return; }
  const mid = {
    x: (a.x + b.x) / 2 + (Math.random() - 0.5) * (b.y - a.y) * 0.31,
    y: (a.y + b.y) / 2,
  };
  split(a, mid, depth - 1, out);
  split(mid, b, depth - 1, out);
}

function branch(bend: number, ink: Path['ink'], width: number) {
  const points = [{x: 0, y: 0}];
  split(points[0], {x: 0, y: 1}, 5, points);
  for (const p of points) p.x += bend * Math.sin(Math.PI * p.y);
  const paths = [{ points, ink, width }];
  for (const i of [7, 15, 21]) {
    const root = points[i];
    const fork = [root];
    split(root, {x: root.x + (i === 15 ? -1 : 1) * (0.09 + Math.random() * 0.12), y: root.y + 0.21}, 3, fork);
    paths.push({points: fork, ink, width: width * 0.4});
  }
  return paths;
}

function paint(ctx: CanvasRenderingContext2D, a: Point, b: Point, path: Path, strength: number, progress = 1) {
  const span = Math.hypot(b.x - a.x, b.y - a.y);
  ctx.beginPath();
  ctx.lineJoin = 'bevel';
  for (const p of path.points) {
    if (p.y > progress) break;
    ctx.lineTo(a.x + (b.x - a.x) * p.y + span * p.x, a.y + (b.y - a.y) * p.y);
  }
  const alpha = ctx.globalAlpha;
  ctx.strokeStyle = path.ink.glow;
  ctx.globalAlpha = alpha * 0.16;
  ctx.lineWidth = 6 * path.width * strength;
  ctx.stroke();
  ctx.globalAlpha = alpha * 0.8;
  ctx.lineWidth = 2.5 * path.width * strength;
  ctx.stroke();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = path.ink.core;
  ctx.lineWidth = path.width * strength;
  ctx.stroke();
}

export function forgeBolts(project: (v: Vector3, out: Point) => boolean) {
  const live: Bolt[] = [];
  const target = {x:0,y:0}, source = {x:0,y:0};
  const counter = branch(0, {glow:'#b84231',core:'#ff7152'}, 2);
  function strike(from: Vector3, stance: StanceKey, strength = 1, heavy = false) {
    const paths = branch(strength >= 0.8 ? 0.05 : 0, strikeInk[stance], 2.6);
    if (heavy) paths.push(...branch(-0.085, strikeInk.R, 1.65), ...branch(0.19, strikeInk.Q, 1.8));
    if (live.length >= 28) live.shift();
    live.push({from: from.clone(), paths, age: 0, strength, heavy});
  }
  function draw(ctx: CanvasRenderingContext2D, dt: number, core: Vector3, anvil: Vector3,
    warning: number, w: number, h: number) {
    if (!project(core, target)) return;
    ctx.save();
    if (live.some(b => b.heavy && b.age < 0.072)) {
      ctx.fillStyle = 'rgba(13,11,9,0.26)';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.globalCompositeOperation = 'lighter';
    if (warning > 0 && project(anvil, source)) {
      ctx.globalAlpha = 0.5 + warning * 0.5;
      ctx.strokeStyle = '#d4523b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(target.x,target.y,30 + (1-warning)*55,0,Math.PI*2);
      ctx.stroke();
      for (const path of counter) paint(ctx, target, source, path, 0.85, Math.min(1, warning * 1.12));
    }
    for (let i = live.length - 1; i >= 0; i--) {
      const b = live[i];
      const t = b.age / 0.36;
      if (t >= 1) { live.splice(i,1); continue; }
      b.age += dt;
      if (!project(b.from,source)) continue;
      ctx.globalAlpha = Math.min(1, (1-t) * 1.55) * Math.min(1, b.strength);
      for (const path of b.paths) paint(ctx,source,target,path,b.strength);
      const radius = (18 + 78 * t) * b.strength;
      ctx.strokeStyle = b.paths[0].ink.glow;
      ctx.lineWidth = 2.5 * (1-t);
      ctx.beginPath();
      ctx.arc(target.x,target.y,radius,0,2*Math.PI);
      ctx.stroke();
      if (b.strength < 0.8) continue;
      const light = ctx.createRadialGradient(target.x,target.y,0,target.x,target.y,56);
      light.addColorStop(0,'#fff8e7');
      light.addColorStop(0.36,'#e3bc70a0');
      light.addColorStop(1,'#b8423100');
      ctx.fillStyle = light;
      ctx.fillRect(target.x-56,target.y-56,112,112);
      ctx.strokeStyle = '#e3bc70';
      ctx.beginPath();
      for (let j = 0; j < 21; j++) {
        const angle = j*2.4;
        const dx = Math.cos(angle), dy = Math.sin(angle);
        const r = (0.55 + j%6*0.17)*radius;
        ctx.moveTo(target.x+dx*r,target.y+dy*r);
        ctx.lineTo(target.x+dx*(r+4+j%5*3),target.y+dy*(r+4+j%5*3));
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  return { strike, draw, clear: () => {live.length=0;} };
}

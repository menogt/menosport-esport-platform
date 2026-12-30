import { FX_COLORS, clamp, reducedMotion } from "./motion";

/**
 * One canvas over the page for short bursts. Its signature is the branch: a wire
 * that shoots out, turns at right angles like a bracket, may split, and ends in a slot.
 * The canvas only exists and only draws while something is alive.
 */
type Particle = { born: number; life: number; draw: (context: CanvasRenderingContext2D, progress: number, age: number) => void };
type Point = [number, number];

const LAYER_Z = 95;
let canvas: HTMLCanvasElement | null = null;
let context: CanvasRenderingContext2D | null = null;
let frame = 0;
let particles: Particle[] = [];

const random = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T,>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)]!;
const easeOut = (t: number) => 1 - Math.pow(1 - t, 4);

function resize() {
  if (!canvas || !context) return;
  const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(window.innerWidth * ratio);
  canvas.height = Math.round(window.innerHeight * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function start() {
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.dataset.fx = "";
    canvas.style.cssText = `position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:${LAYER_Z}`;
    context = canvas.getContext("2d");
    document.body.appendChild(canvas);
    window.addEventListener("resize", resize);
    resize();
  }
  if (!frame) frame = requestAnimationFrame(tick);
}

function stop() {
  window.removeEventListener("resize", resize);
  canvas?.remove();
  canvas = context = null;
  frame = 0;
}

function tick(now: number) {
  if (!context) return;
  context.clearRect(0, 0, window.innerWidth, window.innerHeight);
  particles = particles.filter(particle => now - particle.born < particle.life);
  for (const particle of particles) {
    const age = now - particle.born;
    if (age < 0) continue;
    context.save();
    particle.draw(context, clamp(age / particle.life), age / 1000);
    context.restore();
  }
  if (particles.length) frame = requestAnimationFrame(tick);
  else stop();
}

let lastPress: Point | null = null;
if (typeof window !== "undefined") window.addEventListener("pointerdown", event => { lastPress = [event.clientX, event.clientY]; }, { passive: true, capture: true });

const add = (particle: Particle) => { particles.push(particle); start(); };

/** Strokes the part of a polyline between two distances. Returns the point reached. */
function strokeBetween(ctx: CanvasRenderingContext2D, points: Point[], from: number, to: number): Point {
  let walked = 0;
  let head = points[0]!;
  let drawing = false;
  ctx.beginPath();
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1]!;
    const [bx, by] = points[i]!;
    const length = Math.abs(bx - ax) + Math.abs(by - ay);
    const start = clamp((from - walked) / length);
    const end = clamp((to - walked) / length);
    if (end > start) {
      if (!drawing) ctx.moveTo(ax + (bx - ax) * start, ay + (by - ay) * start);
      drawing = true;
      head = [ax + (bx - ax) * end, ay + (by - ay) * end];
      ctx.lineTo(head[0], head[1]);
    }
    walked += length;
  }
  ctx.stroke();
  return head;
}

function branch(x: number, y: number, direction: 0 | 1 | 2 | 3, color: string, reach: number, delay: number, splits = 1) {
  const points: Point[] = [[x, y]];
  let [cx, cy] = [x, y];
  let heading = direction as number;
  const turns = Math.round(random(2, 4));
  let total = 0;
  for (let i = 0; i < turns; i++) {
    const length = reach * random(i ? 0.16 : 0.3, i ? 0.42 : 0.6);
    cx += [1, 0, -1, 0][heading]! * length;
    cy += [0, 1, 0, -1][heading]! * length;
    points.push([cx, cy]);
    total += length;
    if (splits > 0 && i === 0 && Math.random() < 0.7) branch(cx, cy, (((heading + (Math.random() < 0.5 ? 1 : 3)) % 4) as 0 | 1 | 2 | 3), color, reach * 0.6, delay + 130, splits - 1);
    heading = i % 2 ? direction : (heading + (Math.random() < 0.5 ? 1 : 3)) % 4;
  }
  const width = random(2.5, 4.5);
  add({
    born: performance.now() + delay,
    life: random(760, 1080),
    draw(ctx, t) {
      const head = easeOut(clamp(t / 0.72)) * total;
      const tail = Math.pow(clamp((t - 0.34) / 0.66), 2.2) * total;
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineJoin = "miter";
      const [hx, hy] = strokeBetween(ctx, points, tail, head);
      const settle = clamp((t - 0.42) / 0.18);
      const leave = 1 - clamp((t - 0.8) / 0.2);
      ctx.fillStyle = color;
      const w = 5 + settle * 19;
      const h = 5 + settle * 5;
      ctx.globalAlpha = leave;
      ctx.fillRect(hx - w / 2, hy - h / 2, w, h);
    },
  });
}

function shard(x: number, y: number, color: string, power: number) {
  const angle = random(0, Math.PI * 2);
  const speed = random(160, 620) * power;
  const [vx, vy] = [Math.cos(angle) * speed, Math.sin(angle) * speed - 160 * power];
  const size = random(5, 13);
  const spin = random(-9, 9);
  const long = Math.random() < 0.4;
  add({
    born: performance.now(),
    life: random(620, 1050),
    draw(ctx, t, age) {
      const drag = 1 - 0.42 * t;
      ctx.translate(x + vx * age * drag, y + vy * age * drag + 620 * age * age);
      ctx.rotate(spin * age);
      ctx.scale(1 - t * t, (1 - t * t) * Math.cos(age * spin));
      ctx.fillStyle = color;
      if (long) ctx.fillRect(-size, -size * 0.28, size * 2, size * 0.56);
      else { ctx.beginPath(); ctx.moveTo(0, -size); ctx.lineTo(size, size * 0.8); ctx.lineTo(-size, size * 0.6); ctx.fill(); }
    },
  });
}

export type BurstOptions = { colors?: readonly string[]; power?: number; branches?: number; shards?: number };

export const fx = {
  /** Wires and fragments thrown out from a point. */
  burst(x: number, y: number, { colors = [FX_COLORS.apricot, FX_COLORS.text], power = 1, branches = 9, shards = 22 }: BurstOptions = {}) {
    if (reducedMotion()) return;
    const reach = Math.min(window.innerWidth, 900) * 0.3 * power;
    for (let i = 0; i < branches; i++) branch(x, y, (i % 4) as 0 | 1 | 2 | 3, pick(colors), reach * random(0.7, 1.2), i * 14);
    for (let i = 0; i < shards; i++) shard(x, y, pick(colors), power);
  },

  /** A burst from the middle of an element, plus its own outline flying outwards. */
  from(element: Element | null | undefined, options: BurstOptions = {}) {
    if (!element || reducedMotion()) return;
    const box = element.getBoundingClientRect();
    if (!box.width || box.bottom < 0 || box.top > window.innerHeight) return;
    const color = options.colors?.[0] ?? FX_COLORS.apricot;
    add({
      born: performance.now(),
      life: 560,
      draw(ctx, t) {
        const grow = easeOut(t) * 46;
        ctx.globalAlpha = 1 - t;
        ctx.strokeStyle = color;
        ctx.lineWidth = 4 * (1 - t) + 0.5;
        ctx.strokeRect(box.left - grow, box.top - grow * 0.6, box.width + grow * 2, box.height + grow * 1.2);
      },
    });
    fx.burst(box.left + box.width / 2, box.top + box.height / 2, options);
  },

  /** A burst where the visitor last pressed, or from the focused control when they use a keyboard. For small successes such as a like. */
  fromPress(options: BurstOptions = {}) {
    const focused = document.activeElement;
    const box = focused && focused !== document.body && focused.matches("button, a, [role=button]") ? focused.getBoundingClientRect() : null;
    const [x, y] = box?.width ? [box.left + box.width / 2, box.top + box.height / 2] : lastPress ?? [window.innerWidth / 2, window.innerHeight / 2];
    fx.burst(x, y, { power: 0.55, branches: 7, shards: 16, ...options });
  },

  /** The four ticks a shooter shows when a shot lands. */
  hit(x: number, y: number, color: string = FX_COLORS.text) {
    if (reducedMotion()) return;
    add({
      born: performance.now(),
      life: 240,
      draw(ctx, t) {
        const inner = 7 + easeOut(t) * 9;
        ctx.globalAlpha = 1 - t;
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.5;
        for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
          ctx.beginPath();
          ctx.moveTo(x + sx * inner, y + sy * inner);
          ctx.lineTo(x + sx * (inner + 8), y + sy * (inner + 8));
          ctx.stroke();
        }
      },
    });
  },
};

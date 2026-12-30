// 墨迹引擎。所有笔画都是「中心线 + 变化的笔宽」，输出成可以画到一半的 SVG 轮廓。
//
// 笔画用一种很短的字符串描述：
//   "0,0 10,5 20,0"      三个点，平滑曲线穿过
//   "0,0 10,5! 20,0"     中间那个点是尖角
//   "... | ..."          抬笔，另起一笔

export type P = [number, number];
export type Sample = { x: number; y: number; w: number };

export interface Stroke {
  runs: Sample[][]; // 每段是一条平滑曲线，段与段之间是尖角
  len: number;
  tone: Tone;
}

/** ink 人的笔，ai 它的笔，soft 圈选，shade 灰色马克笔，hi 荧光笔 */
export type Tone = 'ink' | 'ai' | 'soft' | 'shade' | 'hi';

export interface Pen {
  w?: number; // 笔宽
  tone?: Tone;
  wobble?: number; // 手抖幅度，0 为完全稳定
  taper?: number; // 收笔时变细的程度，0 为不变
}

// ---- 可复现的随机数 ----

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hash = (n: number[]) => n.reduce((a, v) => (Math.imul(a, 31) + Math.round(v * 10)) | 0, 7) >>> 0;

function noise1(seed: number) {
  const r = rng(seed);
  const v = Array.from({ length: 64 }, () => r() * 2 - 1);
  return (t: number) => {
    const i = Math.floor(t);
    const f = t - i;
    const u = f * f * (3 - 2 * f);
    return v[i & 63] * (1 - u) + v[(i + 1) & 63] * u;
  };
}

// ---- 解析与平滑 ----

export function parse(d: string): { p: P; corner: boolean }[][] {
  return d.split('|').map((s) =>
    s
      .trim()
      .split(/\s+/)
      .filter((t) => t && t !== '!')
      .map((t) => {
        const corner = t.endsWith('!');
        const [x, y] = t.replace('!', '').split(',').map(Number);
        return { p: [x, y] as P, corner };
      }),
  );
}

/** 向心 Catmull-Rom，不会在急弯处打结 */
function smooth(pts: P[], step: number): P[] {
  if (pts.length < 2) return pts;
  const out: P[] = [];
  const at = (i: number): P => {
    if (i < 0) return [2 * pts[0][0] - pts[1][0], 2 * pts[0][1] - pts[1][1]];
    if (i >= pts.length) {
      const a = pts[pts.length - 1];
      const b = pts[pts.length - 2];
      return [2 * a[0] - b[0], 2 * a[1] - b[1]];
    }
    return pts[i];
  };
  const knot = (a: P, b: P) => Math.max(Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])), 1e-3);
  for (let i = 0; i < pts.length - 1; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const t0 = 0;
    const t1 = t0 + knot(p0, p1);
    const t2 = t1 + knot(p1, p2);
    const t3 = t2 + knot(p2, p3);
    const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = t1 + ((t2 - t1) * k) / n;
      const mix = (a: P, b: P, ta: number, tb: number): P => {
        const u = (t - ta) / (tb - ta);
        return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
      };
      const a1 = mix(p0, p1, t0, t1);
      const a2 = mix(p1, p2, t1, t2);
      const a3 = mix(p2, p3, t2, t3);
      out.push(mix(mix(a1, a2, t0, t2), mix(a2, a3, t1, t3), t1, t2));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

// ---- 生成笔画 ----

export function makeStroke(nodes: { p: P; corner: boolean }[], pen: Pen = {}): Stroke {
  const { w = 4, tone = 'ink', wobble = 1, taper = 0.35 } = pen;
  const seed = hash(nodes.flatMap((n) => n.p));
  const nx = noise1(seed);
  const ny = noise1(seed + 1);
  const nw = noise1(seed + 2);

  const pieces: P[][] = [[]];
  nodes.forEach((n, i) => {
    pieces[pieces.length - 1].push(n.p);
    if (n.corner && i > 0 && i < nodes.length - 1) pieces.push([n.p]);
  });
  const step = Math.max(1.2, Math.min(3, w * 0.5));
  const lines = pieces.map((p) => smooth(p, step));

  let total = 0;
  for (const l of lines) for (let i = 1; i < l.length; i++) total += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]);

  let s = 0;
  const runs = lines.map((l) =>
    l.map(([x, y], i): Sample => {
      if (i) s += Math.hypot(x - l[i - 1][0], y - l[i - 1][1]);
      const inn = Math.min(1, s / (w * 1.6));
      const out = Math.min(1, (total - s) / (w * 3.5));
      // 句号、i 上的点这类极短的笔画是「点」下去的，比线略粗，不收笔
      const press =
        total < w * 1.4 ? 1.25 : (0.82 + 0.18 * inn) * (1 - taper + taper * Math.sqrt(out)) * (1 + 0.09 * nw(s / 26));
      return {
        x: x + nx(s / 46) * wobble + nx(s / 13 + 9) * wobble * 0.22,
        y: y + ny(s / 46) * wobble + ny(s / 13 + 9) * wobble * 0.22,
        w: w * press,
      };
    }),
  );
  return { runs, len: Math.max(total, 1), tone };
}

/** 从描述字符串生成一组笔画 */
export function ink(d: string, pen: Pen = {}): Stroke[] {
  return parse(d).map((n) => makeStroke(n, pen));
}

/** 把笔画的描述整体平移缩放 */
export function place(d: string, x: number, y: number, k = 1, flip = false): string {
  return parse(d)
    .map((s) => s.map(({ p, corner }) => `${x + p[0] * k * (flip ? -1 : 1)},${y + p[1] * k}${corner ? '!' : ''}`).join(' '))
    .join(' | ');
}

// ---- 手绘的基本形状 ----

export function line(x1: number, y1: number, x2: number, y2: number, pen: Pen = {}): Stroke[] {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const L = Math.hypot(dx, dy) || 1;
  const bow = Math.min(5, L * 0.012) * (hash([x1, y1, x2, y2]) % 2 ? 1 : -1);
  return ink(`${x1},${y1} ${x1 + dx * 0.5 - (dy / L) * bow},${y1 + dy * 0.5 + (dx / L) * bow} ${x2},${y2}`, pen);
}

/** 一笔画完的方框，起笔和收笔略微错开 */
export function box(x: number, y: number, w: number, h: number, pen: Pen = {}): Stroke[] {
  const o = Math.min(5, Math.min(w, h) * 0.05);
  return ink(
    `${x + o},${y - o * 0.2} ${x},${y + h * 0.5} ${x + o * 0.4},${y + h}! ${x + w * 0.5},${y + h + o * 0.4} ${x + w},${y + h - o * 0.3}! ` +
      `${x + w + o * 0.3},${y + h * 0.5} ${x + w - o * 0.2},${y}! ${x + w * 0.5},${y - o * 0.4} ${x - o},${y + o * 0.5}`,
    pen,
  );
}

export function ellipse(cx: number, cy: number, rx: number, ry: number, pen: Pen = {}, from = -2.1, over = 0.35): Stroke[] {
  const n = 14;
  const end = Math.PI * 2 + over;
  const pts: string[] = [];
  for (let i = 0; i <= n; i++) {
    const a = from + (end * i) / n;
    const g = 1 + 0.025 * Math.sin(a * 2 + 1) + (i / n) * 0.035;
    pts.push(`${cx + Math.cos(a) * rx * g},${cy + Math.sin(a) * ry * g}`);
  }
  return ink(pts.join(' '), pen);
}

/** 箭头：d 是箭身，箭头朝最后一段的方向 */
export function arrow(d: string, pen: Pen = {}, head = 15): Stroke[] {
  const nodes = parse(d)[0];
  const [x, y] = nodes[nodes.length - 1].p;
  const [px, py] = nodes[nodes.length - 2].p;
  const a = Math.atan2(y - py, x - px);
  const h = (da: number, k: number) => `${x - Math.cos(a + da) * head * k},${y - Math.sin(a + da) * head * k}`;
  return [...ink(d, { taper: 0.1, ...pen }), ...ink(`${h(0.55, 1)} ${x},${y}! ${h(-0.5, 0.94)}`, { ...pen, wobble: 0.3 })];
}

/** 涂掉：来回划的一笔 */
export function scribble(x: number, y: number, w: number, h: number, turns: number, pen: Pen = {}): Stroke[] {
  const pts: string[] = [];
  for (let i = 0; i <= turns; i++) {
    const t = i / turns;
    pts.push(`${x + (i % 2 ? w : 0) + Math.sin(i * 2.3) * w * 0.09},${y + h * t + Math.cos(i * 1.7) * 4}`);
  }
  return ink(pts.join(' '), { taper: 0.1, ...pen });
}

/** 整体平移 */
export function shift(strokes: Stroke[], dx: number, dy: number): Stroke[] {
  return strokes.map((s) => ({ ...s, runs: s.runs.map((r) => r.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy }))) }));
}

export function bounds(strokes: Stroke[]) {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const s of strokes)
    for (const r of s.runs)
      for (const p of r) {
        const h = p.w / 2;
        x0 = Math.min(x0, p.x - h);
        y0 = Math.min(y0, p.y - h);
        x1 = Math.max(x1, p.x + h);
        y1 = Math.max(y1, p.y + h);
      }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

// ---- 输出 ----

const f = (n: number) => n.toFixed(1);

/** 一段平滑曲线的轮廓，两端圆头 */
function runPath(r: Sample[]): string {
  if (r.length === 1) r = [r[0], { ...r[0], x: r[0].x + 0.1 }];
  const L: string[] = [];
  const R: string[] = [];
  for (let i = 0; i < r.length; i++) {
    const a = r[Math.max(0, i - 1)];
    const b = r[Math.min(r.length - 1, i + 1)];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy) || 1;
    const h = r[i].w / 2;
    L.push(`${f(r[i].x - (dy / d) * h)} ${f(r[i].y + (dx / d) * h)}`);
    R.push(`${f(r[i].x + (dy / d) * h)} ${f(r[i].y - (dx / d) * h)}`);
  }
  const h0 = f(r[0].w / 2);
  const h1 = f(r[r.length - 1].w / 2);
  return `M${L.join('L')}A${h1} ${h1} 0 0 0 ${R[R.length - 1]}L${R.reverse().join('L')}A${h0} ${h0} 0 0 0 ${L[0]}Z`;
}

/** 画到长度 upto 为止的轮廓；不传则画完整 */
export function outline(s: Stroke, upto = Infinity): string {
  let left = upto;
  let d = '';
  for (const run of s.runs) {
    if (left <= 0) break;
    if (left === Infinity) {
      d += runPath(run);
      continue;
    }
    const part: Sample[] = [run[0]];
    for (let i = 1; i < run.length && left > 0; i++) {
      left -= Math.hypot(run[i].x - run[i - 1].x, run[i].y - run[i - 1].y);
      part.push(run[i]);
    }
    d += runPath(part);
  }
  return d;
}

/** 当前笔尖位置 */
export function tip(s: Stroke, upto: number): P {
  let left = upto;
  let last = s.runs[0][0];
  for (const run of s.runs)
    for (let i = 1; i < run.length; i++) {
      left -= Math.hypot(run[i].x - run[i - 1].x, run[i].y - run[i - 1].y);
      last = run[i];
      if (left <= 0) return [last.x, last.y];
    }
  return [last.x, last.y];
}

/** 整幅画的轮廓，按颜色合并成几条 path，适合不需要动画的地方 */
export function flatten(strokes: Stroke[]): [Tone, string][] {
  const out: [Tone, string][] = [];
  for (const s of strokes) {
    const last = out[out.length - 1];
    if (last && last[0] === s.tone) last[1] += outline(s);
    else out.push([s.tone, outline(s)]);
  }
  return out;
}

/** 灰色马克笔或荧光笔，宽而平 */
export const marker = (d: string, w = 18, tone: Tone = 'shade') => ink(d, { w, tone, taper: 0, wobble: 0.8 });

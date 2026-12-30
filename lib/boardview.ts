// 把一条时间轴画进 SVG。只在状态变化时碰 DOM，几百条笔画也不卡。

import { outline, tip, type P, type Tone } from './ink';
import type { Item } from './session';

const NS = 'http://www.w3.org/2000/svg';

export class BoardView {
  private g: SVGGElement;
  private els: { el: SVGPathElement; state: string }[];
  /** 当前笔尖（世界坐标） */
  pos: P = [0, 0];
  tone: Tone = 'ink';
  down = false;

  constructor(svg: SVGSVGElement, private items: Item[]) {
    this.g = document.createElementNS(NS, 'g');
    svg.replaceChildren(this.g);
    this.els = items.map((i) => {
      const el = document.createElementNS(NS, 'path');
      el.setAttribute('class', `t-${i.s.tone}`);
      el.style.display = 'none';
      this.g.append(el);
      return { el, state: 'off' };
    });
  }

  camera(x: number, y: number, s: number) {
    this.g.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${s.toFixed(4)})`);
  }

  render(t: number) {
    this.down = false;
    let latest = -Infinity;
    this.items.forEach((it, i) => {
      const e = this.els[i];
      const state = t < it.t0 || t >= it.gone + 0.7 ? 'off' : t >= it.gone ? 'fade' : t >= it.t1 ? 'on' : 'part';
      if (state === 'part') {
        const at = it.s.len * ((t - it.t0) / (it.t1 - it.t0));
        e.el.setAttribute('d', outline(it.s, Math.max(0.5, at)));
        if (!this.down) {
          this.pos = tip(it.s, at);
          this.tone = it.s.tone;
          this.down = true;
        }
      }
      if (state !== e.state) {
        if (state === 'on' || state === 'fade') e.el.setAttribute('d', outline(it.s));
        e.el.style.display = state === 'off' ? 'none' : '';
        e.el.style.opacity = '';
        e.state = state;
      }
      if (state === 'fade') e.el.style.opacity = String(1 - (t - it.gone) / 0.7);
      if (!this.down && t >= it.t1 && it.t1 > latest && it.gone > t) latest = it.t1;
    });
    if (!this.down) {
      // 抬笔时朝下一笔的起点移动
      let next: Item | undefined;
      for (const it of this.items) if (it.t0 > t && (!next || it.t0 < next.t0)) next = it;
      if (next && next.t0 - t < 0.5) {
        const r = next.s.runs[0][0];
        this.pos = [r.x, r.y];
        this.tone = next.s.tone;
      }
    }
  }
}

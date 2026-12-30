'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { BoardView } from '@/lib/boardview';
import { cx } from '@/lib/cx';
import { clockAt, FULL_END, lineAt, LINES, MAIN_END, mmss, timeline } from '@/lib/session';
import { Ui, UI } from './Glyphs';

const WHO = { you: 'You', ask: 'You asked', it: 'Unruled' };

export function Rewind() {
  const svg = useRef<SVGSVGElement>(null);
  const items = useMemo(() => timeline(), []);
  const [t, setT] = useState(14);
  const [playing, setPlaying] = useState(false);
  const now = useRef(14);
  const draw = useRef<(t: number) => void>(() => {});

  useEffect(() => {
    const el = svg.current!;
    const board = new BoardView(el, items);
    draw.current = (v) => {
      const W = el.clientWidth;
      const H = el.clientHeight;
      if (!W) return;
      const u = Math.min(1, Math.max(0, (v - MAIN_END) / 2));
      const e = u * u * (3 - 2 * u);
      const from = [6, 26, 1090, 612];
      const to = [-600, 26, 2540, 1066];
      const [x, y, w, h] = from.map((a, i) => a + (to[i] - a) * e);
      const s = Math.min((W * 0.94) / w, (H * 0.9) / h);
      board.camera(W / 2 - (x + w / 2) * s, H / 2 - (y + h / 2) * s, s);
      board.render(v);
    };
    draw.current(now.current);
    const ro = new ResizeObserver(() => draw.current(now.current));
    ro.observe(el);
    return () => ro.disconnect();
  }, [items]);

  const go = (v: number) => {
    now.current = v;
    setT(v);
    draw.current(v);
  };

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let raf = requestAnimationFrame(function step(time) {
      const v = Math.min(FULL_END, now.current + Math.min(0.1, (time - last) / 1000) * 1.6);
      last = time;
      go(v);
      if (v >= FULL_END) setPlaying(false);
      else raf = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const line = t > MAIN_END + 1 ? undefined : lineAt(t);
  return (
    <section className="rewind" id="rewind">
      <div className="lead">
        <h2>Go back to any minute</h2>
        <p>The board and the conversation are saved together. Pick a line and see exactly what was on the board when you said it, then copy that old idea into the present if you want it back.</p>
      </div>
      <div className="player">
        <ol className="lines">
          {LINES.map((l) => (
            <li key={l.at}>
              <button type="button" className={cx(l.who, l === line && 'on')} aria-pressed={l === line} onClick={() => { setPlaying(false); go(l.end); }}>
                <span><b>{WHO[l.who]}</b><span className="num">{mmss(l.clock)}</span></span>
                {l.text}
              </button>
            </li>
          ))}
        </ol>
        <div className="view">
          <svg ref={svg} role="img" aria-label="The board at the chosen moment" />
          <div className="scrub">
            <button type="button" aria-label={playing ? 'Pause' : 'Play'} onClick={() => { if (!playing && t >= FULL_END) go(0.4); setPlaying(!playing); }}><Ui d={playing ? UI.pause : UI.play} size={22} /></button>
            <span className="num">{mmss(clockAt(t))}</span>
            <div className="rail" style={{ '--p': `${(t / FULL_END) * 100}%` } as React.CSSProperties}>
              {LINES.map((l) => <i key={l.at} className={l.who} style={{ left: `${(l.at / FULL_END) * 100}%`, width: `${((l.end - l.at) / FULL_END) * 100}%` }} />)}
              <input type="range" min={0} max={FULL_END} step={0.05} value={t} aria-label="Session time" aria-valuetext={mmss(clockAt(t))} onChange={(e) => { setPlaying(false); go(Number(e.target.value)); }} />
            </div>
            <span className="num">24:10</span>
          </div>
        </div>
      </div>
    </section>
  );
}

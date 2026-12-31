'use client';

import { useEffect, useRef, useState } from 'react';
import { outline, type Sample, type Stroke, type Tone } from '@/lib/ink';
import { cx } from '@/lib/cx';
import { Ui, UI } from './Glyphs';
import { Logo } from './Logo';
import { Tray, type Tool } from './Tools';

const NS = 'http://www.w3.org/2000/svg';
const TONE: Record<string, Tone> = { pen: 'ink', marker: 'shade', hi: 'hi' };
const WIDTH: Record<string, number> = { pen: 3.4, marker: 20, hi: 22 };

function toStroke(pts: [number, number, number][], tool: Tool, stylus: boolean): Stroke {
  const s: Sample[] = [];
  let v = 0;
  for (const [x, y, p] of pts) {
    const prev = s[s.length - 1];
    const qx = prev ? prev.x + (x - prev.x) * 0.55 : x;
    const qy = prev ? prev.y + (y - prev.y) * 0.55 : y;
    const d = prev ? Math.hypot(qx - prev.x, qy - prev.y) : 0;
    if (prev && d < 0.6) continue;
    v = v * 0.8 + d * 0.2;
    // 触控笔用真实压感，鼠标用速度模拟
    const w = tool !== 'pen' ? WIDTH[tool] : stylus ? 1.2 + 5 * p : WIDTH.pen + 0.8 - Math.min(1.7, v * 0.12);
    s.push({ x: qx, y: qy, w });
  }
  return { runs: [s], len: 1, tone: TONE[tool] };
}

function Pad() {
  const svg = useRef<SVGSVGElement>(null);
  const pencil = useRef<HTMLDivElement>(null);
  const [tool, setTool] = useState<Tool>('pen');
  const [n, setN] = useState(0);
  const toolRef = useRef<Tool>('pen');
  const done = useRef<{ el: SVGPathElement; s: Stroke }[]>([]);

  useEffect(() => {
    const el = svg.current!;
    const at = (e: PointerEvent): [number, number, number] => {
      const r = el.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top, e.pressure || 0.5];
    };
    let live: { id: number; pts: [number, number, number][]; path?: SVGPathElement; stylus: boolean } | null = null;
    const erase = (x: number, y: number) => {
      const hit = done.current.filter(({ s }) => s.runs[0].some((p) => Math.hypot(p.x - x, p.y - y) < 14 + p.w / 2));
      if (!hit.length) return;
      hit.forEach((h) => h.el.remove());
      done.current = done.current.filter((d) => !hit.includes(d));
      setN(done.current.length);
    };
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      const p = at(e);
      live = { id: e.pointerId, pts: [p], stylus: e.pointerType === 'pen' };
      pencil.current!.classList.add('down');
      if (toolRef.current === 'eraser') return erase(p[0], p[1]);
      const s = toStroke(live.pts, toolRef.current, live.stylus);
      live.path = document.createElementNS(NS, 'path');
      live.path.setAttribute('class', `t-${s.tone}`);
      live.path.setAttribute('d', outline(s));
      el.append(live.path);
    };
    const move = (e: PointerEvent) => {
      const p = at(e);
      pencil.current!.style.transform = `translate3d(${p[0]}px, ${p[1]}px, 0)`;
      if (!live || e.pointerId !== live.id) return;
      if (toolRef.current === 'eraser') return erase(p[0], p[1]);
      const all = e.getCoalescedEvents?.() ?? [];
      for (const c of all.length ? all : [e]) live.pts.push(at(c));
      live.path!.setAttribute('d', outline(toStroke(live.pts, toolRef.current, live.stylus)));
    };
    const up = (e: PointerEvent) => {
      if (!live || e.pointerId !== live.id) return;
      pencil.current!.classList.remove('down');
      if (live.path) {
        done.current.push({ el: live.path, s: toStroke(live.pts, toolRef.current, live.stylus) });
        setN(done.current.length);
      }
      live = null;
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
  }, []);

  const undo = () => {
    done.current.pop()?.el.remove();
    setN(done.current.length);
  };
  const clear = () => {
    done.current.forEach((d) => d.el.remove());
    done.current = [];
    setN(0);
  };

  return (
    <div className="pad">
      <div className="pad-screen">
        <svg ref={svg} className={cx('pad-canvas', tool)} aria-label="A blank board you can draw on" role="img" />
        <p className={cx('pad-hint', n > 0 && 'gone')}>Go on, draw something.</p>
        <div className="pad-actions">
          <button type="button" onClick={undo} disabled={!n} aria-label="Undo"><Ui d={UI.undo} /></button>
          <button type="button" onClick={clear} disabled={!n} aria-label="Clear the board"><Ui d={UI.trash} /></button>
        </div>
        <div className="pad-pencil" ref={pencil} aria-hidden="true">
          <svg viewBox="0 0 520 40" width="520" height="40"><path d="M1 20 C3 18 8 17 12 16.600 L58 9 V31 L12 23.400 C8 23 3 22 1 20z" fill="url(#pt)" /><path d="M58 9 H498 a11 11 0 0 1 0 22 H58z" fill="url(#pc)" /></svg>
        </div>
        <Tray tools={['pen', 'marker', 'hi', 'eraser']} value={tool} onPick={(v) => { toolRef.current = v; setTool(v); }} />
      </div>
    </div>
  );
}

const AGAIN = 'That didn’t go through. Your email is still here, so try once more.';
const TROUBLE: Record<number, string> = {
  400: 'That doesn’t look like an email address. Check it and try again.',
  503: 'Sign-ups aren’t open yet, so nothing was saved. Check back soon.',
};

function Form() {
  const [note, setNote] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const { email, leave_empty } = Object.fromEntries(new FormData(e.currentTarget));
    setState('busy');
    setNote('Sending…');
    try {
      const res = await fetch('/api/waitlist', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, leave_empty }) });
      if (!res.ok) {
        setState('idle');
        return setNote(TROUBLE[res.status] ?? AGAIN);
      }
      setState('done');
      setNote('You’re on the list. We’ll write when there’s something to try.');
    } catch {
      setState('idle');
      setNote(AGAIN);
    }
  };
  return (
    <>
      {state !== 'done' && (
        <form onSubmit={submit}>
          <label className="sr" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" maxLength={254} required />
          <input className="sr" name="leave_empty" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" />
          <button className="btn" disabled={state === 'busy'}>Join the beta</button>
        </form>
      )}
      <p className="form-note" role="status">{note || 'One email when it’s ready to try. Nothing else.'}</p>
    </>
  );
}

export function Join() {
  return (
    <section className="join" id="join">
      <div className="daylight" aria-hidden="true"><i /><i /><i /></div>
      <div className="join-top">
        <h2>What’s on your mind?</h2>
        <Form />
      </div>
      <Pad />
      <footer>
        <Logo />
        <nav aria-label="Footer"><a href="#recap">Recaps</a><a href="#ask">Asking</a><a href="#rewind">Rewind</a><a href="#faq">Questions</a><a href="/privacy">Privacy</a></nav>
        <span>© 2026 Unruled</span>
      </footer>
    </section>
  );
}

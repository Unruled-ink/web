'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cx } from '@/lib/cx';
import { flatten, ink, marker } from '@/lib/ink';
import { markdown, RECAPS, type Entry, type Recap, type Src } from '@/lib/recaps';
import { Icon, Ui, UI } from './Glyphs';
import { Ink } from './Ink';

const VIEWS = ['Summary', 'Mind map', 'Document'] as const;
type View = (typeof VIEWS)[number];

/** 时间戳：点开看当时说了什么 */
function Source({ src }: { src?: Src }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    addEventListener('pointerdown', off);
    addEventListener('keydown', off);
    return () => {
      removeEventListener('pointerdown', off);
      removeEventListener('keydown', off);
    };
  }, [open]);
  if (!src) return null;
  return (
    <span className="source" ref={ref}>
      <button type="button" className="num" aria-expanded={open} aria-label={`What was said at ${src.at}`} onClick={() => setOpen(!open)}>{src.at}</button>
      {open && <span className="quote" role="status"><b>You said, at {src.at}</b>“{src.quote}”</span>}
    </span>
  );
}

const Head = ({ e }: { e: Entry }) => <><h4>{e.title}</h4><span className="pill">{e.tag}</span></>;

function Summary({ r }: { r: Recap }) {
  return (
    <div className="summary">
      <header>
        <h3>{r.title}<svg viewBox="0 0 300 14" preserveAspectRatio="none" aria-hidden="true">{flatten(marker('4,8 90,5 190,9 296,6', 9, 'hi')).map(([, d]) => <path key="u" d={d} suppressHydrationWarning />)}</svg></h3>
        <p className="band">{r.band}</p>
      </header>
      {r.sections.map((s, i) => (
        <section key={s.title} className={`sec ${s.kind}`}>
          <h5>{s.title}</h5>
          {s.kind === 'cards' ? (
            <div className="cards" style={{ '--n': s.items.length } as React.CSSProperties}>
              {s.items.map((e) => (
                <article key={e.title} className={cx('card', e.hue)}>
                  <div className="card-head"><Icon name={e.icon} /><Head e={e} /></div>
                  <ul>{e.points?.map((p) => <li key={p}>{p}</li>)}</ul>
                  <p className="take">{e.take}</p>
                  <Source src={e.src} />
                </article>
              ))}
            </div>
          ) : (
            <ol className="nodes">
              {s.items.map((e) => (
                <li key={e.title} className={e.hue}>
                  <span className="disc"><Icon name={e.icon} /></span>
                  <div className="node-head"><Head e={e} /></div>
                  <p>{e.text}</p>
                  <Source src={e.src} />
                </li>
              ))}
            </ol>
          )}
          {i === 0 && (
            <figure>
              <Ink art={r.figure.art} box={r.figure.box} label={r.figure.caption} />
              <figcaption>{r.figure.caption}</figcaption>
            </figure>
          )}
        </section>
      ))}
      <p className="end"><Icon name="star" />{r.end}</p>
    </div>
  );
}

function MindMap({ r }: { r: Recap }) {
  const root = useRef<HTMLDivElement>(null);
  const [lines, setLines] = useState<{ box: string; d: { d: string; c: string }[] }>({ box: '0 0 1 1', d: [] });
  useLayoutEffect(() => {
    const el = root.current!;
    const draw = () => {
      const R = el.getBoundingClientRect();
      if (!R.width) return;
      const at = (n: Element) => {
        const b = n.getBoundingClientRect();
        return { l: b.left - R.left, r: b.right - R.left, m: (b.top + b.bottom) / 2 - R.top, b: b.bottom - R.top };
      };
      const hub = at(el.querySelector('.hub')!);
      const wide = R.width > 820;
      const d: { d: string; c: string }[] = [];
      const put = (path: string, w: number, c: string) => flatten(ink(path, { w, wobble: 0.5, taper: 0.05 })).forEach(([, p]) => d.push({ d: p, c }));
      el.querySelectorAll('.branch').forEach((b) => {
        const left = wide && b.classList.contains('left');
        const hue = b.getAttribute('data-hue')!;
        const s = at(b.querySelector('.stem')!);
        const [x0, x1] = left ? [hub.l, s.r] : [hub.r, s.l];
        if (wide) put(`${x0},${hub.m} ${x0 + (x1 - x0) * 0.45},${hub.m + (s.m - hub.m) * 0.3} ${x0 + (x1 - x0) * 0.72},${s.m - (s.m - hub.m) * 0.06} ${x1},${s.m}`, 4, hue);
        else put(`${hub.l + 16},${hub.b} ${hub.l + 14},${s.m - 24} ${hub.l + 20},${s.m - 4} ${s.l},${s.m}`, 3, hue);
        b.querySelectorAll('.leaf').forEach((n) => {
          const p = at(n);
          const [a, z] = left ? [s.l, p.r] : wide ? [s.r, p.l] : [s.l + 14, p.l];
          if (wide) put(`${a},${s.m} ${(a + z) / 2},${(s.m + p.m) / 2} ${z},${p.m}`, 2, hue);
          else put(`${a},${s.b} ${a},${p.m - 10} ${a + 5},${p.m} ${z},${p.m}`, 1.8, hue);
        });
      });
      setLines({ box: `0 0 ${R.width} ${R.height}`, d });
    };
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    return () => ro.disconnect();
  }, [r]);
  const hues = ['mint', 'sky', 'amber', 'coral'];
  return (
    <div className="mindmap" ref={root}>
      <svg viewBox={lines.box} aria-hidden="true">{lines.d.map((l, i) => <path key={i} d={l.d} className={`h-${l.c}`} />)}</svg>
      <h3 className="hub">{r.name}</h3>
      {r.sections.map((s, i) => (
        <div key={s.title} className={cx('branch', `b${i}`, i % 2 === 0 ? 'left' : 'right', hues[i])} data-hue={hues[i]}>
          <h4 className="stem">{s.short}</h4>
          <ul>{s.items.map((e) => <li key={e.title} className="leaf"><b>{e.title}</b><span>{e.points?.[0] ?? e.tag}</span></li>)}</ul>
        </div>
      ))}
    </div>
  );
}

function Doc({ r }: { r: Recap }) {
  return (
    <article className="document">
      <h3>{r.title}</h3>
      <p className="lede">{r.band}</p>
      <figure>
        <Ink art={r.figure.art} box={r.figure.box} label={r.figure.caption} />
        <figcaption>{r.figure.caption}</figcaption>
      </figure>
      {r.sections.map((s) => (
        <section key={s.title}>
          <h4>{s.title}</h4>
          {s.kind === 'line'
            ? s.items.map((e) => (
                <label key={e.title} className="todo">
                  <input type="checkbox" id={`${r.id}-${e.title.replace(/\W+/g, '-')}`} />
                  <span><b>{e.title}.</b> {e.text}</span>
                </label>
              ))
            : s.items.map((e) => (
                <div key={e.title} className="para">
                  <p><b>{e.title}.</b> {e.text ?? e.points?.join('. ') + '.'} {e.take}</p>
                  <Source src={e.src} />
                </div>
              ))}
        </section>
      ))}
      <p className="lede">{r.end}</p>
    </article>
  );
}

export function Recaps() {
  const [id, setId] = useState(RECAPS[0].id);
  const [view, setView] = useState<View>('Summary');
  const [copied, setCopied] = useState('');
  const r = RECAPS.find((x) => x.id === id)!;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(markdown(r));
      setCopied('Copied');
    } catch {
      setCopied('Couldn’t copy');
    }
    setTimeout(() => setCopied(''), 1600);
  };

  return (
    <section className="recaps" id="recap">
      <div className="lead">
        <h2>You leave with it written up</h2>
        <p>Tap Wrap up and the board becomes a recap: what you worked out, what you decided, what’s still open and what to do next. Pick the shape that suits you, and edit any of it.</p>
      </div>

      <div className="window">
        <aside>
          <b className="aside-title">Example sessions</b>
          {RECAPS.map((x) => (
            <button key={x.id} type="button" className={cx('session', x.id === id && 'on')} aria-pressed={x.id === id} onClick={() => setId(x.id)}>
              <Ink art={x.figure.art} box={x.figure.box} />
              <span><b>{x.name}</b>{x.when}</span>
            </button>
          ))}
        </aside>
        <div className="paper">
          <div className="paper-bar">
            <div className="switch" role="group" aria-label="Recap format">
              {VIEWS.map((v) => <button key={v} type="button" aria-pressed={v === view} onClick={() => setView(v)}>{v}</button>)}
            </div>
            <span className="facts">{r.facts.join(', ')}</span>
            <button type="button" className="copy" onClick={copy}><Ui d={copied === 'Copied' ? UI.check : UI.copy} size={18} />{copied || 'Copy as Markdown'}</button>
          </div>
          <div className="paper-body" key={`${id}-${view}`}>
            {view === 'Summary' ? <Summary r={r} /> : view === 'Mind map' ? <MindMap r={r} /> : <Doc r={r} />}
          </div>
        </div>
      </div>
      <p className="foot-note">Tap any timestamp to see what was said at that moment.</p>
    </section>
  );
}

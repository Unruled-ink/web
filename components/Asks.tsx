'use client';

import { useCallback, useEffect, useMemo, useRef } from 'react';
import { ASK_ART } from '@/lib/art';
import { BoardView } from '@/lib/boardview';
import { run } from '@/lib/session';
import { Ui, UI } from './Glyphs';

const CARDS: { id: string; q: string; note: string; box: [number, number, number, number] }[] = [
  { id: 'missing', q: 'What did I miss?', note: 'It finds the paths your diagram leaves out and draws them in.', box: [14, 44, 830, 316] },
  { id: 'sum', q: 'Does this add up?', note: 'It checks the numbers and circles the one that’s off.', box: [14, 24, 440, 366] },
  { id: 'finish', q: 'Can you take it from here?', note: 'It picks up on your line, in your notation.', box: [14, 30, 440, 320] },
  { id: 'moon', q: 'I don’t get it. Show me?', note: 'It draws the explanation onto what you already have.', box: [14, 20, 500, 490] },
  { id: 'recall', q: 'What did I say about this?', note: 'It remembers what you said earlier, down to the number.', box: [14, 40, 500, 310] },
];

function Card({ c }: { c: (typeof CARDS)[number] }) {
  const svg = useRef<SVGSVGElement>(null);
  const items = useMemo(() => {
    const { you, it } = ASK_ART[c.id]();
    const len = it.reduce((n, s) => n + s.len, 0);
    return { list: [...run(you, -2, -1), ...run(it, 0, 1.2 + len / 620)], end: 1.3 + len / 620 };
  }, [c.id]);
  const view = useRef<BoardView>(null);
  const raf = useRef(0);

  const play = useCallback(() => {
    cancelAnimationFrame(raf.current);
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const start = performance.now() + 450;
    const step = (now: number) => {
      const t = calm ? items.end : Math.min(items.end, (now - start) / 1000);
      view.current?.render(Math.max(-0.01, t));
      if (t < items.end) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  }, [items]);

  useEffect(() => {
    view.current = new BoardView(svg.current!, items.list);
    view.current.render(-0.01);
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      play();
    }, { threshold: 0.55 });
    io.observe(svg.current!);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf.current);
    };
  }, [items, play]);

  return (
    <article className={`ask-card ${c.id}`}>
      <button type="button" className="q" onClick={play}><span>{c.q}</span><i><Ui d={UI.undo} size={17} /></i><span className="sr">Play the answer again</span></button>
      <svg ref={svg} viewBox={c.box.join(' ')} role="img" aria-label={c.note} />
      <p>{c.note}</p>
    </article>
  );
}

export function Asks() {
  return (
    <section className="asks" id="ask">
      <div className="lead">
        <h2>Ask like you’d ask someone standing next to you</h2>
        <p>It has seen every line and heard every word, so short questions are enough. You draw in black, it answers in orange, and you can always tell whose idea was whose.</p>
      </div>
      <div className="bento">{CARDS.map((c) => <Card key={c.id} c={c} />)}</div>
    </section>
  );
}

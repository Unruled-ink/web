'use client';

import { useEffect, useRef, useState } from 'react';
import { rng } from '@/lib/ink';
import { mmss } from '@/lib/session';

const TOTAL = 1450;
// 一场 24 分钟的会话：你说话的片段，和它说话的四次（合计 37 秒）
const YOU: [number, number][] = [
  [4, 40], [52, 96], [104, 118], [131, 190], [204, 226], [240, 305], [312, 330], [341, 370], [418, 462], [466, 478], [490, 512], [519, 566],
  [580, 604], [622, 646], [668, 716], [728, 748], [766, 812], [828, 850], [878, 905], [918, 962], [975, 1010], [1034, 1080], [1098, 1112],
  [1130, 1158], [1168, 1179], [1204, 1238], [1252, 1263], [1284, 1330], [1346, 1392], [1404, 1440],
];
const IT: [number, number][] = [[648, 657], [750, 758], [1181, 1192], [1265, 1274]];
const MOMENTS: [number, number, string, string][] = [
  [0, 118, 'You, warming up', '“OK, cat feeder. Let’s see.”'],
  [118, 370, 'You, thinking it through', '“A carousel only gives me six meals. No.”'],
  [370, 418, 'Nobody', 'You went quiet for 48 seconds, so it did too.'],
  [418, 490, 'You, sketching', '“It just drops straight down, into the bowl here.”'],
  [490, 646, 'You, changing your mind', '“So, a screw.”'],
  [646, 662, 'Unruled, for 9 seconds', '“About a litre. A 10 cm cube.”'],
  [662, 748, 'You, back at it', '“Smaller than I thought.”'],
  [748, 764, 'Unruled, for 8 seconds', '“At the neck. Kibble can lock into an arch there.”'],
  [764, 878, 'You, asking yourself', '“How much is one turn? I’ll weigh it later.” No reply. That one was yours.'],
  [878, 1178, 'You, wiring it up', '“The motor can share a battery with the board.”'],
  [1178, 1198, 'Unruled, for 11 seconds', '“The motor gulps current as it starts. A big capacitor covers the dip.”'],
  [1198, 1263, 'You, relieved', '“So it was never the code.”'],
  [1263, 1280, 'Unruled, for 9 seconds', '“It forgets when it last fed her. Save the time to flash.”'],
  [1280, 1451, 'You, finishing up', '“Right. Scale, capacitor, tube. Done.”'],
];

export function Quiet() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(392);
  const atRef = useRef(at);
  const paint = useRef<() => void>(() => {});

  useEffect(() => {
    const c = canvas.current!;
    paint.current = () => {
      const W = c.clientWidth;
      const H = c.clientHeight;
      const dpr = Math.min(2, devicePixelRatio);
      if (c.width !== W * dpr || c.height !== H * dpr) {
        c.width = W * dpr;
        c.height = H * dpr;
      }
      const g = c.getContext('2d')!;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      const gap = W > 700 ? 5 : 3.6;
      const bw = gap * 0.52;
      const r = rng(11);
      const cur = (atRef.current / TOTAL) * W;
      for (let x = 0; x < W; x += gap) {
        const a = (x / W) * TOTAL;
        const b = ((x + gap) / W) * TOTAL;
        const n = r();
        const it = IT.some(([s, e]) => b > s && a < e);
        const you = !it && YOU.some(([s, e]) => (a + b) / 2 >= s && (a + b) / 2 <= e);
        const h = it ? H * (0.6 + 0.32 * n) : you ? H * (0.1 + 0.6 * n * (0.5 + 0.5 * Math.sin(x / 23) ** 2)) : 3;
        const near = Math.max(0, 1 - Math.abs(x - cur) / 110);
        g.fillStyle = it ? '#ff6a2b' : you ? `rgba(255,255,255,${0.42 + 0.58 * near})` : `rgba(255,255,255,${0.2 + 0.3 * near})`;
        g.beginPath();
        g.roundRect(x, (H - h) / 2, bw, h, bw / 2);
        g.fill();
      }
    };
    const ro = new ResizeObserver(() => paint.current());
    ro.observe(c);
    return () => ro.disconnect();
  }, []);

  const move = (v: number) => {
    const n = Math.min(TOTAL, Math.max(0, v));
    atRef.current = n;
    setAt(n);
    paint.current();
  };
  const m = MOMENTS.find(([a, b]) => at >= a && at < b) ?? MOMENTS[MOMENTS.length - 1];
  const isIt = m[2].startsWith('Unruled');

  return (
    <section className="quiet" id="quiet">
      <div className="lead">
        <h2>24 minutes of you. 37 seconds of it.</h2>
        <p>That same session, start to finish. White is you, thinking out loud. Orange is Unruled, and only ever right after you asked. Drag across it.</p>
      </div>
      <div
        className="tape"
        ref={box}
        onPointerMove={(e) => {
          if (e.pointerType === 'mouse' || e.buttons) move(((e.clientX - box.current!.getBoundingClientRect().left) / box.current!.clientWidth) * TOTAL);
        }}
        onPointerDown={(e) => move(((e.clientX - box.current!.getBoundingClientRect().left) / box.current!.clientWidth) * TOTAL)}
      >
        <canvas ref={canvas} />
        <input type="range" className="tape-range" min={0} max={TOTAL} step={5} value={Math.round(at)} aria-label="Move through the session" aria-valuetext={`${mmss(at)}. ${m[2]}. ${m[3]}`} onChange={(e) => move(Number(e.target.value))} />
        <i className="needle" style={{ left: `${(at / TOTAL) * 100}%` }} aria-hidden="true" />
        <div className="readout" style={{ '--x': at / TOTAL } as React.CSSProperties} aria-hidden="true">
          <span className="num">{mmss(at)}</span>
          <b className={isIt ? 'it' : ''}>{m[2]}</b>
          <p>{m[3]}</p>
        </div>
      </div>
      <dl className="rules">
        <div><dt>A pause isn’t a prompt</dt><dd>Stop talking for ten minutes and nothing happens. No nudges, no suggestions, no blinking cursor waiting for you.</dd></div>
        <div><dt>A question isn’t always for it</dt><dd>People ask themselves things all day. Unruled answers when you tap Ask, and at no other time.</dd></div>
        <div><dt>Never ask, still get the recap</dt><dd>Some sessions are just you and the board. It takes notes in silence and hands them over when you’re done.</dd></div>
      </dl>
    </section>
  );
}

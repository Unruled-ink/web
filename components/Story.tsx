'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { BoardView } from '@/lib/boardview';
import { cx } from '@/lib/cx';
import { clockAt, FULL_END, lineAt, MAIN_END, mmss, timeline } from '@/lib/session';
import * as A from '@/lib/art';
import { Ink } from './Ink';
import { Tray } from './Tools';
import { Ui, UI } from './Glyphs';

type Rect = [number, number, number, number]; // x y w h

interface Chapter {
  from: number; // 演示时间
  to: number;
  focus: Rect; // 世界里要看清的范围
  tall?: Rect; // 竖屏用的取景
  title?: string;
  text?: string;
}

const CHAPTERS: Chapter[] = [
  { from: 0, to: 6.6, focus: [20, 30, 1080, 570], tall: [250, 40, 860, 560] },
  {
    from: 7, to: 12.6, focus: [270, 50, 830, 550], tall: [270, 50, 420, 480],
    title: 'Draw it and say it',
    text: 'Unruled follows the pen and the voice on one clock. Say “here” while you point at the bowl, and it knows which bowl you meant, even an hour later.',
  },
  {
    from: 13, to: 24.4, focus: [90, 50, 1010, 550], tall: [90, 60, 690, 540],
    title: 'Change your mind',
    text: 'Rub things out, cross them through, start again. Every version stays underneath, along with what you said when you dropped it.',
  },
  {
    from: 26, to: 32, focus: [90, 50, 1010, 550], tall: [600, 190, 500, 410],
    title: 'Mutter all you like',
    text: 'A question to yourself is yours. Unruled doesn’t answer it, doesn’t suggest anything and doesn’t light up. It keeps listening.',
  },
  {
    from: 33, to: 43.4, focus: [0, 230, 640, 400], tall: [0, 300, 420, 340],
    title: 'Ask when you’re stuck',
    text: 'Circle the part you mean, tap Ask and talk. It already has the last twenty minutes, so you never have to explain what you’re building.',
  },
  {
    from: 43.6, to: MAIN_END, focus: [0, 320, 640, 330], tall: [0, 330, 625, 310],
    title: 'The answer arrives in ink',
    text: 'It talks you through it while it draws, right next to the problem. Keep it, move it or throw it away. Your own lines are never touched.',
  },
  {
    from: MAIN_END, to: FULL_END, focus: [-600, 30, 2540, 1060], tall: [68, 30, 1096, 1060],
    title: 'Never run out of room',
    text: 'The board has no edges and no pages. Twenty-four minutes in, this one holds a machine, a shopping list and two bad ideas.',
  },
];

const ENTER = 1.15; // 首屏展开成整页要滚多少屏
const STEP = 1.05; // 每一章滚多少屏
const PACE = 1.15; // 演示的播放速度
const DWELL = 2; // 一章放完停几秒再进下一章
const LAST = CHAPTERS.length - 1;
export const STORY_HEIGHT = `${(ENTER + STEP * (CHAPTERS.length - 1) + 1) * 100}svh`;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (u: number) => u * u * (3 - 2 * u);
const mix = (a: number, b: number, u: number) => a + (b - a) * u;

export function Story() {
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const device = useRef<HTMLDivElement>(null);
  const intro = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const pencil = useRef<HTMLDivElement>(null);
  const spark = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const tagA = useRef<HTMLDivElement>(null);
  const tagB = useRef<HTMLDivElement>(null);
  const askTag = useRef<HTMLDivElement>(null);
  const keepTag = useRef<HTMLDivElement>(null);
  const clock = useRef<HTMLSpanElement>(null);
  const [chapter, setChapter] = useState(0);
  const [line, setLine] = useState<ReturnType<typeof lineAt>>();
  const [said, setSaid] = useState(0);
  const [auto, setAuto] = useState(true); // 放完自动进下一章
  const [ended, setEnded] = useState(false);
  const [cue, setCue] = useState(false); // 首屏画完了，提示还有后续
  const fills = useRef<(HTMLElement | null)[]>([]);
  const ctl = useRef({ auto: true, hold: false, go: (_k: number) => {} });
  const items = useMemo(() => timeline(), []);

  useEffect(() => {
    const board = new BoardView(svg.current!, items);
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let t = calm ? CHAPTERS[0].to : 0.35;
    let last = performance.now();
    let raf = 0;
    let now = -1;
    let vw = 0;
    let vh = 0;
    let introEnd = 0;
    const texts = [...root.current!.querySelectorAll<HTMLElement>('.chapter')];
    let textEnds: number[] = []; // 手机上每一章的文字到哪里结束
    let cam: { x: number; y: number; k: number } | null = null; // 画面中心对应的世界坐标，k 是缩放的对数
    let pen = { x: 0, y: 0, lift: 1, show: 0 };
    let idle = 0;
    let lineKey = -1;
    let words = -1;
    let replay = false; // 往回走时先倒回这一章的开头
    let done = 0; // 这一章放完多久了
    let over = false;
    let cued = false;
    let touched = -1e9; // 上次由用户引起的滚动
    let ours = -1e9; // 上次由我们引起的滚动
    let glide: { from: number; to: number; at: number } | null = null;

    const size = () => {
      vw = stage.current!.clientWidth;
      vh = stage.current!.clientHeight;
      introEnd = intro.current!.offsetHeight;
      textEnds = texts.map((el) => el.offsetHeight);
    };

    // 第 k 章对应的滚动位置。舞台是固定的，章与章之间直接跳过去，画面上看不出滚动
    const go = (k: number) => {
      const y = scrollY + root.current!.getBoundingClientRect().top + vh * (ENTER + STEP * (k - 0.5) - 0.25);
      ctl.current.hold = false;
      if (k === now) {
        replay = true;
        done = 0;
      }
      ours = performance.now();
      const open = scrollY >= root.current!.offsetTop + vh * ENTER;
      if (open || calm) scrollTo({ top: y, behavior: 'instant' });
      else glide = { from: scrollY, to: y, at: ours };
    };
    ctl.current.go = go;
    const byUser = () => {
      touched = performance.now();
      glide = null;
    };
    const onScroll = () => {
      if (!glide && performance.now() - ours > 150) touched = performance.now();
    };

    const frame = (time: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (time - last) / 1000);
      last = time;
      if (glide) {
        const g = clamp((time - glide.at) / 1700);
        ours = time;
        scrollTo({ top: mix(glide.from, glide.to, smooth(g)), behavior: 'instant' });
        if (g === 1) glide = null;
      }
      const top = root.current!.getBoundingClientRect().top;
      const u = -top / vh; // 滚过了几屏
      if (u > ENTER + STEP * CHAPTERS.length + 0.6) return;

      // ---- 第几章 ----
      const k = u < ENTER - 0.25 ? 0 : clamp(1 + Math.floor((u - ENTER + 0.25) / STEP), 1, CHAPTERS.length - 1);
      if (k !== now) {
        replay = k < now;
        done = 0;
        ctl.current.hold = false;
        now = k;
        setChapter(k);
      }
      const ch = CHAPTERS[k];

      // ---- 时间：在章内按正常速度走，不在章内就快速赶过去 ----
      if (calm) t = ch.to;
      else if (replay) {
        t = t > ch.from ? Math.max(ch.from, t - dt * Math.max(10, (t - ch.from) * 6)) : t;
        replay = t > ch.from;
      }
      else if (t < ch.from) t = Math.min(ch.from, t + dt * Math.max(6, (ch.from - t) * 5));
      else if (t < ch.to) t = ctl.current.hold ? t : Math.min(ch.to, t + dt * PACE);
      else if (t > ch.to + 0.01) t = Math.max(ch.to, t - dt * Math.max(8, (t - ch.to) * 5));

      // ---- 进度条，以及放完自动进下一章 ----
      if (t >= ch.to && !replay && !ctl.current.hold) done += dt;
      const length = (ch.to - ch.from) / PACE + DWELL;
      const part = replay ? 0 : clamp((Math.max(0, t - ch.from) / PACE + Math.min(done, DWELL)) / length);
      fills.current.forEach((el, i) => {
        if (el) el.style.transform = `scaleX(${i + 1 < k ? 1 : i + 1 === k ? part : 0})`;
      });
      const finished = k === LAST && done >= DWELL;
      if (finished !== over) setEnded((over = finished));
      const hint = k === 0 && done > 0.4 && u < 0.08;
      if (hint !== cued) setCue((cued = hint));
      if (ctl.current.auto && !calm && !glide && k > 0 && k < LAST && done >= DWELL && time - touched > 1200) go(k + 1);

      // ---- iPad：从桌面上的一块屏幕，展开成整个页面 ----
      const tall = vw < 760;
      const ratio = tall ? 0.74 : 1.42;
      const w0 = tall ? vw * 0.86 : Math.min(vw * 0.74, 1240, vh * 1.42);
      const h0 = w0 / ratio;
      const e = clamp(u / ENTER);
      const a = smooth(clamp(e / 0.62)); // 立起来
      const b = smooth(clamp((e - 0.42) / 0.58)); // 撑满
      const w1 = Math.min(vw * 0.86, vh * 0.86 * ratio);
      const w = mix(mix(w0, w1, a), vw, b);
      const h = mix(mix(h0, w1 / ratio, a), vh, b);
      const tilt0 = calm ? 0 : tall ? 30 : 42;
      const tilt = mix(tilt0, 0, a);
      // 矮屏幕上别压住按钮：按透视（1900px，中心在 20% 高）反推，让上沿落在按钮下方
      const H = h0 / 2 + 20;
      const rad = (tilt0 * Math.PI) / 180;
      const edge = vh * 0.2 + ((introEnd + 30 - vh * 0.2) * (1900 + H * Math.sin(rad))) / 1900;
      const rest0 = Math.max(tall ? vh * 0.94 : vh * 0.86, edge + H * Math.cos(rad));
      const cyc = mix(mix(rest0, vh * 0.5, a), vh * 0.5, b);
      const d = device.current!;
      d.style.width = `${w}px`;
      d.style.height = `${h}px`;
      d.style.transform = `translate3d(${vw / 2 - w / 2}px, ${cyc - h / 2}px, 0) rotateX(${tilt}deg)`;
      d.style.setProperty('--r', `${mix(tall ? 26 : 30, 0, b)}px`);
      d.style.setProperty('--open', String(b));
      const it = intro.current!;
      it.style.opacity = String(1 - clamp(e / 0.34));
      it.style.transform = `translateY(${-e * vh * 0.34}px)`;
      it.style.visibility = e > 0.4 ? 'hidden' : '';

      // ---- 镜头 ----
      // 手机上文字在上、画在下：白色柔边盖到文字下沿，取景也从那里往下
      const textEnd = tall && k > 0 ? textEnds[k - 1] : 0;
      if (textEnd) veil.current!.style.setProperty('--text', `${textEnd}px`);
      const low = Math.max(0.4, (textEnd + 40) / vh);
      const free: Rect = k === 0 ? [0.05, 0.12, 0.9, 0.68] : tall ? [0.05, low, 0.9, 0.76 - low] : k === CHAPTERS.length - 1 ? [0.035, 0.3, 0.93, 0.55] : [0.4, 0.13, 0.565, 0.66];
      const f = tall && ch.tall ? ch.tall : ch.focus;
      const scale = Math.min((free[2] * w) / f[2], (free[3] * h) / f[3]);
      const cx0 = f[0] + f[2] / 2 - ((free[0] + free[2] / 2 - 0.5) * w) / scale;
      const cy0 = f[1] + f[3] / 2 - ((free[1] + free[3] / 2 - 0.5) * h) / scale;
      const goal = { x: cx0, y: cy0, k: Math.log(scale) };
      if (!cam || calm) cam = goal;
      else {
        const g = 1 - Math.exp(-dt * (k === 0 || b < 1 ? 14 : 3.4));
        cam = { x: mix(cam.x, goal.x, g), y: mix(cam.y, goal.y, g), k: mix(cam.k, goal.k, g) };
      }
      const s = Math.exp(cam.k);
      const X = (x: number) => (x - cam!.x) * s + w / 2;
      const Y = (y: number) => (y - cam!.y) * s + h / 2;
      board.camera(X(0), Y(0), s);
      board.render(t);

      // ---- 笔 ----
      const mine = board.tone !== 'ai';
      const active = board.down && t <= MAIN_END;
      const wantShow = mine && t < 43.8 && !calm ? 1 : 0;
      const m = 1 - Math.exp(-dt * (active ? 40 : 9));
      idle = active ? 0 : idle + dt;
      const rest = smooth(clamp((idle - 0.5) / 0.9)); // 写完就把手挪开，别挡着
      pen.x = mix(pen.x, X(board.pos[0]) + rest * w * 0.13, m);
      pen.y = mix(pen.y, Y(board.pos[1]) + rest * h * 0.12, m);
      pen.lift = mix(pen.lift, active && mine ? 0 : 1, 1 - Math.exp(-dt * 10));
      pen.show = mix(pen.show, wantShow, 1 - Math.exp(-dt * 6));
      const p = pencil.current!;
      p.style.opacity = String(pen.show);
      p.style.transform = `translate3d(${pen.x}px, ${pen.y}px, 0)`;
      p.style.setProperty('--lift', pen.lift.toFixed(3));
      const sp = spark.current!;
      sp.style.opacity = board.down && !mine && t <= MAIN_END ? '1' : '0';
      sp.style.transform = `translate3d(${X(board.pos[0])}px, ${Y(board.pos[1])}px, 0)`;

      // ---- 贴在画上的小标签 ----
      const pin = (el: HTMLElement, x: number, y: number, on: boolean) => {
        el.classList.toggle('on', on);
        if (on) el.style.transform = `translate3d(${Math.min(X(x), w - el.offsetWidth - 12)}px, ${Y(y)}px, 0)`;
      };
      pin(tagA.current!, 486, 330, k === 1 && t > 8.8);
      pin(tagB.current!, 496, 462, k === 1 && t > 10.6);
      pin(askTag.current!, 424, 470, k === 4 && t > 39);
      pin(keepTag.current!, 432, tall ? 633 : 552, k === 5 && t > 51.4);

      // ---- 字幕 ----
      clock.current!.textContent = mmss(clockAt(t));
      const l = t > MAIN_END + 0.05 ? undefined : lineAt(t);
      const key = l ? l.at : -1;
      if (key !== lineKey) {
        lineKey = key;
        setLine(l);
      }
      const n = l ? Math.min(99, Math.floor(((t - l.at) / (l.end - l.at)) * l.text.split(' ').length)) : 0;
      if (n !== words) {
        words = n;
        setSaid(n);
      }
    };

    size();
    const ro = new ResizeObserver(size);
    ro.observe(stage.current!);
    ro.observe(intro.current!);
    texts.forEach((el) => ro.observe(el));
    raf = requestAnimationFrame(frame);
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('wheel', byUser, { passive: true });
    addEventListener('touchstart', byUser, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('scroll', onScroll);
      removeEventListener('wheel', byUser);
      removeEventListener('touchstart', byUser);
      ro.disconnect();
    };
  }, [items]);

  const toggle = () => {
    if (ended) return ctl.current.go(1);
    ctl.current.auto = !auto;
    ctl.current.hold = auto;
    setAuto(!auto);
  };

  const who = line?.who ?? 'you';
  const state = chapter === 3 ? 'Listening' : who === 'ask' ? 'Asking' : who === 'it' && chapter >= 5 ? 'Answering' : 'Listening';

  return (
    <section className="story" ref={root} style={{ height: STORY_HEIGHT }} aria-label="A session on the board">
      <div className={cx('stage', chapter > 0 && 'opened', chapter > 0 && chapter < CHAPTERS.length - 1 && 'veiled')} ref={stage}>
        <div className="daylight" aria-hidden="true"><i /><i /><i /></div>

        <div className="intro" ref={intro}>
          <h1>Think out loud.</h1>
          <p>An endless whiteboard that listens while you sketch and talk. It stays out of the way until you ask, then answers in ink, right on the board.</p>
          <div className="cta">
            <a className="btn" href="#join">Join the beta</a>
            <a className="btn ghost" href="#recap">See a recap</a>
          </div>
        </div>

        <div className="device" ref={device}>
          <div className="floor" aria-hidden="true" />
          {[9, 7, 5, 3, 1].map((z) => <div key={z} className="slab" style={{ transform: `translateZ(${-z * 1.6}px)` }} aria-hidden="true" />)}
          <div className="bezel" aria-hidden="true" />
          <div className="screen">
            <svg ref={svg} className="canvas" role="img" aria-label="A sketch of an automatic cat feeder growing as someone talks, with the answer to a question drawn in orange." />
            <div className="veil" ref={veil} aria-hidden="true" />
            <div className="appbar">
              <div className="group">
                <span className="tool"><Ui d={UI.back} /></span>
                <b>Cat feeder</b>
              </div>
              <div className="group">
                <span className="rec" data-state={state}>
                  <i className="wave" aria-hidden="true"><i /><i /><i /><i /><i /></i>
                  <span>{state}</span>
                  <span ref={clock} className="num">07:08</span>
                </span>
                <span className={cx('wrapup', chapter === CHAPTERS.length - 1 && 'hot')}>Wrap up</span>
              </div>
            </div>
            <div className="appfoot">
              <p className={cx('caption', who)} aria-hidden="true">
                {line?.text.split(' ').map((word, i) => <span key={`${line.at}-${i}`} className={i <= said ? 'said' : ''}>{word} </span>)}
              </p>
              <Tray value={chapter === 4 && who === 'ask' ? 'lasso' : 'pen'}>
                <span className="sep" />
                <span className="ink-dot" /><span className="ink-dot b" /><span className="ink-dot c" />
                <span className="sep" />
                <span className={cx('ask-btn', chapter === 4 && who === 'ask' && 'hot')}>Ask</span>
              </Tray>
            </div>
            <div className="tag" ref={tagA}><b>“straight down”</b><span className="num">07:53</span></div>
            <div className="tag" ref={tagB}><b>“here”</b><span className="num">07:55</span></div>
            <div className="tag ask" ref={askTag}><b>Asking about this</b></div>
            <div className="tag choice" ref={keepTag}><b><Ui d={UI.check} size={16} />Keep</b><span>Move</span><span>Discard</span></div>
          </div>
          <div className="spark" ref={spark} aria-hidden="true" />
          <Pencil innerRef={pencil} />
        </div>

        <div className="chapters">
          {CHAPTERS.map((c, i) => c.title && (
            <article key={c.title} className={cx('chapter', i === chapter && 'on', i === CHAPTERS.length - 1 && 'wide')}>
              <h2>{c.title}</h2>
              <p>{c.text}{i === LAST && <a className="btn" href="#recap">See the recap</a>}</p>
              {i === 2 && <Versions />}
              {i === 3 && <Silence />}
            </article>
          ))}
        </div>

        <button type="button" className={cx('cue', cue && 'on')} onClick={() => ctl.current.go(1)}>Watch the rest<Ui d={UI.down} size={18} /></button>

        <nav className="reel" aria-label="Demo chapters">
          <button type="button" className="reel-play" onClick={toggle} aria-label={ended ? 'Play again' : auto ? 'Pause the demo' : 'Play the demo'}>
            <Ui d={ended ? UI.undo : auto ? UI.pause : UI.play} size={19} />
          </button>
          {CHAPTERS.slice(1).map((c, i) => (
            <button key={c.title} type="button" className="reel-step" aria-label={c.title} aria-current={chapter === i + 1 ? 'step' : undefined} onClick={() => ctl.current.go(i + 1)}>
              <span><i ref={(el) => { fills.current[i] = el; }} /></span>
            </button>
          ))}
        </nav>
      </div>
    </section>
  );
}

function Pencil({ innerRef }: { innerRef: React.RefObject<HTMLDivElement | null> }) {
  return (
    <div className="pencil" ref={innerRef} aria-hidden="true">
      <svg className="pencil-shadow" viewBox="0 0 520 40" width="520" height="40"><path d="M0 20 L58 9 H500 a11 11 0 0 1 0 22 H58z" fill="#0d1420" /></svg>
      <svg className="pencil-body" viewBox="0 0 520 40" width="520" height="40">
        <defs>
          <linearGradient id="pc" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#c6c9cf" /><stop offset=".14" stopColor="#eceef0" /><stop offset=".34" stopColor="#ffffff" />
            <stop offset=".62" stopColor="#f3f4f6" /><stop offset=".86" stopColor="#cfd2d8" /><stop offset="1" stopColor="#aeb2ba" />
          </linearGradient>
          <linearGradient id="pt" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#d3d5da" /><stop offset=".4" stopColor="#ffffff" /><stop offset="1" stopColor="#b3b7bf" />
          </linearGradient>
        </defs>
        <path d="M1 20 C3 18 8 17 12 16.600 L58 9 V31 L12 23.400 C8 23 3 22 1 20z" fill="url(#pt)" />
        <path d="M58 9 H498 a11 11 0 0 1 0 22 H58z" fill="url(#pc)" />
        <path d="M58 9 v22" stroke="#b9bdc5" strokeWidth="1" />
        <path d="M74 14.500 H490" stroke="#fff" strokeWidth="2" opacity=".7" />
      </svg>
    </div>
  );
}

const V1 = () => [...A.hopper(), ...A.kibble(), ...A.drop(), ...A.bowlOld()];
const V2 = () => [...A.hopper(), ...A.kibble(), ...A.tube(), ...A.screw(), ...A.motor(), ...A.fall(), ...A.bowlNow()];

function Versions() {
  return (
    <ul className="versions">
      <li><Ink art={V1} box={[60, 40, 760, 560]} /><b>Straight drop</b><span className="num">07:51</span></li>
      <li className="now"><Ink art={V2} box={[60, 40, 760, 560]} /><b>Screw feed</b><span className="num">08:40</span></li>
    </ul>
  );
}

function Silence() {
  return (
    <div className="silence" aria-hidden="true">
      <div className="bars">{Array.from({ length: 44 }, (_, i) => <i key={i} style={{ height: i < 13 ? `${Math.round(18 + 74 * Math.abs(Math.sin(i * 2.3 + 0.6)))}%` : '3px' }} />)}</div>
      <span>48 seconds of nothing, from both of you</span>
    </div>
  );
}

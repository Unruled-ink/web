// 首屏那场会话。整段是时间 t 的函数，所以能播放、快进、倒回到任意一刻。

import * as A from './art';
import type { Stroke } from './ink';

export interface Item {
  s: Stroke;
  t0: number;
  t1: number;
  gone: number;
}
export interface Line {
  at: number;
  end: number;
  clock: number; // 会话里的第几秒
  who: 'you' | 'ask' | 'it';
  text: string;
}

export const LINES: Line[] = [
  { at: 0.5, end: 5.4, clock: 428, who: 'you', text: 'OK, cat feeder. Big hopper up top, enough for a week.' },
  { at: 7.4, end: 11.2, clock: 471, who: 'you', text: 'It just drops straight down, into the bowl here.' },
  { at: 13.3, end: 16.6, clock: 492, who: 'you', text: 'Hm, no. She’d get a paw up there and empty the whole thing.' },
  { at: 17.4, end: 23.2, clock: 520, who: 'you', text: 'So, a screw. A motor turns it and pushes a little out sideways, into the bowl over here.' },
  { at: 26.4, end: 29.4, clock: 845, who: 'you', text: 'How much is one turn? I’ll weigh it later.' },
  { at: 33.4, end: 36.4, clock: 920, who: 'you', text: 'The motor can share a battery with the board.' },
  { at: 37.8, end: 42.2, clock: 1172, who: 'ask', text: 'I tried this last night, and the board reboots every time the motor starts. Why?' },
  { at: 44.2, end: 53.0, clock: 1181, who: 'it', text: 'The motor gulps current as it starts. That drags the 5 volts down and the board resets. A big capacitor here covers the dip.' },
];

export function run(strokes: Stroke[], t0: number, t1: number, gone = Infinity): Item[] {
  const lift = 22; // 抬笔也要时间
  const total = strokes.reduce((a, s) => a + s.len + lift, 0);
  let t = t0;
  return strokes.map((s) => {
    const d = ((t1 - t0) * s.len) / total;
    const item = { s, t0: t, t1: t + d, gone };
    t += d + ((t1 - t0) * lift) / total;
    return item;
  });
}

export const MAIN_END = 54;
export const FULL_END = 59;

export function timeline(): Item[] {
  return [
    ...run([...A.title(), ...A.cat(...A.CAT_AT), ...A.ground()], -3, -1),
    ...run(A.hopperShade(), 4.6, 5.2),
    ...run(A.hopper(), 0.3, 2.6),
    ...run(A.kibble(), 2.8, 4.5),
    ...run(A.drop(), 7.6, 9.4, 15.0),
    ...run(A.bowlOld(), 9.7, 11.3, 15.3),
    ...run([...A.tube(), ...A.screw()], 17.6, 20.0),
    ...run(A.motor(), 20.1, 21.3),
    ...run([...A.fall(), ...A.bowlNow(), ...A.food()], 21.5, 23.8),
    ...run(A.turn(), 26.8, 28.6),
    ...run(A.battery(), 33.4, 34.5),
    ...run(A.board(), 34.6, 36.0),
    ...run(A.wires(), 36.1, 37.2),
    ...run(A.loop(), 38.0, 39.0, 44.0),
    ...run(A.dip(), 44.6, 48.4),
    ...run(A.capacitor(), 49.4, 50.2),
    ...run(A.capNote(), 50.4, 51.6),
    // 这场会话的其他角落，拉远时一起出现
    ...run(A.ideas(), 54.2, 57.4),
    ...run(A.sizing(), 54.5, 57.8),
    ...run(A.jam(), 54.8, 58.2),
    ...run(A.schedule(), 54.6, 57.8),
    ...run(A.housing(), 55.0, 58.4),
    ...run(A.shopping(), 55.4, 58.8),
  ];
}

export const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function lineAt(t: number): Line | undefined {
  let found: Line | undefined;
  for (const l of LINES) if (t >= l.at) found = l;
  return found;
}

export function clockAt(t: number): number {
  let i = 0;
  while (i + 1 < LINES.length && LINES[i + 1].at <= t) i++;
  const l = LINES[i];
  const n = LINES[i + 1];
  const said = l.clock + Math.max(0, Math.min(t, l.end) - l.at);
  if (!n || t <= l.end) return t > MAIN_END ? Math.min(1450, said + (t - MAIN_END) * 52) : said;
  const u = (t - l.end) / (n.at - l.end);
  return said + (n.clock - said) * u * u * (3 - 2 * u);
}

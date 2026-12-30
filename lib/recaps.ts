// 三场示例会话的总结。摘要、导图、文档读的是同一份数据。

import * as A from './art';
import type { Stroke } from './ink';

export type Hue = 'coral' | 'mint' | 'sky' | 'iris' | 'amber' | 'rose';
export interface Src { at: string; quote: string }
export interface Entry {
  icon: string;
  title: string;
  tag: string;
  hue: Hue;
  text?: string;
  points?: string[];
  take?: string;
  src?: Src;
}
export interface Section { kind: 'path' | 'cards' | 'line'; title: string; short: string; items: Entry[] }
export interface Recap {
  id: string;
  name: string;
  when: string;
  facts: string[];
  title: string;
  band: string;
  figure: { art: () => Stroke[]; box: [number, number, number, number]; caption: string };
  sections: Section[];
  end: string;
}

export const RECAPS: Recap[] = [
  {
    id: 'feeder',
    name: 'Cat feeder',
    when: '24 min',
    facts: ['24 min', '4 questions asked', '11 sketches'],
    title: 'Cat feeder: a version that works',
    band: 'The goal: a week of dry food, served in portions, with nobody home and one very determined cat.',
    figure: { art: () => [...A.title(), ...A.feeder(), ...A.dip(), ...A.capNote(), ...A.turn()], box: [10, 26, 1086, 616], caption: 'The main sketch, as you left it at 23:40' },
    sections: [
      {
        kind: 'path', title: 'From hopper to bowl', short: 'How it works',
        items: [
          { icon: 'hopper', title: 'Hopper', tag: '1 litre', hue: 'coral', text: 'Seven days at 55 g a day is 385 g, and kibble runs about 400 g a litre. A 10 cm cube is enough.', src: { at: '10:48', quote: 'How big does it need to be for a week?' } },
          { icon: 'screw', title: 'Screw feed', tag: 'Replaces the drop', hue: 'mint', text: 'A motor turns a screw that pushes food out sideways, so there is no opening for a paw to reach up.', src: { at: '08:40', quote: 'So, a screw. A motor turns it and pushes a little out sideways, into the bowl over here.' } },
          { icon: 'bowl', title: 'Bowl', tag: 'Twice a day', hue: 'sky', text: 'Breakfast at 7:00 and dinner at 18:00, plus a button on the front for a manual feed.', src: { at: '16:22', quote: 'Seven and six. And a button, for when I’m weak.' } },
        ],
      },
      {
        kind: 'cards', title: 'What got decided', short: 'Decided',
        items: [
          { icon: 'paw', title: 'Paw-proof path', tag: 'Settled', hue: 'mint', points: ['Screw feed in place of the straight drop', 'No gap at the outlet wide enough for a paw', 'Flap and carousel ideas are out'], take: 'The first design lost to one paw. This one has nothing to grab.', src: { at: '08:12', quote: 'Hm, no. She’d get a paw up there and empty the whole thing.' } },
          { icon: 'turn', title: 'No jams at the neck', tag: 'Settled', hue: 'sky', points: ['Kibble can lock into an arch where the hopper narrows', 'Two pins on the shaft break the arch every turn'], take: 'Stir it before reshaping it. Pins are cheaper than a new hopper.', src: { at: '12:30', quote: 'Will it jam?' } },
          { icon: 'bolt', title: 'Steady power', tag: 'Found the bug', hue: 'iris', points: ['The motor’s start-up pulls the 5 V rail down', 'The board resets when that happens', '470 µF across the battery covers the dip'], take: 'The reboot was never a software problem.', src: { at: '19:32', quote: 'I tried this last night, and the board reboots every time the motor starts. Why?' } },
        ],
      },
      {
        kind: 'cards', title: 'Still open', short: 'Open',
        items: [
          { icon: 'scale', title: 'Portion size', tag: 'Measure it', hue: 'amber', points: ['How many grams does one turn push out?', 'You said you would weigh it'], take: 'Everything about portions waits on this number.', src: { at: '14:05', quote: 'How much is one turn? I’ll weigh it later.' } },
          { icon: 'flash', title: 'Power cuts', tag: 'Suggested', hue: 'coral', points: ['The board forgets when it last fed her', 'Saving the time to flash would fix it'], take: 'Without it, a blackout means a second breakfast.', src: { at: '21:03', quote: 'What if the power goes out?' } },
          { icon: 'wash', title: 'Cleaning', tag: 'Not discussed', hue: 'iris', points: ['The screw touches food, so it has to come out', 'No sketch covers this yet'], take: 'Worth a look before you glue anything.' },
        ],
      },
      {
        kind: 'line', title: 'Next up', short: 'Next',
        items: [
          { icon: 'scale', title: 'Weigh ten turns', tag: 'Kitchen scale', hue: 'amber', text: 'Divide by ten → grams per turn → turns per meal' },
          { icon: 'solder', title: 'Add the capacitor', tag: '470 µF', hue: 'coral', text: 'Solder it across the battery → start the motor → no reboot' },
          { icon: 'play', title: 'Run it for a day', tag: 'You at home', hue: 'mint', text: 'Two meals → watch the neck → watch the cat' },
        ],
      },
    ],
    end: 'It all rests on the screw. Once one turn always means the same portion, the rest is wiring.',
  },
  {
    id: 'signup',
    name: 'Sign-up flow',
    when: '17 min',
    facts: ['17 min', '2 questions asked', '6 sketches'],
    title: 'Sign-up: from five screens to two',
    band: 'The question: what do we really need to know before someone sees the product?',
    figure: { art: A.flow, box: [20, 20, 1020, 620], caption: 'The flow you marked up, with the shortcut drawn in' },
    sections: [
      {
        kind: 'path', title: 'The new way in', short: 'New flow',
        items: [
          { icon: 'mail', title: 'Email', tag: 'One field', hue: 'sky', text: 'The only thing asked up front. It doubles as the account name.', src: { at: '03:18', quote: 'Email we need. Fine. Everything after that, I’m not sure.' } },
          { icon: 'key', title: 'Six-digit code', tag: 'No password', hue: 'iris', text: 'Proves the address works and signs them in, both in a single step.', src: { at: '09:44', quote: 'Can we get rid of the password altogether?' } },
          { icon: 'board', title: 'First board', tag: 'Straight in', hue: 'mint', text: 'They land on something they can use. Setup waits until it matters.', src: { at: '11:02', quote: 'Just drop them on a board. Let them scribble.' } },
        ],
      },
      {
        kind: 'cards', title: 'What happens to the old screens', short: 'Old screens',
        items: [
          { icon: 'scissors', title: 'Password', tag: 'Cut', hue: 'coral', points: ['Replaced by the emailed code', 'Takes the reset flow with it'], take: 'One screen gone, and a support topic with it.', src: { at: '09:44', quote: 'Can we get rid of the password altogether?' } },
          { icon: 'later', title: 'Team name', tag: 'Later', hue: 'sky', points: ['Means nothing to someone on their own', 'Ask when they invite a second person'], take: 'Same question, asked at the moment it makes sense.', src: { at: '12:51', quote: 'Nobody has a team in the first minute.' } },
          { icon: 'scissors', title: 'Survey', tag: 'Cut', hue: 'rose', points: ['Three questions nobody on the team reads', 'Usage already answers two of them'], take: 'If we miss it in a month, it can come back.', src: { at: '07:29', quote: 'Why ask any of this before they’ve seen it?' } },
        ],
      },
      {
        kind: 'cards', title: 'Still open', short: 'Open',
        items: [
          { icon: 'clock', title: 'Expired codes', tag: 'Edge case', hue: 'amber', points: ['How long does a code last?', 'What does the screen say when it runs out?'], take: 'Decide the wording along with the timing.', src: { at: '14:20', quote: 'What did I miss?' } },
          { icon: 'key', title: 'Existing users', tag: 'Migration', hue: 'iris', points: ['People with passwords still expect to type one', 'Both ways in, or one clean switch?'], take: 'This one needs whoever owns support in the room.' },
        ],
      },
      {
        kind: 'line', title: 'Next up', short: 'Next',
        items: [
          { icon: 'pen', title: 'Draw the two screens', tag: 'Design', hue: 'sky', text: 'Email → code → every error state' },
          { icon: 'count', title: 'Note today’s drop-off', tag: 'Baseline', hue: 'amber', text: 'Per screen → before anything ships' },
          { icon: 'play', title: 'Try it on five people', tag: 'Test', hue: 'mint', text: 'Watch them → say nothing → write it down' },
        ],
      },
    ],
    end: 'Ask for an email, prove it, and get out of the way. Everything else can wait for its moment.',
  },
  {
    id: 'eigen',
    name: 'Eigenvectors',
    when: '31 min',
    facts: ['31 min', '3 questions asked', '8 sketches'],
    title: 'Eigenvectors, explained to myself',
    band: 'The aim: be able to draw what Av = λv means without looking anything up.',
    figure: { art: A.eigen, box: [40, 30, 990, 530], caption: 'Your worked example, with the check added at the end' },
    sections: [
      {
        kind: 'path', title: 'The idea in three steps', short: 'The idea',
        items: [
          { icon: 'grid', title: 'A matrix moves vectors', tag: 'Start here', hue: 'sky', text: 'Multiply by A and every arrow from the origin lands somewhere new.', src: { at: '02:40', quote: 'Forget the formula. What does it do to an arrow?' } },
          { icon: 'turn', title: 'Most of them turn', tag: 'The usual case', hue: 'coral', text: 'The arrow (1, 0) becomes (2, 1). New length, new direction.', src: { at: '06:15', quote: 'So this one swings up and gets longer.' } },
          { icon: 'arrowup', title: 'A few only stretch', tag: 'Eigenvectors', hue: 'mint', text: 'They stay on their own line. The stretch factor is the eigenvalue, λ.', src: { at: '08:58', quote: 'Oh. This one doesn’t turn at all.' } },
        ],
      },
      {
        kind: 'cards', title: 'The worked example', short: 'Example',
        items: [
          { icon: 'arrowup', title: 'Direction (1, 1)', tag: 'λ = 3', hue: 'mint', points: ['A sends it to (3, 3)', 'Same line, three times as long'], take: 'The strongest stretch in this matrix.', src: { at: '13:07', quote: 'Two plus one is three, one plus two is three. Three, three.' } },
          { icon: 'equal', title: 'Direction (1, −1)', tag: 'λ = 1', hue: 'sky', points: ['A sends it to (1, −1)', 'Nothing changes at all'], take: 'An eigenvalue of 1 means “leave it alone”.', src: { at: '15:33', quote: 'And this one just sits there.' } },
          { icon: 'keep', title: 'Two quick checks', tag: 'Added by Unruled', hue: 'iris', points: ['3 + 1 = 4, the sum of the diagonal', '3 × 1 = 3, the determinant'], take: 'If either check fails, an eigenvalue is wrong.', src: { at: '22:46', quote: 'How do I know I haven’t missed one?' } },
        ],
      },
      {
        kind: 'cards', title: 'Where it got shaky', short: 'Shaky',
        items: [
          { icon: 'turn', title: 'Rotations', tag: 'Ask again', hue: 'amber', points: ['A quarter turn moves every direction', 'So it has no real eigenvectors'], take: 'You got here, then moved on fast. Worth a second pass.', src: { at: '26:10', quote: 'But what if everything turns?' } },
          { icon: 'undo', title: 'Negative λ', tag: 'Mixed up once', hue: 'rose', points: ['The arrow flips but keeps to its line', 'It still counts as an eigenvector'], take: 'Same line is the test. Facing the same way is not.', src: { at: '18:21', quote: 'It’s backwards, so no? Wait. Yes.' } },
        ],
      },
      {
        kind: 'line', title: 'Before the exam', short: 'Practice',
        items: [
          { icon: 'pen', title: 'Redo it blank', tag: 'Tomorrow', hue: 'sky', text: 'Empty board → same matrix → no notes' },
          { icon: 'grid', title: 'Try a 3 × 3', tag: 'By hand', hue: 'coral', text: 'Find λ → find the lines → run both checks' },
          { icon: 'mic', title: 'Teach it to someone', tag: 'Out loud', hue: 'mint', text: 'If they can draw it → you know it' },
        ],
      },
    ],
    end: 'An eigenvector sits on a line the matrix can stretch or flip, but never swing away from.',
  },
];

export function markdown(r: Recap): string {
  const src = (e: Entry) => (e.src ? ` (${e.src.at})` : '');
  return [
    `# ${r.title}`, '', r.band, '',
    ...r.sections.flatMap((s) => [
      `## ${s.title}`, '',
      ...s.items.flatMap((e) =>
        s.kind === 'line'
          ? [`- [ ] **${e.title}**: ${e.text}`]
          : [`### ${e.title}${src(e)}`, '', ...(e.text ? [e.text] : []), ...(e.points ?? []).map((p) => `- ${p}`), ...(e.take ? ['', `> ${e.take}`] : []), ''],
      ),
      '',
    ]),
    r.end, '',
  ].join('\n').replace(/\n{3,}/g, '\n\n');
}

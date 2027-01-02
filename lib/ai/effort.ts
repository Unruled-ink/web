import type OpenAI from 'openai';
import type { Mind } from './answer';
import { transcript, type Said } from './gate';

// 这个问题值得想多久。简单的马上答；要一步步算的换更强的模型。
// cost 是用几个 credits。只有这里知道，应用照着服务端说的扣；要改只改这里，别在界面上写死是几个。总结用几个在 recap.ts 里。

const HARD = {
  type: 'score' as const,
  name: 'thinking',
  instructions: `Someone at a whiteboard asks a partner who sees the drawing and can answer aloud and draw on it. How much careful thinking does the question need before a good answer?`,
  levels: [
    { label: 'little', description: 'A sharp colleague would answer at once: a definition, a fact, a yes or no, a common cause, naming or labelling something, a rephrasing, a short opinion.' },
    { label: 'some', description: 'A moment of thought: comparing two options, a simple estimate, a short how-to, adding one small part or a simple graph to the drawing.' },
    { label: 'a lot', description: 'Working it through: a calculation or proof with several steps, checking the whole drawing for mistakes, a new design or diagram with several connected parts, weighing many constraints.' },
  ],
};

/** 有多难，0 到 2。看不出来就是 NaN */
export async function howHard(client: OpenAI, question: string, said: Said[], signal?: AbortSignal): Promise<number> {
  try {
    const { answers: [a] } = await client.decisions.create(
      { model: 'gpt-6-luna', input: `Said before:\n${transcript(said.slice(-8)) || '(nothing)'}\n\nQuestion: ${question}`, questions: [HARD] },
      { signal, timeout: 1500, maxRetries: 0 },
    );
    return a?.type === 'score' ? a.score : NaN;
  } catch {
    return NaN;
  }
}

/** 难题在 24 道要算的题上实测过：不想 6/12，Terra 想一下 32/36，Sol 36/36。Sol 一次约 2 美分，是前两档的三倍多 */
const DEEP = { model: 'gpt-6.2-sol', effort: 'medium', cost: 2 } as const;
const SOME = { model: 'gpt-6.1-terra', effort: 'low', cost: 1 } as const;
const QUICK = { model: 'gpt-6.1-terra', effort: 'none', cost: 1 } as const;

/** 用哪个模型、想多久、用几个 credits。deep 为 false 就不用贵的那个。看不出难度取中间。Live 也照这个来：中等的不想就答，会讲不全 */
export function mindFor(hard: number, deep: boolean): Mind & { cost: number } {
  return hard >= 1 && deep ? DEEP : hard < 0.5 ? QUICK : SOME;
}

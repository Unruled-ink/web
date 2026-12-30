import type OpenAI from 'openai';
import { transcript, type Said } from './gate';

// 点了 Ask 之后，这个问题值得想多久。简单的马上答，难的才慢慢想。

export type Effort = 'none' | 'low' | 'medium';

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

export async function effortFor(client: OpenAI, question: string, said: Said[], signal?: AbortSignal): Promise<{ effort: Effort; score: number }> {
  const { answers: [a] } = await client.decisions.create(
    { model: 'gpt-6-luna', input: `Said before:\n${transcript(said.slice(-8)) || '(nothing)'}\n\nQuestion: ${question}`, questions: [HARD] },
    { signal, timeout: 1500, maxRetries: 0 },
  );
  if (a?.type !== 'score') return { effort: 'low', score: NaN };
  // 分界来自三十多个中英文问题的实测
  return { effort: a.score < 0.5 ? 'none' : a.score < 1 ? 'low' : 'medium', score: a.score };
}

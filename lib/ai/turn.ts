import type OpenAI from 'openai';
import { howHard } from './effort';
import type { Said } from './gate';

// Live 模式里听到一句话之后怎么办。用 OpenAI 的 Decisions API，它直接给概率，不生成文字。分两步：
//   1. 说完没？很短的一问。没说完就等下半句
//   2. 说完了，要不要回？
// 等了几秒还没有下半句，应用会带着 settled 再问一次：第一步放宽，只拦明显断在半句上的
// 判断要不要回的同时，顺便看看这个问题有多难，应用提问时带回来，省得再等一次
// 另外告诉应用：这句话是不是在让它接着讲。它讲到一半时听到「嗯」「继续」，应该往下讲，不是重新回答

export type Turn = 'wait' | 'quiet' | 'reply';
export type Verdict = { turn: Turn; go: boolean; hard?: number };

const FINISHED = {
  type: 'predicate' as const,
  name: 'finished',
  instructions: `Speech transcript, closing punctuation removed. Has the speaker finished what they were saying in the last message? False when it breaks off and more words must follow, as in "and then", "so if we", "because the", "然后", "如果这样的话", "就是那个". True for anything that stands on its own, however short: "why", "ok", "then what", "然后呢", "为什么".`,
};

const RULES = `A person sketches on a whiteboard and thinks out loud. Unruled is a voice partner that can see the board, talk and draw. User messages are what the person said, transcribed automatically; assistant messages are what Unruled said. Judge only the last user message; earlier ones are context.`;
const KIND = {
  type: 'choice' as const,
  name: 'kind',
  instructions: 'What is the person doing with their last message?',
  choices: [
    { value: 'asking', description: 'Asking a question they want answered, or asking for something to be explained, checked, summarised, drawn or changed. Includes short ones such as "why" or "then what", and saying they are stuck.' },
    { value: 'handing over', description: 'Telling Unruled itself to speak, or to carry on with what it was saying, as in "go ahead", "go on", "your turn", "你说吧", "继续", "往下讲", or checking that it is there, as in "hello?", "喂？". Not when the person moves on themselves, as in "okay, moving on" or "next".' },
    { value: 'stopping', description: 'Telling Unruled to stop talking, wait, or drop the subject, as in "stop", "that is enough", "never mind", "别讲了", "算了". Not when a question follows.' },
    { value: 'answering', description: 'Answering a question that Unruled asked in the message just before.' },
    { value: 'disputing', description: 'Doubting or correcting what Unruled just said or drew, or checking their own view of it, as in "but your arrow points up", "wait, I think that one is negative, right", "不对吧，应该是五升", "你画反了". Hedged and rambling counts too. Not when they fix, rethink or describe their own drawing.' },
    { value: 'narrating', description: 'Describing what they draw, stating a fact, or thinking out loud, including a question they answer themselves in the same breath.' },
    { value: 'acknowledging', description: 'Only reacting to what Unruled said: ok, right, thanks, got it.' },
    { value: 'elsewhere', description: 'Talking to somebody else, or about something that is not on the board, such as a lost pen, a phone call or the weather.' },
  ],
};
const WANTS = ['asking', 'handing over', 'answering', 'disputing'], GO = ['handing over', 'acknowledging'];

/** 用两百多句中英文实测定的。第一步误判成没说完，只是多等两秒再问一次；第二步收得紧，插嘴比慢一拍更糟 */
const LIMIT = { finished: 0.2, settled: 0.05, reply: 0.6 };

/** 听写会给没说完的话也加上问号或句号，所以去掉结尾的标点再判断 */
const bare = (s: string) => s.replace(/[\s?？.。!！,，…]+$/u, '') || s;
/** 说完没只看最后一句。整段一起看，前面说得越长越容易误判成没说完 */
const last = (s: string) => s.match(/[^.?!。？！]+[.?!。？！]*/gu)?.at(-1)?.trim() || s;
const message = (l: Said) => ({ role: l.who === 'user' ? ('user' as const) : ('assistant' as const), content: l.text });

export async function decide(client: OpenAI, said: Said[], latest: string, settled = false, signal?: AbortSignal): Promise<Verdict> {
  const words = { role: 'user' as const, content: bare(latest) };
  const ask = async (input: OpenAI.Decisions.DecisionCreateParams['input'], question: typeof FINISHED | typeof KIND) =>
    (await client.decisions.create({ model: 'gpt-6-luna', input, questions: [question] }, { signal })).answers[0];

  const first = await ask([...said.slice(-4).map(message), { role: 'user', content: bare(last(latest)) }], FINISHED);
  if (first?.type !== 'predicate' || first.probability < (settled ? LIMIT.settled : LIMIT.finished)) return { turn: 'wait', go: false };

  const [second, hard] = await Promise.all([ask([{ role: 'developer', content: RULES }, ...said.slice(-12).map(message), words], KIND), howHard(client, latest, said, signal)]);
  if (second?.type !== 'choice') return { turn: 'quiet', go: false }; // 拒答当作拿不准
  const chance = (kinds: string[]) => second.probabilities.filter((p) => kinds.includes(String(p.value))).reduce((sum, p) => sum + p.probability, 0);
  const turn = chance(WANTS) >= LIMIT.reply ? 'reply' : 'quiet';
  return { turn, go: chance(GO) >= LIMIT.reply, ...(turn === 'reply' && !Number.isNaN(hard) && { hard }) };
}

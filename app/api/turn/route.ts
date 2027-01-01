import OpenAI from 'openai';
import { fail, gate, readSaid, why } from '@/lib/ai/gate';
import { decide } from '@/lib/ai/turn';

// 只有 Live 模式用：听到一句话之后，先判断说完没，说完了再判断要不要回。
// POST {"said": [...], "latest": "..."} → {"turn": "wait"} 没说完 | "quiet" 不用回 | "reply" 要回
// 等了几秒没有下半句，再带上 "settled": true 问一次，「说完没」就放宽
// 要回的时候带着 "hard"，这个问题有多难，提问时原样带回来
// 还有 "go": true 表示这句话是「嗯」「继续」一类，它正讲着的话就接着讲

export const maxDuration = 15;

export async function POST(request: Request) {
  const closed = gate(request, 'OPENAI_API_KEY');
  if (closed instanceof Response) return closed;
  const body = await request.json().catch(() => null);
  const latest = typeof body?.latest === 'string' ? body.latest.trim().slice(0, 2000) : '';
  if (!latest) return fail(400, 'bad-request');
  try {
    const verdict = await decide(new OpenAI({ timeout: 5000, maxRetries: 1 }), readSaid(body.said), latest, body.settled === true, request.signal);
    return Response.json(verdict);
  } catch (e) {
    if (request.signal.aborted) return new Response(null, { status: 499 });
    console.error('turn: could not decide |', why(e));
    return fail(502, 'model-down');
  }
}

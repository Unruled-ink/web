import Anthropic from '@anthropic-ai/sdk';
import { fail, gate, readSaid, transcript, why } from '@/lib/ai/gate';

// 只有 Live 模式用：听到一句话之后，判断该开口还是继续听。拿不准就不出声。
// POST {"said": [...], "latest": "...", "drawing": true} → {"speak": false}

export const maxDuration = 15;

const SYSTEM = `You decide when Unruled, a voice partner at someone's whiteboard, should speak. The person is drawing and talking in a live session. You get the recent conversation and the latest thing they said, as heard by speech recognition, so expect small mistakes. They may mix languages.

Set speak to true when the latest words hand the turn over:
- they ask something, or ask for something to be drawn, checked, explained or changed
- they answer a question Unruled just asked, or react to it in a way that needs a reply
- they say they are stuck, or invite a comment

Set speak to false when they still have the turn:
- the sentence is unfinished or trails off ("then...", "so if this one", "然后")
- they are narrating what they draw, naming parts, or thinking out loud
- they put a question to themselves and carry on, or talk to someone else in the room
- it is a filler, an acknowledgement ("ok", "right", "嗯") or noise

Being interrupted while thinking is worse than waiting a moment longer. If it could go either way, set speak to false.`;

const SCHEMA = { type: 'object', properties: { speak: { type: 'boolean' } }, required: ['speak'], additionalProperties: false };

export async function POST(request: Request) {
  const closed = gate(request, 'ANTHROPIC_API_KEY');
  if (closed) return closed;
  const body = await request.json().catch(() => null);
  const latest = typeof body?.latest === 'string' ? body.latest.trim().slice(0, 2000) : '';
  if (!latest) return fail(400, 'bad-request');
  const before = transcript(readSaid(body.said).slice(-12));
  try {
    const m = await new Anthropic({ timeout: 6000, maxRetries: 1 }).messages.create(
      {
        model: 'claude-haiku-5-5',
        max_tokens: 1024,
        output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
        system: SYSTEM,
        messages: [
          {
            role: 'user',
            content: `Conversation so far:\n${before || '(nothing yet)'}\n\nLatest words: ${JSON.stringify(latest)}\nThe pen is ${body.drawing === true ? 'moving right now' : 'resting'}.`,
          },
        ],
      },
      { signal: request.signal },
    );
    const text = m.content.findLast((b) => b.type === 'text')?.text;
    const speak = m.stop_reason === 'end_turn' && !!text && JSON.parse(text)?.speak === true;
    return Response.json({ speak });
  } catch (e) {
    if (request.signal.aborted) return new Response(null, { status: 499 });
    console.error('turn: could not decide |', why(e));
    return fail(502, 'model-down');
  }
}

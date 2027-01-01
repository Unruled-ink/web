import OpenAI from 'openai';
import { answer, type Plotted } from '@/lib/ai/answer';
import { howHard, mindFor } from '@/lib/ai/effort';
import { fail, gate, readSaid, why } from '@/lib/ai/gate';
import { Pieces } from '@/lib/ai/pieces';
import { giveBack, take } from '@/lib/shop/wallet';

// 看着白板回答一个问题。一行一个 JSON，边想边发：
//   {"cost": 1}      这次用几个 credits，难题用得多。总是第一行
//   {"say": "..."}    这一步要说的话。每来一个 say 就是新的一步，一步接一步放完
//   {"place": {...}}  这一步画在哪一块，动笔前先到。fresh 表示是新画的，不是在原有的东西上标注
//   {"ink": {...}}    画在板上的一样东西，坐标和收到的图一致，可以超出图的右边和下边
//   {"done": true} 或 {"error": "..."}  最后一行。done 后面带着 left，还剩多少
// 开始答就先扣掉，没答成再放回去。不够时返回 402；够平常的问题、不够难题的，就用平常的模型答

export const maxDuration = 120;

const JPEG = /^\/9j\/[A-Za-z0-9+/]+={0,2}$/;

export async function POST(request: Request) {
  const who = gate(request, 'OPENAI_API_KEY');
  if (who instanceof Response) return who;
  const b = await request.json().catch(() => null);
  const question = typeof b?.question === 'string' ? b.question.trim().slice(0, 2000) : '';
  const size = [b?.width, b?.height];
  if (!question || !size.every((v) => Number.isFinite(v) && v > 0 && v <= 2000)) return fail(400, 'bad-request');
  if (typeof b.image !== 'string' || b.image.length > 4_000_000 || !JPEG.test(b.image)) return fail(400, 'bad-image');
  const numbers = (v: unknown): v is number[] => Array.isArray(v) && v.length === 4 && v.every(Number.isFinite);
  const focus = numbers(b.focus) ? b.focus.map(Math.round) : null;
  const graphs: Plotted[] = (Array.isArray(b.graphs) ? b.graphs : [])
    .filter((g: Plotted) => typeof g?.graph === 'string' && /^[\w-]{1,20}$/.test(g.graph) && numbers(g.area) && numbers(g.range))
    .slice(-12)
    .map(({ graph, area, range }: Plotted) => ({ graph, area: area.map(Math.round), range: range.map((v) => Number(v.toPrecision(6))) }));
  const room: number[][] = (Array.isArray(b.room) ? b.room : []).filter(numbers).slice(0, 6).map((r: number[]) => r.map(Math.round));
  const language = typeof b.language === 'string' && /^[A-Za-z0-9-]{2,20}$/.test(b.language) ? b.language : 'en';

  const pen = typeof b.pen === 'string' && /^[a-z]{3,12}$/.test(b.pen) ? b.pen : 'orange';

  const stop = new AbortController(); // 对方走了就别再花钱生成
  request.signal.addEventListener('abort', () => stop.abort());
  const client = new OpenAI({ maxRetries: 1 });
  const said = readSaid(b.said);
  // 对话里判断要不要回的时候已经顺便看过难度，应用会带过来；别的现在看
  const hard = typeof b.hard === 'number' ? b.hard : await howHard(client, question, said, stop.signal);
  let mind = mindFor(hard, b.deep !== false);

  let paid: Awaited<ReturnType<typeof take>> = null;
  if (who.wallet) {
    try {
      paid = await take(who.wallet, 'credits', mind.cost);
      if (!paid && mind.cost > mindFor(hard, false).cost) {
        mind = mindFor(hard, false);
        paid = await take(who.wallet, 'credits', mind.cost);
      }
    } catch (e) { console.error('ask: no ledger |', why(e)); return fail(503, 'ledger-down'); }
    if (!paid) return fail(402, 'spent');
  }

  const lines = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(out) {
      const send = (v: object) => out.enqueue(lines.encode(JSON.stringify(v) + '\n'));
      let given = false; // 发出去过内容了
      try {
        send({ cost: mind.cost });
        const stream = await answer(client, { question, image: b.image, width: size[0], height: size[1], focus, graphs, room, said, language, pen, hanzi: b.hanzi === true }, mind, stop.signal);
        const pieces = new Pieces();
        let end = 'cut-off'; // 没等到结束事件就断了
        for await (const e of stream) {
          if (e.type === 'response.output_text.delta') for (const p of pieces.push(e.delta)) { send(p); given = true; }
          else if (e.type === 'response.refusal.done') end = 'refused';
          else if (e.type === 'response.completed' && end !== 'refused') end = 'done';
          else if (e.type === 'response.incomplete') end = e.response.incomplete_details?.reason ?? 'incomplete';
          else if (e.type === 'response.failed') end = e.response.error?.code ?? 'failed';
          else if (e.type === 'error') end = e.code ?? 'error';
        }
        if (end !== 'done') console.error('ask: stopped |', end);
        send(end === 'done' ? { done: true, ...(paid && { left: { plan: paid.plan, until: paid.until, month: paid.month, credits: paid.credits, voice: paid.voice } }) } : { error: end === 'refused' || end === 'content_filter' ? 'refused' : 'model-down' });
      } catch (e) {
        if (!stop.signal.aborted) {
          console.error('ask: failed |', why(e));
          send({ error: 'model-down' });
        }
      }
      if (paid && !given) await giveBack(who.wallet!, mind.cost, paid.fromPlan).catch((e) => console.error('ask: not given back |', why(e)));
      try { out.close(); } catch {} // 对方已经走了
    },
    cancel() { stop.abort(); },
  });
  return new Response(body, { headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store' } });
}

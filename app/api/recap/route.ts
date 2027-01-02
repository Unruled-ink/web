import OpenAI from 'openai';
import { fail, gate, readAll, why } from '@/lib/ai/gate';
import { earlyTitle, readRecap, recapCost, writeRecap } from '@/lib/ai/recap';
import { giveBack, take } from '@/lib/shop/wallet';

// 把一块白板写成总结。POST {"said": [{"at", "who", "text"}, ...], "image": "<整块板的 JPEG>"}，一行回一个 JSON：
//   {"cost": 1}        用几个 credits，长的用得多。总是第一行
//   {"title": "..."}   标题先到，正文还在写
//   {"recap": {...}}   写好了。每一条的 line 是 said 里的第几句，-1 是没对上
//   {"done": true} 或 {"error": "..."}  最后一行。done 后面带着 left，还剩多少
// 开始写就先扣掉，没写成再放回去。不够时返回 402，应用会改用 iPad 自己的模型写

export const maxDuration = 180;

const JPEG = /^\/9j\/[A-Za-z0-9+/]+={0,2}$/;

export async function POST(request: Request) {
  const who = gate(request, 'OPENAI_API_KEY');
  if (who instanceof Response) return who;
  const b = await request.json().catch(() => null);
  const said = readAll(b?.said), image = typeof b?.image === 'string' ? b.image : null;
  if (image !== null && (image.length > 3_500_000 || !JPEG.test(image))) return fail(400, 'bad-image');
  if (!said.length && (!image || b?.said?.length)) return fail(400, 'bad-request'); // 话没读懂的，不能只看着图写

  let cost = recapCost(said);
  let paid: Awaited<ReturnType<typeof take>> = null;
  if (who.wallet) {
    try {
      paid = await take(who.wallet, 'credits', cost);
      if (!paid && cost > 1) paid = await take(who.wallet, 'credits', (cost = 1)); // 只剩一个了，长的也写，就算一个
    } catch (e) { console.error('recap: no ledger |', why(e)); return fail(503, 'ledger-down'); }
    if (!paid) return fail(402, 'spent');
  }

  const stop = new AbortController(); // 对方走了就别再花钱生成
  request.signal.addEventListener('abort', () => stop.abort());
  const lines = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(out) {
      const send = (v: object) => out.enqueue(lines.encode(JSON.stringify(v) + '\n'));
      let given = false;
      try {
        send({ cost });
        const stream = await writeRecap(new OpenAI({ maxRetries: 1 }), said, image, stop.signal);
        let text = '', titled = false, end = 'cut-off';
        for await (const e of stream) {
          if (e.type === 'response.output_text.delta') {
            text += e.delta;
            const t = titled ? null : earlyTitle(text);
            if (t) { send({ title: t }); titled = true; }
          } else if (e.type === 'response.refusal.done') end = 'refused';
          else if (e.type === 'response.completed' && end !== 'refused') end = 'done';
          else if (e.type === 'response.incomplete') end = e.response.incomplete_details?.reason ?? 'incomplete';
          else if (e.type === 'response.failed') end = e.response.error?.code ?? 'failed';
          else if (e.type === 'error') end = e.code ?? 'error';
        }
        if (end === 'done') {
          send({ recap: readRecap(text, said.length) });
          given = true;
          send({ done: true, ...(paid && { left: { plan: paid.plan, until: paid.until, month: paid.month, credits: paid.credits, voice: paid.voice } }) });
        } else {
          console.error('recap: stopped |', end);
          send({ error: end === 'refused' || end === 'content_filter' ? 'refused' : 'model-down' });
        }
      } catch (e) {
        if (!stop.signal.aborted) {
          console.error('recap: failed |', why(e));
          if (!given) send({ error: 'model-down' });
        }
      }
      if (paid && !given) await giveBack(who.wallet!, cost, paid.fromPlan).catch((e) => console.error('recap: not given back |', why(e)));
      try { out.close(); } catch {} // 对方已经走了
    },
    cancel() { stop.abort(); },
  });
  return new Response(body, { headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store' } });
}

import { fail, gate, why } from '@/lib/ai/gate';
import { look, take } from '@/lib/shop/wallet';

// 给应用一张一次性的通行证，让它直接连 ElevenLabs。声音不经过这里，密钥也不出服务器。
// POST {"use": "listen" | "speak"} → {"token": "...", "voice": "..."}。云端语音用完了返回 402
// POST {"use": "listen", "question": true}：只为听一个问题，套餐里没有云端语音的也给，不计时长
// POST {"use": "spent", "seconds": 60} → {"left": {...}}：应用按钟表报用了多久

const KINDS = { listen: 'realtime_scribe', speak: 'tts_websocket' } as const;
const VOICE = 'cgSgspJ2msm6clMCkdW9';

export async function POST(request: Request) {
  const who = gate(request, 'ELEVENLABS_API_KEY');
  if (who instanceof Response) return who;
  const body = await request.json().catch(() => null);
  if (who.wallet) {
    try {
      if (body?.use === 'spent') {
        const s = Math.round(Number(body.seconds));
        if (!(s > 0 && s <= 3600)) return fail(400, 'bad-request');
        const paid = await take(who.wallet, 'voice', s, true);
        return paid ? Response.json({ left: { plan: paid.plan, until: paid.until, month: paid.month, answers: paid.answers, voice: paid.voice } }, { headers: { 'cache-control': 'no-store' } }) : fail(401, 'no-access');
      }
      const now = await look(who.wallet);
      if (!now) return fail(401, 'no-access');
      if (now.voice.left <= 0 && !(body?.use === 'listen' && body.question === true && now.answers.left > 0)) return fail(402, 'spent');
    } catch (e) {
      console.error('voice: no ledger |', why(e));
      return fail(503, 'ledger-down');
    }
  }
  const kind = body?.use === 'listen' || body?.use === 'speak' ? KINDS[body.use as keyof typeof KINDS] : null;
  if (!kind) return fail(400, 'bad-request');
  try {
    const r = await fetch(`https://api.elevenlabs.io/v1/single-use-token/${kind}`, {
      method: 'POST',
      headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY! },
      signal: AbortSignal.timeout(8000),
    });
    const token = r.ok ? (await r.json())?.token : null;
    if (typeof token !== 'string') throw Object.assign(new Error(), { name: 'elevenlabs', status: r.status });
    return Response.json({ token, voice: process.env.UNRULED_VOICE || VOICE }, { headers: { 'cache-control': 'no-store' } });
  } catch (e) {
    console.error('voice: no token |', why(e));
    return fail(502, 'voice-down');
  }
}

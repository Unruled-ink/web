import { fail, gate, why } from '@/lib/ai/gate';
import { look, take } from '@/lib/shop/wallet';

// 给应用一张一次性的通行证，让它直接连语音服务。声音不经过这里，密钥也不出服务器。
// POST {"use": "listen" | "speak", "engine": "inworld"} → {"token", "voice", "model", "ear"}。云端语音用完了返回 402
// POST {"use": "listen", "question": true}：只为听一个问题，套餐里没有云端语音的也给，不计时长
// POST {"use": "spent", "seconds": 60} → {"left": {...}}：应用按钟表报用了多久
// 不带 engine 的是 2026 年的内测版，它只会连 ElevenLabs

/** 只能用一次的通行证。拿不到就抛错，只带是哪家和状态码 */
async function mint(name: string, url: string, init: RequestInit, key: string) {
  const r = await fetch(url, { ...init, method: 'POST', signal: AbortSignal.timeout(8000) });
  const token = r.ok ? (await r.json())?.[key] : null;
  if (typeof token !== 'string') throw Object.assign(new Error(), { name, status: r.status });
  return token;
}

const eleven = async (kind: 'realtime_scribe' | 'tts_websocket') => ({
  token: await mint('elevenlabs', `https://api.elevenlabs.io/v1/single-use-token/${kind}`, { headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY! } }, 'token'),
  voice: 'cgSgspJ2msm6clMCkdW9',
});

// 通行证五分钟内要连上，连上以后不受这个限制。听和说用的是同一种。
// 声音、模型、停多久算说完都在这里定，改了不用等应用更新
const inworld = async () => ({
  token: await mint('inworld', 'https://api.inworld.ai/auth/v1/tokens', {
    headers: { authorization: `Basic ${process.env.INWORLD_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ single_use: true, ttl: '300s' }),
  }, 'accessToken'),
  voice: 'Naomi',
  model: 'inworld-tts-2',
  // sure：多有把握才算说完；least：停多少毫秒开始看；most：最多等多少毫秒。默认的 0.4 / 768 会把一句话切成两句
  ear: { model: 'inworld/inworld-stt-1.5', sure: 0.7, least: 300, most: 1500 },
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const isOld = body?.engine !== 'inworld' && body?.use !== 'spent';
  const who = gate(request, isOld ? 'ELEVENLABS_API_KEY' : 'INWORLD_API_KEY');
  if (who instanceof Response) return who;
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
  if (body?.use !== 'listen' && body?.use !== 'speak') return fail(400, 'bad-request');
  try {
    const pass = await (isOld ? eleven(body.use === 'listen' ? 'realtime_scribe' : 'tts_websocket') : inworld());
    return Response.json(pass, { headers: { 'cache-control': 'no-store' } });
  } catch (e) {
    console.error('voice: no token |', why(e));
    return fail(502, 'voice-down');
  }
}

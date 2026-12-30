import { fail, gate, why } from '@/lib/ai/gate';

// 给应用一张一次性的通行证，让它直接连 ElevenLabs。声音不经过这里，密钥也不出服务器。
// POST {"use": "listen" | "speak"} → {"token": "...", "voice": "..."}

const KINDS = { listen: 'realtime_scribe', speak: 'tts_websocket' } as const;
const VOICE = 'cgSgspJ2msm6clMCkdW9';

export async function POST(request: Request) {
  const closed = gate(request, 'ELEVENLABS_API_KEY');
  if (closed) return closed;
  const body = await request.json().catch(() => null);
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

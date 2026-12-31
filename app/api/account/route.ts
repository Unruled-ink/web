import { fail, why } from '@/lib/ai/gate';
import { purchase } from '@/lib/shop/apple';
import { look, pass, settle } from '@/lib/shop/wallet';

// 应用把 Apple 签过名的购买凭据交上来，换一张能用一天的通行证，和还剩多少。没有账号，不收邮箱。
// POST {"device": "<AppStore.deviceVerificationID>", "proofs": ["<JWS>", ...]} → {"token": "...", "left": {...}}

export async function POST(request: Request) {
  if (!process.env.DATABASE_URL) return fail(503, 'not-open');
  const b = await request.json().catch(() => null);
  if (typeof b?.device !== 'string' || !/^[0-9a-f-]{36}$/i.test(b.device) || !Array.isArray(b.proofs)) return fail(400, 'bad-request');
  const all = b.proofs.slice(0, 200).flatMap((j: unknown) => purchase(j, b.device) ?? []);
  if (!all.length) return fail(403, 'no-purchase');
  try {
    const wallet = await settle(all), left = wallet && (await look(wallet));
    if (!left) return fail(403, 'no-purchase');
    return Response.json({ token: pass(wallet), left }, { headers: { 'cache-control': 'no-store' } });
  } catch (e) {
    console.error('account: not settled |', why(e));
    return fail(503, 'ledger-down');
  }
}

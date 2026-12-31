import { fail, why } from '@/lib/ai/gate';
import { open, purchase } from '@/lib/shop/apple';
import { settle } from '@/lib/shop/wallet';

// App Store 服务器通知（V2）：续订、退款会从这里来。地址填在 App Store Connect 里。
// 只更新见过的钱包。记不下来就返回 503，Apple 会再发

export async function POST(request: Request) {
  if (!process.env.DATABASE_URL) return fail(503, 'not-open');
  const note = open((await request.json().catch(() => null))?.signedPayload);
  if (!note) return fail(403, 'not-apple');
  const p = purchase((note.data as { signedTransactionInfo?: unknown } | undefined)?.signedTransactionInfo);
  try {
    if (p) await settle([p], true);
    return Response.json({ ok: true });
  } catch (e) {
    console.error('apple: not settled |', why(e));
    return fail(503, 'ledger-down');
  }
}

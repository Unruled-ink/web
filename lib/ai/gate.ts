import { createHash, timingSafeEqual } from 'node:crypto';
import { whose } from '../shop/wallet';

// iPad 应用用的三个接口共用这道门。两种人能进来：
//   买过东西的，带着 /api/account 发的通行证，用多少记到自己的钱包上；
//   内测的，带着 UNRULED_ACCESS 里的访问码（多个用逗号隔开），不计数。
// 两样都没设置，或缺密钥时一律 503，不会有人不经允许花掉额度。

export const fail = (status: number, error: string) => Response.json({ error }, { status });
const hash = (s: string) => createHash('sha256').update(s).digest();

/** wallet 为空的是内测，不计数 */
export function gate(request: Request, needs: string): Response | { wallet: string | null } {
  const codes = (process.env.UNRULED_ACCESS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if ((!codes.length && !process.env.DATABASE_URL) || !process.env[needs]) return fail(503, 'not-open');
  const token = (request.headers.get('authorization') ?? '').replace(/^Bearer /, ''), wallet = whose(token);
  if (wallet) return { wallet };
  const given = hash(token);
  return codes.some((c) => timingSafeEqual(hash(c), given)) ? { wallet: null } : fail(401, 'no-access');
}

export type Said = { at: number; who: 'user' | 'unruled'; text: string };

/** 最近说过的话，长度和条数都有上限，读不懂的丢掉 */
export function readSaid(v: unknown): Said[] {
  if (!Array.isArray(v)) return [];
  return v.slice(-40).flatMap((l) =>
    typeof l?.text === 'string' && l.text.trim() && Number.isFinite(l.at)
      ? [{ at: Math.round(l.at), who: l.who === 'unruled' ? ('unruled' as const) : ('user' as const), text: l.text.slice(0, 1000) }]
      : [],
  );
}

export const transcript = (said: Said[]) => said.map((l) => `[${l.at}s] ${l.who === 'user' ? 'them' : 'you'}: ${l.text}`).join('\n');

/** 写进日志的原因，只留类型和状态，不留用户说的话 */
export const why = (e: unknown) => (e instanceof Error ? `${e.name} ${(e as { status?: number }).status ?? ''}`.trim() : 'unknown');

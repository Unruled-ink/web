import { createHash, timingSafeEqual } from 'node:crypto';

// iPad 应用用的三个接口共用这道门。访问码写在 UNRULED_ACCESS 里，多个用逗号隔开。
// 没设置访问码或缺密钥时一律 503，不会有人不经允许花掉额度。

export const fail = (status: number, error: string) => Response.json({ error }, { status });
const hash = (s: string) => createHash('sha256').update(s).digest();

export function gate(request: Request, needs: string): Response | null {
  const codes = (process.env.UNRULED_ACCESS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!codes.length || !process.env[needs]) return fail(503, 'not-open');
  const given = hash((request.headers.get('authorization') ?? '').replace(/^Bearer /, ''));
  return codes.some((c) => timingSafeEqual(hash(c), given)) ? null : fail(401, 'no-access');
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

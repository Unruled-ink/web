import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { neon, NeonDbError } from '@neondatabase/serverless';
import type { Purchase } from './apple';
import { good, PLANS } from './goods';

// 账本。一个钱包记着订的哪一档、这个月用了多少、单买的还剩多少。没有账号，谁手里有 Apple 签过名的购买凭据，钱包就是谁的。

// answers_ 开头的两列记的是 credits，改名之前就建好的表，列名没动
const TABLES = [
  `create table if not exists wallets (
    id uuid primary key,
    plan text, product text, since timestamptz, until timestamptz,
    month timestamptz, answers_used int not null default 0, voice_used int not null default 0,
    answers_extra int not null default 0, voice_extra int not null default 0,
    sandbox boolean not null default false, created_at timestamptz not null default now()
  )`,
  // 订阅记最初那笔的编号，单买的记它自己的。同一笔只入一次账
  `create table if not exists receipts (
    id text primary key, wallet uuid not null references wallets (id), product text not null,
    refunded boolean not null default false, created_at timestamptz not null default now()
  )`,
];

type Row = Record<string, unknown>;
type Step = [text: string, values: unknown[]];

/** 几句话一起做，要么都成要么都不成。第一次用时表还不存在，建好再来 */
async function run(steps: Step[]): Promise<Row[][]> {
  const sql = neon(process.env.DATABASE_URL!);
  const go = () => sql.transaction(steps.map(([t, v]) => sql.query(t, v))) as Promise<Row[][]>;
  try {
    return await go();
  } catch (e) {
    if (!(e instanceof NeonDbError) || e.code !== '42P01') throw e;
    await sql.transaction(TABLES.map((t) => sql.query(t))).catch((e) => {
      if (!['42P07', '23505'].includes(e?.code)) throw e; // 别人刚好先建了
    });
    return go();
  }
}

// ---------- 算还剩多少 ----------

const quota = (k: 'credits' | 'hours', by = 1) => `case when until > now() then case plan ${Object.entries(PLANS).map(([n, p]) => `when '${n}' then ${p[k] * by}`).join(' ')} else 0 end else 0 end`;
/** 用量按月算，年付的也从付款那天起每满一个月重新开始。换了月份，用掉的归零 */
const NOW = `w as (select *, since + make_interval(months => (extract(year from age(now(), since)) * 12 + extract(month from age(now(), since)))::int) as m from wallets where id = $1 for update),
  p as (select id, plan, until, m, case when month is not distinct from m then answers_used else 0 end as answers_used, case when month is not distinct from m then voice_used else 0 end as voice_used,
    answers_extra, voice_extra, ${quota('credits')} as answers_quota, ${quota('hours', 3600)} as voice_quota from w)`;

export type Left = { plan: string | null; until: string | null; month: string | null; credits: { used: number; extra: number; left: number }; voice: { used: number; extra: number; left: number } };
const left = (r: Row): Left => {
  const pot = (k: string) => { const [used, extra, all] = [`${k}_used`, `${k}_extra`, `${k}_quota`].map((c) => Number(r[c])); return { used, extra, left: Math.max(0, all - used) + extra }; };
  const day = (v: unknown) => (v ? new Date(v as string).toISOString() : null), on = r.until !== null && new Date(r.until as string) > new Date();
  return { plan: on ? (r.plan as string) : null, until: day(r.until), month: on ? day(r.m) : null, credits: pot('answers'), voice: pot('voice') };
};
const LOOK = `with ${NOW} select * from p`;

export async function look(wallet: string): Promise<Left | null> {
  const [[r]] = await run([[LOOK, [wallet]]]);
  return r ? left(r) : null;
}

/** 用掉 n。先用套餐里的，再用单买的。不够就返回 null；语音是用完才报的，force 时能扣多少扣多少 */
export async function take(wallet: string, from: 'credits' | 'voice', n: number, force = false): Promise<(Left & { fromPlan: number }) | null> {
  const [what, other] = from === 'credits' ? ['answers', 'voice'] : ['voice', 'answers'], mine = `least($2::int, greatest(0, p.${what}_quota - p.${what}_used))`;
  const [[r]] = await run([[
    `with ${NOW}, u as (
      update wallets set month = p.m, ${what}_used = p.${what}_used + ${mine}, ${what}_extra = greatest(0, p.${what}_extra - ($2::int - ${mine})), ${other}_used = p.${other}_used
      from p where wallets.id = p.id and ($3::bool or greatest(0, p.${what}_quota - p.${what}_used) + p.${what}_extra >= $2::int)
      returning wallets.answers_used, wallets.voice_used, wallets.answers_extra, wallets.voice_extra, ${mine} as from_plan
    ) select p.id, p.plan, p.until, p.m, p.answers_quota, p.voice_quota, u.* from u, p`,
    [wallet, n, force],
  ]]);
  return r ? { ...left(r), fromPlan: Number(r.from_plan) } : null;
}

/** 没答成，原样放回去：n 个里有 fromPlan 个出自套餐，其余是单买的 */
export async function giveBack(wallet: string, n: number, fromPlan: number) {
  await run([['update wallets set answers_used = greatest(0, answers_used - $2::int), answers_extra = answers_extra + $3::int where id = $1', [wallet, fromPlan, n - fromPlan]]]);
}

// ---------- 入账 ----------

const key = (p: Purchase) => ('plan' in good(p.product)! ? `sub:${p.sub}` : `tx:${p.id}`);

/**
 * 把几笔购买记到账上，返回钱包。以前记过其中任何一笔，就还是那个钱包；分散在几个里的并到一起。
 * known：只认识以前见过的（Apple 自己发来的通知），没见过就返回 null
 */
export async function settle(all: Purchase[], known = false): Promise<string | null> {
  const mine = all.filter((p) => good(p.product));
  if (!mine.length) return null;
  const [had] = await run([['select r.wallet from receipts r join wallets w on w.id = r.wallet where r.id = any($1) group by r.wallet, w.created_at order by w.created_at', [mine.map(key)]]]);
  if (!had.length && known) return null;
  const [id, ...others] = had.length ? had.map((r) => r.wallet as string) : [randomUUID()];
  const steps: Step[] = [['insert into wallets (id, sandbox) values ($1, $2) on conflict (id) do nothing', [id, mine[0].sandbox]]];
  for (const o of others) {
    steps.push(
      ['update receipts set wallet = $1 where wallet = $2', [id, o]],
      ['with o as (select * from wallets where id = $2 for update) update wallets w set answers_extra = w.answers_extra + o.answers_extra, voice_extra = w.voice_extra + o.voice_extra from o where w.id = $1', [id, o]],
      // 两边都有订阅时留下期限晚的那个，连同它这个月的用量
      ['update wallets w set plan = o.plan, product = o.product, since = o.since, until = o.until, month = o.month, answers_used = o.answers_used, voice_used = o.voice_used from wallets o where w.id = $1 and o.id = $2 and o.until > coalesce(w.until, to_timestamp(0))', [id, o]],
      ['delete from wallets where id = $1', [o]],
    );
  }
  // 早的先记，晚的盖住早的
  for (const p of mine.sort((a, b) => a.at.getTime() - b.at.getTime())) {
    const g = good(p.product)!, k = key(p);
    if ('plan' in g) {
      steps.push(
        ['insert into receipts (id, wallet, product) values ($1, $2, $3) on conflict (id) do nothing', [k, id, p.product]],
        // 退了款的，到退款那一刻为止
        ['update wallets set plan = $2, product = $3, since = $4::timestamptz, until = $5::timestamptz where id = $1 and (since is null or since <= $4::timestamptz) and exists (select 1 from receipts where id = $6 and wallet = $1)', [id, g.plan, p.product, p.at, p.refunded ?? p.until ?? p.at, k]],
      );
    } else {
      const [col, n] = 'credits' in g ? ['answers_extra', g.credits] : ['voice_extra', g.seconds];
      steps.push(p.refunded
        // 退款比入账先到的，记下来，之后不再入账
        ? [`with old as (update receipts set refunded = true where id = $2 and not refunded returning 1), first as (insert into receipts (id, wallet, product, refunded) values ($2, $1, $4, true) on conflict (id) do nothing) update wallets set ${col} = greatest(0, ${col} - $3::int) where id = $1 and exists (select 1 from old)`, [id, k, n, p.product]]
        : [`with r as (insert into receipts (id, wallet, product) values ($2, $1, $4) on conflict (id) do nothing returning 1) update wallets set ${col} = ${col} + $3::int where id = $1 and exists (select 1 from r)`, [id, k, n, p.product]]);
    }
  }
  // 两台设备同时第一次来，会各建一个钱包，凭据只会落在其中一个上，以那个为准
  steps.push(['select wallet from receipts where id = any($1) limit 1', [mine.map(key)]]);
  const done = await run(steps);
  return (done.at(-1)![0]?.wallet as string | undefined) ?? null;
}

// ---------- 通行证 ----------

// 钱包编号加过期时间，用数据库连接串当密钥签名。换了数据库密码，旧的自然作废，应用会自己来换新的
const sign = (s: string) => createHmac('sha256', `unruled wallet ${process.env.DATABASE_URL}`).update(s).digest('base64url');
const DAY = 86_400_000;

export function pass(wallet: string): string {
  const s = `w1.${wallet}.${Date.now() + DAY}`;
  return `${s}.${sign(s)}`;
}

export function whose(token: string): string | null {
  if (!process.env.DATABASE_URL) return null;
  const [, s, wallet, until, given] = /^(w1\.([0-9a-f-]{36})\.(\d{13}))\.([\w-]{43})$/.exec(token) ?? [];
  if (!s || Number(until) < Date.now()) return null;
  return timingSafeEqual(Buffer.from(sign(s)), Buffer.from(given)) ? wallet : null;
}

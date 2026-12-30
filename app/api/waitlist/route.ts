import { neon, NeonDbError } from '@neondatabase/serverless';

// 报名：POST {"email": "..."}，存进 Neon 的 waitlist 表。
// DATABASE_URL 由 Vercel 的 Neon 集成自动写入，不要放进代码。

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/;
const reply = (status: number, error?: string) => Response.json(error ? { error } : { ok: true }, { status });

/** 写进日志的原因。报错里可能带着整条连接串，先抹掉 */
function reason(e: unknown) {
  if (!(e instanceof Error)) return 'unknown';
  const code = e instanceof NeonDbError && e.code ? `${e.code} ` : '';
  return code + e.message.replace(/\S*:\/\/\S*/g, '[url]').slice(0, 300);
}

async function save(url: string, email: string) {
  const sql = neon(url);
  // 重复报名不报错，也不告诉对方这个邮箱是否已经在名单里
  const add = () => sql`insert into waitlist (email) values (${email}) on conflict (email) do nothing`;
  try {
    await add();
  } catch (e) {
    if (!(e instanceof NeonDbError) || e.code !== '42P01') throw e;
    // 第一个人报名时表还不存在，建好再存。两个人同时撞上也没关系，后面那次写入会成功
    await sql`create table if not exists waitlist (
      id bigint generated always as identity primary key,
      email text not null unique,
      created_at timestamptz not null default now()
    )`.catch((e) => {
      if (!['42P07', '23505'].includes(e?.code)) throw e; // 别人刚好先建了
    });
    await add();
  }
}

export async function POST(request: Request) {
  const type = request.headers.get('content-type') ?? '';
  if (!type.startsWith('application/json')) return reply(415, 'json-only');
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (email.length > 254 || !EMAIL.test(email)) return reply(400, 'invalid-email');
  // 藏起来的输入框，只有机器人会填。名字特意起得不像网址或公司，免得密码管理器替真人填上。假装成功，不存
  if (body.leave_empty) return reply(200);

  const url = process.env.DATABASE_URL;
  if (!url) return reply(503, 'not-open');
  try {
    await save(url, email);
    return reply(200);
  } catch (e) {
    console.error('waitlist: could not save |', reason(e));
    return reply(500, 'not-saved');
  }
}

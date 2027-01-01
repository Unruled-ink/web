// 卖的东西和里面有多少。和应用里的 Unruled/Store/Plan.swift 是同一套数字，改一边要改另一边

/** 一个月多少 credits、多少小时云端语音。一个问题用几个 credits 在 lib/ai/effort.ts 里定，对外不说 */
export const PLANS = {
  lite: { credits: 250, hours: 0 },
  plus: { credits: 400, hours: 10 },
  pro: { credits: 800, hours: 20 },
  ultra: { credits: 4000, hours: 100 },
} as const;
export type Plan = keyof typeof PLANS;

export type Good = { plan: Plan } | { credits: number } | { seconds: number };

/** 商品编号对应什么。不认识的返回 null */
export function good(product: string): Good | null {
  const [, name, last] = /^ink\.unruled\.([a-z]+)\.(\w+)$/.exec(product) ?? [];
  if (name in PLANS && (last === 'month' || (last === 'year' && name !== 'ultra'))) return { plan: name as Plan };
  const n = /^[1-9]\d*$/.test(last ?? '') ? Number(last) : 0;
  if (name === 'credits' && n && n % 50 === 0 && n <= 1000) return { credits: n };
  if (name === 'hours' && n && n <= 30) return { seconds: n * 3600 };
  return null;
}

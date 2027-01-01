# Unruled 官网

Next.js 16（App Router）+ React 19 + TypeScript。没有 UI 库，也没有图片素材：画面、手写字和图标都由 `lib/ink.ts` 现场画出来。

```sh
pnpm install
pnpm dev        # http://localhost:3000
pnpm build && pnpm start
```

## 改内容去哪里

| 想改什么 | 文件 |
| --- | --- |
| 首屏和滚动章节的文案、节奏、取景 | `components/Story.tsx` 顶部的 `CHAPTERS` |
| 演示速度、放完停多久再进下一章 | `components/Story.tsx` 的 `PACE`、`DWELL` |
| 三句大标题的字体 | `app/globals.css` 里 `h1, .faq h2, .join h2` 那一条 |
| 会话里说的话和画的顺序 | `lib/session.ts` |
| 总结（三场会话，摘要、导图、文档共用一份数据） | `lib/recaps.ts` |
| 提问卡片 | `components/Asks.tsx` 的 `CARDS`，画在 `lib/art.ts` 的 `ASK_ART` |
| 细节、问答 | `components/Details.tsx`、`components/Faq.tsx` |
| 分享链接时的大图 | `app/opengraph-image.png`（2400×1260，直接替换）和旁边的 `.alt.txt` |
| 分享用的标题和描述、正式网址 | `app/layout.tsx`、`lib/site.ts` |
| 颜色、字号 | `app/globals.css` 顶部的变量 |

## Logo

字标是一笔写成的 un：黑色的 u 是你写的，橙色接过去写成 n。图标只取橙色那一笔，用白色放在黑底上。网页里用 `components/Logo.tsx`，SVG 文件在 `public/brand/`（字标、深色底字标、单色字标、图形标、应用图标）。

## 报名表单

表单发到 `app/api/waitlist/route.ts`，邮箱存进 Neon 的 `waitlist` 表（`email`、`created_at`），表会在第一个人报名时自动建好，同一个邮箱只存一次。

在 Vercel 项目的 Storage 里连上 Neon，`DATABASE_URL` 会自动写入，重新部署后生效。没有这个变量时，页面会如实提示报名还没开放。

看名单：在 Neon 的 SQL Editor 里运行

```sql
select email, created_at from waitlist order by created_at desc;
```

## iPad 应用的接口

| 接口 | 做什么 | 用到 |
| --- | --- | --- |
| `app/api/ask` | 先判断问题有多难，再看着白板回答，一行一个 JSON 边想边发 | `gpt-6.1-terra`，难题换 `gpt-6.2-sol`；难度由 Decisions API 判断 |
| `app/api/turn` | Live 模式里先判断说完没，说完了再判断要不要回 | Decisions API（`gpt-6-luna`） |
| `app/api/voice` | 发一次性通行证，应用拿着它直接连语音服务 | Inworld；旧内测版用 ElevenLabs |
| `app/api/account` | 验过 Apple 签名的购买凭据，换一天有效的通行证和余额 | Neon |
| `app/api/apple` | 收 App Store 的服务器通知（V2）：续订、退款 | Neon |

需要的环境变量：`OPENAI_API_KEY`、`INWORLD_API_KEY`、`DATABASE_URL`，还有旧内测版在用时的 `ELEVENLABS_API_KEY`，内测再加 `UNRULED_ACCESS`（自己定的访问码，逗号分隔）。缺了就返回 503，不会产生费用。

**账本**在 `lib/shop/`。没有账号：应用交上 Apple 签过名的购买凭据，`apple.ts` 一路验到 Apple Root CA - G3，`wallet.ts` 记到钱包里（`wallets` 和 `receipts` 两张表，第一次用时自动建）。同一笔只入一次账，退了款会扣回来。AI 的额度叫 credits：一次回答开始时扣，没答成就放回去；扣几个在 `lib/ai/effort.ts` 里定（难题用 Sol，成本是平常的三倍多，扣得多，不够时改用平常的模型），界面上不说具体几个，以后好改；云端语音由应用按钟表报秒数。套餐和加购的数量在 `goods.ts`，要和应用里的 `Plan.swift` 一致。带访问码的不计数。

`/privacy` 写的是数据去了哪里。换供应商或多存了什么，要跟着改。

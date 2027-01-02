import type { Metadata } from 'next';
import Link from 'next/link';
import { Logo } from '@/components/Logo';
import { CONTACT } from '@/lib/site';

// 应用的套餐页和 App Store 都链到这里。写的每一句都要和代码对得上：换了供应商、多存了什么，这里跟着改

export const metadata: Metadata = {
  title: 'Privacy · Unruled',
  description: 'What stays on your iPad, what leaves it when you ask, and who sees it.',
  alternates: { canonical: '/privacy' },
};

const PARTS: [string, React.ReactNode][] = [
  ['On your iPad', <>
    <p>Your boards, folders and everything you say while you draw are kept on your iPad. We don’t have a copy. Searching your handwriting happens on the iPad too.</p>
    <p>Sound is never saved. It’s turned into text as you speak, and only the text is kept, with your board. You can clear all of it in Settings.</p>
  </>],
  ['When you ask', <>
    <p>When you ask something, Unruled sends your question, a picture of the part of the board you’re looking at, and the last few things you both said to OpenAI, which writes the answer. In a live conversation, what you say is also sent so it can tell when it’s your turn and when it’s its own.</p>
    <p>It passes through our server on the way. We don’t keep it there, and we ask OpenAI not to store it for us. OpenAI may still hold it for a short time to check for abuse.</p>
  </>],
  ['When you wrap up', <>
    <p>To write a recap, Unruled sends everything that was said on that board, and a picture of it, to OpenAI in the same way. The recap itself is kept only on your iPad.</p>
    <p>You can turn this off in Settings. Then, and whenever you have no credits, your iPad writes the recap itself and nothing leaves it.</p>
  </>],
  ['Cloud voice', <>
    <p>With cloud voice, sound from the microphone goes straight from your iPad to Inworld to be turned into text, and the words of an answer go there to be read out loud. A question you ask out loud always goes this way.</p>
    <p>Without it, the rest is done by your iPad and the sound doesn’t leave it.</p>
  </>],
  ['Buying', <>
    <p>Apple takes the payment. We don’t learn your name, your email or your card. There’s no account to make.</p>
    <p>We keep Apple’s number for the purchase, the plan you’re on, and how many credits and hours you’ve used, so that we know what’s left.</p>
  </>],
  ['The waiting list', <p>If you join the list on this site, we keep your email address and the day you joined, and use them only to write to you about Unruled.</p>],
  ['Who helps us', <p>
    <a href="https://openai.com/policies/privacy-policy">OpenAI</a> writes the answers and recaps, <a href="https://inworld.ai/privacy">Inworld</a> listens and speaks, <a href="https://vercel.com/legal/privacy-policy">Vercel</a> runs our server, and <a href="https://neon.com/privacy-policy">Neon</a> holds the waiting list and what’s left on each plan. We don’t sell anything about you, and there are no ads or trackers.
  </p>],
];

export default function Privacy() {
  return (
    <main className="policy">
      <Link className="mark" href="/"><Logo /></Link>
      <h1>Privacy</h1>
      {PARTS.map(([name, text]) => (
        <section key={name}>
          <h2>{name}</h2>
          <div>{text}</div>
        </section>
      ))}
      {CONTACT && <section><h2>Ask us</h2><div><p>To have something deleted, or to ask about any of this, write to <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p></div></section>}
      <p className="when">January 1, 2027</p>
    </main>
  );
}

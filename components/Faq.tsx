'use client';

import { useState } from 'react';
import { cx } from '@/lib/cx';

const QA: [string, string][] = [
  ['Will it interrupt me?', 'No. It speaks and draws only after you tap Ask. Pauses, sighs and questions you ask yourself don’t count.'],
  ['Do I have to record?', 'No. Recording is off until you turn it on. Without it you can still draw, type a question and get a recap based on the board alone.'],
  ['What do I need to run it?', 'We’re starting with iPad and Apple Pencil. A finger works too, though your handwriting may complain.'],
  ['Can I change what it writes?', 'All of it. Its ink on the board can be moved, edited or erased, and the recap is yours to rewrite. Your changes stay when you switch between summary, mind map and document.'],
  ['What if it gets something wrong?', 'Discard the answer and your board is exactly as it was. In a recap, every point links to the moment it came from, so you can check it against what you really said.'],
  ['When can I try it?', 'It’s still being built. Join the list below and we’ll write when there’s a version to put in your hands.'],
];

/** 手风琴：一次只开一条，开一条的同时收起另一条 */
export function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <section className="faq" id="faq">
      <h2>Fair questions</h2>
      <div>
        {QA.map(([q, a], i) => (
          <div key={q} className={cx('qa', i === open && 'open')}>
            <h3>
              <button type="button" id={`q${i}`} aria-expanded={i === open} aria-controls={`a${i}`} onClick={() => setOpen(i === open ? -1 : i)}>
                {q}<i aria-hidden="true" />
              </button>
            </h3>
            <div className="fold" id={`a${i}`} role="region" aria-labelledby={`q${i}`}>
              <div><p>{a}</p></div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

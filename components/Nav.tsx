'use client';

import { useEffect, useState } from 'react';
import { cx } from '@/lib/cx';
import { Logo } from './Logo';

export function Nav() {
  const [away, setAway] = useState(false);
  useEffect(() => {
    // 会话演示占满屏幕时让开，往回滚或离开后再出现
    const on = () => {
      const story = document.querySelector('.story');
      if (!story) return;
      const r = story.getBoundingClientRect();
      setAway(-r.top > innerHeight * 0.5 && r.bottom > innerHeight * 0.6);
    };
    on();
    addEventListener('scroll', on, { passive: true });
    return () => removeEventListener('scroll', on);
  }, []);
  return (
    <header className={cx('nav', away && 'away')}>
      <a className="mark" href="#top"><Logo /></a>
      <a href="#recap">Recaps</a>
      <a href="#ask">Asking</a>
      <a href="#rewind">Rewind</a>
      <a href="#faq">Questions</a>
      <a className="btn" href="#join">Join the beta</a>
    </header>
  );
}

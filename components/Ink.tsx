'use client';

import { useEffect, useRef, useState } from 'react';
import { flatten, type Stroke } from '@/lib/ink';

type Box = [number, number, number, number];

/** 静态的画。快滚到时才算，不进服务端 HTML；eager 用于首屏就要有的小图 */
export function Ink({ art, box, label, className, eager }: { art: Stroke[] | (() => Stroke[]); box: Box; label?: string; className?: string; eager?: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  const [on, setOn] = useState(!!eager);
  useEffect(() => {
    if (on) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setOn(true), { rootMargin: '900px' });
    io.observe(ref.current!);
    return () => io.disconnect();
  }, [on]);
  return (
    <svg ref={ref} viewBox={box.join(' ')} className={className} style={{ aspectRatio: `${box[2]} / ${box[3]}` }} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {on && flatten(typeof art === 'function' ? art() : art).map(([tone, d], i) => <path key={i} className={`t-${tone}`} d={d} suppressHydrationWarning />)}
    </svg>
  );
}

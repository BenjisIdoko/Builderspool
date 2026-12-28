'use client';

import { useEffect, useRef, useState } from 'react';

// A sideways-scrolling list whose ends fade out, only on the side that has more to show.
// A mask, not an overlay: it works on any background, never blocks a click and takes no space.
export function FadeScroller({ className = '', children }: { className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLUListElement>(null);
  // Before measuring, assume the usual case: at the start, with more to the right.
  const [more, setMore] = useState({ left: false, right: true });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const left = el.scrollLeft > 1;
      const right = el.scrollLeft < el.scrollWidth - el.clientWidth - 1;
      setMore((m) => (m.left === left && m.right === right ? m : { left, right }));
    };
    measure();
    el.addEventListener('scroll', measure, { passive: true });
    const resize = new ResizeObserver(measure);
    resize.observe(el);
    return () => {
      el.removeEventListener('scroll', measure);
      resize.disconnect();
    };
  }, []);

  return (
    <ul
      ref={ref}
      data-fade-left={more.left || undefined}
      data-fade-right={more.right || undefined}
      className={`[--fade-l:0px] [--fade-r:0px] [mask-image:linear-gradient(to_right,transparent,black_var(--fade-l),black_calc(100%-var(--fade-r)),transparent)] data-[fade-left]:[--fade-l:3rem] data-[fade-right]:[--fade-r:3rem] lg:data-[fade-left]:[--fade-l:6rem] lg:data-[fade-right]:[--fade-r:6rem] ${className}`}
    >
      {children}
    </ul>
  );
}

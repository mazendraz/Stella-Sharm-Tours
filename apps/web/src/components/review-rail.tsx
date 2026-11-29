'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * Horizontal review scroller for the home "Why Stella" section. Phones swipe;
 * from 768px previous / next buttons scroll one card at a time and disable at
 * either end. Works in RTL (scrollLeft runs negative there).
 */
export function ReviewRail({
  label,
  prevLabel,
  nextLabel,
  children,
}: {
  label: string;
  prevLabel: string;
  nextLabel: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const pos = Math.abs(el.scrollLeft);
    setAtStart(pos <= 2);
    setAtEnd(pos >= max - 2);
  }, []);

  useEffect(() => {
    update();
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [update]);

  const step = (forward: boolean) => {
    const el = ref.current;
    if (!el) return;
    const card = el.querySelector('li');
    const width = card
      ? card.getBoundingClientRect().width + 16
      : el.clientWidth;
    const rtl = getComputedStyle(el).direction === 'rtl';
    const reduce = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    el.scrollBy({
      left: (forward ? 1 : -1) * (rtl ? -1 : 1) * width,
      behavior: reduce ? 'auto' : 'smooth',
    });
  };

  return (
    <div className="why-rail">
      <div className="why-rail-nav">
        <button
          type="button"
          className="icon-button"
          aria-label={prevLabel}
          disabled={atStart}
          onClick={() => step(false)}
        >
          <ChevronLeft className="flip-rtl" size={22} aria-hidden />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label={nextLabel}
          disabled={atEnd}
          onClick={() => step(true)}
        >
          <ChevronRight className="flip-rtl" size={22} aria-hidden />
        </button>
      </div>
      <div
        ref={ref}
        className="why-quotes"
        // A horizontally scrolling region must be reachable by keyboard
        // (WCAG 2.1.1).
        role="region"
        aria-label={label}
        tabIndex={0}
        onScroll={update}
      >
        {children}
      </div>
    </div>
  );
}

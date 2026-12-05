'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';
import { ReviewRail } from '@/components/review-rail';

export type GalleryItem = {
  /** Small file for the thumbnail. */
  thumb: string;
  /** Large file for the viewer. */
  full: string;
  width: number;
  height: number;
  alt: string;
};

type Labels = {
  open: string;
  close: string;
  prev: string;
  next: string;
  /** Already formatted, with {n} and {total} left in. */
  position: string;
  rail?: string;
};

/**
 * Photos in the "Why Stella" section (owner request, 2026-11-29): the fleet
 * rail and the licence pages. A tap opens the photo full screen in a native
 * <dialog> (Esc closes, focus is trapped and returned), with previous / next
 * buttons, arrow keys and horizontal swipe. Works in RTL and respects
 * reduced motion.
 */
export function TrustGallery({
  items,
  labels,
  variant,
}: {
  items: GalleryItem[];
  labels: Labels;
  variant: 'fleet' | 'licence';
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState<number | null>(null);

  const open = (i: number) => {
    setIndex(i);
    dialog.current?.showModal();
  };
  const move = useCallback(
    (delta: number) =>
      setIndex((i) =>
        i === null ? i : (i + delta + items.length) % items.length,
      ),
    [items.length],
  );

  // Horizontal swipe on the viewer moves between photos (owner, 2026-12-05).
  const swipe = useRef<{ id: number; x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const onPointerDown = (e: ReactPointerEvent<HTMLDialogElement>) => {
    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) {
      // A second finger means pinch-zoom, not a swipe.
      swipe.current = null;
      return;
    }
    swiped.current = false;
    swipe.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLDialogElement>) => {
    const start = swipe.current;
    swipe.current = null;
    if (!start || start.id !== e.pointerId || items.length < 2) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    swiped.current = true;
    const rtl = getComputedStyle(e.currentTarget).direction === 'rtl';
    // Finger moves left → next photo (mirrored in RTL).
    move(dx < 0 !== rtl ? 1 : -1);
  };

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const rtl = getComputedStyle(el).direction === 'rtl';
      const forward = (e.key === 'ArrowRight') !== rtl;
      move(forward ? 1 : -1);
    };
    const onClose = () => setIndex(null);
    el.addEventListener('keydown', onKey);
    el.addEventListener('close', onClose);
    return () => {
      el.removeEventListener('keydown', onKey);
      el.removeEventListener('close', onClose);
    };
  }, [move]);

  const thumbs = items.map((item, i) => (
    <li key={item.thumb}>
      <button
        type="button"
        className={variant === 'fleet' ? 'fleet-thumb' : 'licence-page'}
        onClick={() => open(i)}
        aria-haspopup="dialog"
      >
        <img
          src={item.thumb}
          alt={item.alt}
          width={item.width}
          height={item.height}
          loading="lazy"
          decoding="async"
        />
        <span className="gallery-zoom" aria-hidden="true">
          <Maximize2 size={16} />
        </span>
        <span className="sr-only">{labels.open}</span>
      </button>
    </li>
  ));

  const current = index === null ? null : items[index];

  return (
    <>
      {variant === 'fleet' ? (
        <ReviewRail
          label={labels.rail ?? ''}
          prevLabel={labels.prev}
          nextLabel={labels.next}
        >
          <ul className="fleet-list">{thumbs}</ul>
        </ReviewRail>
      ) : (
        <ul className="licence-pages">{thumbs}</ul>
      )}
      <dialog
        ref={dialog}
        className="gallery-dialog"
        aria-label={current?.alt}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (swipe.current = null)}
        onClick={(e) => {
          // A swipe that ends on the backdrop must not close the viewer.
          if (swiped.current) {
            swiped.current = false;
            return;
          }
          // A tap on the dark backdrop closes the viewer.
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        {current && (
          <>
            <img
              key={current.full}
              src={current.full}
              alt={current.alt}
              width={current.width}
              height={current.height}
              draggable={false}
            />
            <div className="gallery-bar">
              {items.length > 1 && (
                <button
                  type="button"
                  className="icon-button"
                  aria-label={labels.prev}
                  onClick={() => move(-1)}
                >
                  <ChevronLeft className="flip-rtl" size={22} aria-hidden />
                </button>
              )}
              <p aria-live="polite">
                {labels.position
                  .replace('{n}', String((index ?? 0) + 1))
                  .replace('{total}', String(items.length))}
              </p>
              {items.length > 1 && (
                <button
                  type="button"
                  className="icon-button"
                  aria-label={labels.next}
                  onClick={() => move(1)}
                >
                  <ChevronRight className="flip-rtl" size={22} aria-hidden />
                </button>
              )}
            </div>
            <button
              type="button"
              className="icon-button gallery-close"
              aria-label={labels.close}
              onClick={() => dialog.current?.close()}
              autoFocus
            >
              <X size={22} aria-hidden />
            </button>
          </>
        )}
      </dialog>
    </>
  );
}

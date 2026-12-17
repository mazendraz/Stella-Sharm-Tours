'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowUpRight,
  CalendarDays,
  MessagesSquare,
  History,
  MapPin,
  ShieldCheck,
  X,
} from 'lucide-react';
import styles from './why-mobile.module.css';

const order = [3, 0, 2, 1, 4];
type Panel = {
  subtitle?: string;
  title: string;
  content: ReactNode;
} & (
  { photo: string; art?: never } | { art: 'history' | 'contact'; photo?: never }
);
export function WhyMobile({
  panels,
  more,
  close,
  title,
}: {
  panels: Panel[];
  more: string;
  close: string;
  title: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const start = useRef<number | null>(null);
  const [active, setActive] = useState(0);
  const [section, setSection] = useState<number | null>(null);
  const icons = [ShieldCheck, CalendarDays, MapPin];
  useEffect(() => {
    const desktop = matchMedia('(min-width:768px)');
    const el = dialog.current!;
    const resize = () => {
      if (desktop.matches && el.open) {
        el.querySelector<HTMLDialogElement>('dialog[open]')?.close();
        el.close();
      }
    };
    desktop.addEventListener('change', resize);
    return () => desktop.removeEventListener('change', resize);
  }, []);
  useEffect(() => {
    if (section === null) return;
    const el = dialog.current!;
    const details = el.querySelector('details[open]');
    if (details)
      el.scrollTop =
        details.getBoundingClientRect().top -
        el.getBoundingClientRect().top -
        (el.querySelector('header')?.offsetHeight ?? 0);
  }, [section]);
  function show(index: number) {
    setSection(index);
    const el = dialog.current!;
    el.showModal();
    el.scrollTop = 0;
  }
  return (
    <div className={styles.mobile}>
      <div className={styles.facts}>
        {icons.map((Icon, i) => (
          <button
            key={i}
            type="button"
            aria-haspopup="dialog"
            onClick={() => show(i)}
          >
            <Icon aria-hidden size={25} />
            {panels[i]!.title}
          </button>
        ))}
      </div>
      <div
        className={styles.rail}
        ref={rail}
        role="group"
        aria-label={title}
        onScroll={(e) => {
          const node = e.currentTarget;
          const stride =
            (node.firstElementChild?.getBoundingClientRect().width ?? 0) + 12;
          setActive(
            Math.min(
              panels.length - 1,
              Math.round(Math.abs(node.scrollLeft) / stride),
            ),
          );
        }}
      >
        {order.map((i) => (
          <button
            key={i}
            type="button"
            className={styles.card}
            aria-haspopup="dialog"
            onClick={() => show(i)}
            data-art={panels[i]!.art}
            style={
              panels[i]!.photo
                ? {
                    backgroundImage:
                      'linear-gradient(0deg,rgba(8,19,38,.93),transparent 80%),url(' +
                      panels[i]!.photo +
                      ')',
                  }
                : undefined
            }
          >
            {panels[i]!.art && (
              <span aria-hidden="true" className={styles.symbol}>
                {panels[i]!.art === 'history' ? (
                  <History size={58} strokeWidth={1.4} />
                ) : (
                  <MessagesSquare size={58} strokeWidth={1.4} />
                )}
              </span>
            )}
            <span>
              {panels[i]!.title}
              {panels[i]!.subtitle && <small>{panels[i]!.subtitle}</small>}
            </span>
            <ArrowUpRight aria-hidden size={36} />
          </button>
        ))}
      </div>
      <div className={styles.dots}>
        {order.map((i, n) => (
          <button
            key={i}
            type="button"
            aria-label={panels[i]!.title}
            aria-current={active === n ? 'true' : undefined}
            onClick={() =>
              rail.current?.children[n]?.scrollIntoView({
                inline: 'start',
                block: 'nearest',
              })
            }
          />
        ))}
      </div>
      <button
        type="button"
        className={styles.more}
        aria-haspopup="dialog"
        onClick={() => show(-1)}
      >
        {more}
        <ArrowUpRight aria-hidden size={19} />
      </button>
      <dialog
        ref={dialog}
        aria-label={more}
        className={styles.sheet}
        onClose={() => setSection(null)}
        onClick={(e) => {
          if (
            e.target === e.currentTarget &&
            e.clientY < e.currentTarget.getBoundingClientRect().top
          )
            e.currentTarget.close();
        }}
      >
        <header
          onTouchStart={(e) => {
            start.current = e.touches[0]?.clientY ?? null;
          }}
          onTouchEnd={(e) => {
            if (
              start.current !== null &&
              (e.changedTouches[0]?.clientY ?? 0) - start.current > 75
            )
              dialog.current?.close();
            start.current = null;
          }}
        >
          <strong>{more}</strong>
          <button
            type="button"
            aria-label={close}
            onClick={() => dialog.current?.close()}
          >
            <X aria-hidden />
          </button>
        </header>
        {section !== null &&
          panels.map((p, i) => (
            <details key={i} open={section === i}>
              <summary>{p.title}</summary>
              {p.content}
            </details>
          ))}
      </dialog>
    </div>
  );
}

export function ReviewText({
  text,
  more,
  less,
}: {
  text: string;
  more: string;
  less: string;
}) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [long, setLong] = useState(false);
  useEffect(() => {
    const p = ref.current!;
    const observer = new ResizeObserver(() => {
      if (!expanded) setLong(p.scrollHeight > p.clientHeight + 1);
    });
    observer.observe(p);
    return () => observer.disconnect();
  }, [expanded]);
  return (
    <>
      <p ref={ref} className={expanded ? undefined : styles.preview}>
        {text}
      </p>
      {long && (
        <button
          type="button"
          className={styles.read}
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? less : more}
        </button>
      )}
    </>
  );
}

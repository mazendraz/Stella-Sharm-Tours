'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePathname, useSearchParams } from 'next/navigation';
import { CircleHelp, X } from 'lucide-react';
import { can } from '@stella/shared/admin';
import { Modal } from './ui/dialog';
import { useAdmin } from '../lib/admin-context';
import { useGuard } from '../lib/guard';
import { guideCatalog as guides } from '../lib/guide-catalog';
import {
  guideNavigationEvent,
  guideSearch,
  guideWriteEvent,
  guideWriteMatches,
  placeGuide,
  type GuideDefinition,
  type GuideStep,
  type GuideWriteEvent,
} from '../lib/guidance';
import './guidance.css';

type Progress = { guide: GuideDefinition; index: number };
type Target = {
  element: HTMLElement;
  rect: DOMRect;
  dialog: HTMLElement | null;
};

const currentRoute = () => location.pathname + location.search + location.hash;

// The admin is one catch-all Next.js page, so moving to another path remounts
// this component. Progress lives in the tab's sessionStorage so a guide keeps
// going across pages (and a reload) instead of silently disappearing.
const storageKey = 'stella-admin-guide';
type SavedGuide = {
  id: string;
  index: number;
  visited: [number, string][];
  pending?: { index: number; href: string };
};
function readSaved(): SavedGuide | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null');
    return value &&
      typeof value.id === 'string' &&
      Number.isInteger(value.index) &&
      Array.isArray(value.visited)
      ? (value as SavedGuide)
      : null;
  } catch {
    return null;
  }
}
function writeSaved(value: SavedGuide | null) {
  try {
    if (value) sessionStorage.setItem(storageKey, JSON.stringify(value));
    else sessionStorage.removeItem(storageKey);
  } catch {
    // Private mode / storage full: the guide still works within one page.
  }
}

function visibleTarget(selector: string, modal: HTMLElement | null) {
  return Array.from(
    (modal ?? document).querySelectorAll<HTMLElement>(selector),
  ).find((element) => {
    const rect = element.getBoundingClientRect();
    return (
      rect.height > 0 &&
      rect.width > 0 &&
      !element.closest('[aria-hidden="true"], [inert]')
    );
  });
}

export function Guidance() {
  const { t, uiLocale, me } = useAdmin();
  const { navigate } = useGuard();
  const pathname = usePathname() || '/';
  const query = useSearchParams().toString();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [restored] = useState(() => {
    const saved = readSaved();
    const guide =
      saved &&
      guides.find(
        (entry) =>
          entry.id === saved.id &&
          saved.index >= 0 &&
          saved.index <= entry.steps.length &&
          (!entry.permission || can(me!.role, entry.permission)),
      );
    return saved && guide ? { saved, guide } : null;
  });
  const [active, setActive] = useState<Progress | null>(
    restored ? { guide: restored.guide, index: restored.saved.index } : null,
  );
  const [target, setTarget] = useState<Target | null>(null);
  // Topmost open dialog, also while the target is missing, so the prompt (and
  // its Retry/Exit buttons) is never stranded behind a modal.
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [waitingTooLong, setWaitingTooLong] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [placement, setPlacement] = useState<ReturnType<
    typeof placeGuide
  > | null>(null);
  const [launching, setLaunching] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const prompt = useRef<HTMLElement>(null);
  const visited = useRef(new Map<number, string>(restored?.saved.visited));
  const navigation = useRef<{
    step: GuideStep;
    href: string;
    approved: boolean;
  } | null>(
    restored?.saved.pending &&
      restored.saved.pending.index === restored.saved.index &&
      restored.guide.steps[restored.saved.index]
      ? {
          step: restored.guide.steps[restored.saved.index]!,
          href: restored.saved.pending.href,
          approved: true,
        }
      : null,
  );
  const snapshot = (index: number): SavedGuide | null =>
    active
      ? { id: active.guide.id, index, visited: [...visited.current] }
      : null;
  useEffect(() => {
    writeSaved(
      active
        ? {
            id: active.guide.id,
            index: active.index,
            visited: [...visited.current],
          }
        : null,
    );
  }, [active]);
  const step = active?.guide.steps[active.index];
  const completed = !!active && !step;
  const searchTerm = guideSearch(search);
  const available = guides.filter(
    (guide) => !guide.permission || can(me!.role, guide.permission),
  );
  const groupName = (guide: GuideDefinition) => t(guide.category);
  const matches = available.filter((guide) => {
    const words = guideSearch(
      [
        t(guide.label),
        groupName(guide),
        ...(guide.keywords ?? []).map((key) => t(key)),
      ].join(' '),
    );
    return (
      searchTerm.includes(guideSearch(t(guide.label))) ||
      searchTerm.split(/\s+/).every((word) => words.includes(word))
    );
  });
  const context = searchTerm
    ? []
    : matches
        .filter((guide) => guide.route.split(/[?#]/)[0] === pathname)
        .slice(0, 5);
  const other = matches.filter((guide) => !context.includes(guide));
  const categories = [...new Set(other.map((guide) => guide.category))];

  // Bumped whenever the step changes; late callbacks from an earlier step
  // (a queued animation frame) must not restore a stale target.
  const generation = useRef(0);
  const stop = useCallback(() => {
    generation.current++;
    writeSaved(null);
    navigation.current = null;
    setHost(null);
    setActive(null);
    setTarget(null);
    setPlacement(null);
    requestAnimationFrame(() => {
      if (!trigger.current?.closest('[aria-hidden="true"]'))
        trigger.current?.focus();
    });
  }, []);

  const moveTo = (index: number) => {
    if (!active) return;
    generation.current++;
    setTarget(null);
    setPlacement(null);
    setWaitingTooLong(false);
    setSaveFailed(false);
    setActive({ guide: active.guide, index });
  };

  const advance = useCallback(() => {
    if (!active) return;
    generation.current++;
    navigation.current = null;
    visited.current.set(active.index, currentRoute());
    setTarget(null);
    setPlacement(null);
    setWaitingTooLong(false);
    setSaveFailed(false);
    setActive((current) =>
      current === active ? { ...active, index: active.index + 1 } : current,
    );
  }, [active]);

  const start = async (guide: GuideDefinition) => {
    if (launching) return;
    setOpen(false);
    setLaunching(true);
    try {
      const previous = readSaved();
      // Save first: navigating to another path remounts this component.
      writeSaved({ id: guide.id, index: 0, visited: [] });
      navigation.current = null;
      if (currentRoute() !== guide.route && !(await navigate(guide.route))) {
        writeSaved(previous);
        setOpen(true);
        return;
      }
      visited.current.clear();
      setTarget(null);
      setPlacement(null);
      setWaitingTooLong(false);
      setSaveFailed(false);
      setRetry((count) => count + 1);
      generation.current++;
      setActive({ guide, index: 0 });
    } finally {
      setLaunching(false);
    }
  };

  useEffect(() => {
    if (!step) return;
    const selector = '[data-guide="' + CSS.escape(step.target) + '"]';
    let frame = 0;
    const mine = generation.current;
    let last: HTMLElement | undefined;
    let timeout = 0;
    const wait = () => {
      if (timeout) return;
      timeout = window.setTimeout(() => {
        timeout = 0;
        if (!last) setWaitingTooLong(true);
      }, 5500);
    };
    const clearTarget = () => {
      last?.classList.remove('guide-target');
      last = undefined;
      setTarget(null);
      wait();
    };
    const look = () => {
      frame = 0;
      if (generation.current !== mine) return;
      const pending = navigation.current;
      if (
        pending?.step === step &&
        pending.approved &&
        new URL(pending.href, location.href).href === location.href
      ) {
        advance();
        return;
      }
      if (step.route && !step.route.test(currentRoute())) {
        clearTarget();
        return;
      }
      const dialogs = document.querySelectorAll<HTMLElement>(
        '[role="dialog"]:not([aria-hidden="true"]), [role="alertdialog"]:not([aria-hidden="true"])',
      );
      const dialog =
        [...dialogs]
          .reverse()
          .find((entry) => !entry.closest('[aria-hidden="true"]')) ?? null;
      setHost(dialog);
      if (
        step.advanceOnTarget &&
        visibleTarget(
          '[data-guide="' + CSS.escape(step.advanceOnTarget) + '"]',
          dialog,
        )
      ) {
        advance();
        return;
      }
      const element = visibleTarget(selector, dialog);
      if (!element) {
        clearTarget();
        return;
      }
      const rect = element.getBoundingClientRect();
      window.clearTimeout(timeout);
      timeout = 0;
      if (element !== last) {
        last?.classList.remove('guide-target');
        last = element;
        element.classList.add('guide-target');
        if (rect.top < 48 || rect.bottom > window.innerHeight - 64)
          element.scrollIntoView({ block: 'center', inline: 'nearest' });
      }
      if (step.when === 'ready' && !step.write) {
        advance();
        return;
      }
      setWaitingTooLong(false);
      setTarget((previous) =>
        previous?.element === element &&
        previous.dialog === dialog &&
        previous.rect.left === rect.left &&
        previous.rect.top === rect.top &&
        previous.rect.height === rect.height &&
        previous.rect.width === rect.width
          ? previous
          : { element, rect, dialog },
      );
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(look);
    };
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'open', 'hidden', 'aria-hidden'],
    });
    window.addEventListener('scroll', schedule, true);
    window.addEventListener('resize', schedule);
    window.addEventListener(guideNavigationEvent, schedule);
    window.addEventListener('hashchange', schedule);
    schedule();
    return () => {
      window.clearTimeout(timeout);
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('scroll', schedule, true);
      window.removeEventListener('resize', schedule);
      window.removeEventListener(guideNavigationEvent, schedule);
      window.removeEventListener('hashchange', schedule);
      last?.classList.remove('guide-target');
    };
  }, [step, pathname, query, retry, advance]);

  useEffect(() => {
    if (!step) return;
    const eventType = step.when === 'change' ? 'change' : 'click';
    const onAction = (event: Event) => {
      if (
        step.write ||
        step.advanceOnTarget ||
        (step.when !== 'click' && step.when !== 'change')
      )
        return;
      const element =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>(
              '[data-guide="' + CSS.escape(step.target) + '"]',
            )
          : null;
      if (
        !element ||
        element.matches(':disabled') ||
        (step.route && !step.route.test(currentRoute()))
      )
        return;
      if (event instanceof MouseEvent) {
        if (
          event.button !== 0 ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        )
          return;
        const link = (event.target as Element).closest<HTMLAnchorElement>(
          'a[href]',
        );
        if (
          link &&
          link.target !== '_blank' &&
          link.origin === location.origin
        ) {
          navigation.current = {
            step,
            href: link.getAttribute('href')!,
            approved: false,
          };
          return;
        }
      }
      advance();
    };
    const onNavigation = (event: Event) => {
      const pending = navigation.current;
      if (
        pending?.step === step &&
        pending.href === (event as CustomEvent<string>).detail
      ) {
        pending.approved = true;
        const saved = readSaved();
        if (saved)
          writeSaved({
            ...saved,
            pending: { index: saved.index, href: pending.href },
          });
      }
    };
    const onWrite = (event: Event) => {
      if (!step.write || (step.route && !step.route.test(currentRoute())))
        return;
      const detail = (event as CustomEvent<GuideWriteEvent>).detail;
      const rules = Array.isArray(step.write) ? step.write : [step.write];
      if (rules.some((rule) => guideWriteMatches(rule, detail))) advance();
      else if (rules.some((rule) => guideWriteMatches(rule, detail, true)))
        setSaveFailed(true);
    };
    document.addEventListener(eventType, onAction, true);
    if (step.when === 'change')
      document.addEventListener('input', onAction, true);
    window.addEventListener(guideWriteEvent, onWrite);
    window.addEventListener(guideNavigationEvent, onNavigation);
    return () => {
      document.removeEventListener(eventType, onAction, true);
      if (step.when === 'change')
        document.removeEventListener('input', onAction, true);
      window.removeEventListener(guideWriteEvent, onWrite);
      window.removeEventListener(guideNavigationEvent, onNavigation);
    };
  }, [step, advance]);

  useEffect(() => {
    if (!active) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || open) return;
      event.stopPropagation();
      stop();
    };
    window.addEventListener('keydown', escape, true);
    return () => window.removeEventListener('keydown', escape, true);
  }, [active, open, stop]);

  useEffect(() => {
    if (!target || target.dialog || !prompt.current) return;
    const element = prompt.current;
    const position = () => {
      const bounds = element.getBoundingClientRect();
      const next = placeGuide(
        target.rect,
        { width: innerWidth, height: innerHeight },
        { width: bounds.width, height: bounds.height },
      );
      setPlacement((value) =>
        value?.left === next.left &&
        value.top === next.top &&
        value.side === next.side
          ? value
          : next,
      );
    };
    const observer = new ResizeObserver(position);
    observer.observe(element);
    position();
    return () => observer.disconnect();
  }, [target]);

  // A dialog that closes (e.g. after a successful save) takes the portaled
  // prompt with it; move the prompt back to the page when that happens.
  useEffect(() => {
    if (!host) return;
    const check = () => {
      if (!host.isConnected) setHost(null);
    };
    const observer = new MutationObserver(check);
    check();
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [host]);

  useEffect(() => {
    if (completed || waitingTooLong) prompt.current?.focus();
  }, [completed, waitingTooLong, host]);

  const number = new Intl.NumberFormat(uiLocale);
  const label = active ? t(active.guide.label) : '';
  // Only a target of the current step that is still on the page counts.
  const liveTarget = step && target?.element.isConnected ? target : null;
  const modalHost =
    (liveTarget?.dialog?.isConnected ? liveTarget.dialog : null) ??
    (host?.isConnected ? host : null);
  const content = active && (
    <section
      ref={prompt}
      role="region"
      aria-label={label}
      tabIndex={-1}
      className={
        'guide-prompt' +
        (modalHost ? ' guide-in-dialog' : '') +
        (!liveTarget ? ' guide-prompt-fallback' : '')
      }
      data-side={liveTarget && !modalHost ? placement?.side : undefined}
      style={
        placement && liveTarget && !modalHost
          ? { left: placement.left, top: placement.top }
          : undefined
      }
    >
      <header className="guide-prompt-head">
        <div role="status" aria-live="polite">
          <p className="muted small">
            {completed
              ? t('guideDone')
              : t('guideProgress', {
                  index: number.format(active.index + 1),
                  total: number.format(active.guide.steps.length),
                })}
          </p>
          <h2>{label}</h2>
        </div>
        <button
          type="button"
          className="icon-btn"
          aria-label={t('guideExit')}
          onClick={stop}
        >
          <X size={18} aria-hidden />
        </button>
      </header>
      <p
        id="guide-instruction"
        className="guide-instruction"
        aria-live="polite"
      >
        {completed
          ? t(
              active.guide.steps.at(-1)?.write
                ? 'guideCompleteSaved'
                : 'guideComplete',
            )
          : saveFailed
            ? t('guideSaveFailed')
            : waitingTooLong && !liveTarget
              ? t('guideMissing')
              : !liveTarget
                ? t('guideWaiting')
                : t(
                    step?.label ??
                      (step?.write
                        ? 'guideDoSave'
                        : step?.when === 'change'
                          ? 'guideDoChange'
                          : step?.when === 'click'
                            ? 'guideDoClick'
                            : 'guideDoReview'),
                  )}
      </p>
      <div className="guide-prompt-actions">
        {!completed && active.index > 0 && (
          <button
            type="button"
            className="btn"
            onClick={async () => {
              const previous = active.index - 1;
              const route = visited.current.get(previous);
              if (route && route !== currentRoute()) {
                writeSaved(snapshot(previous));
                if (!(await navigate(route))) {
                  writeSaved(snapshot(active.index));
                  return;
                }
              }
              moveTo(previous);
            }}
          >
            {t('previous')}
          </button>
        )}
        {!completed && waitingTooLong && !liveTarget && (
          <>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setWaitingTooLong(false);
                setRetry((count) => count + 1);
              }}
            >
              {t('retry')}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => void start(active.guide)}
            >
              {t('guideRestart')}
            </button>
          </>
        )}
        {!completed &&
          liveTarget &&
          !step?.write &&
          (!step?.when || step.when === 'manual') && (
            <button type="button" className="btn btn-primary" onClick={advance}>
              {t('next')}
            </button>
          )}
        {completed && (
          <>
            <button
              type="button"
              className="btn"
              onClick={() => {
                stop();
                setSearch('');
                setOpen(true);
              }}
            >
              {t('guideAnother')}
            </button>
            {pathname !== '/' && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  stop();
                  void navigate('/');
                }}
              >
                {t('backToOverview')}
              </button>
            )}
            <button type="button" className="btn btn-primary" onClick={stop}>
              {t('guideFinish')}
            </button>
          </>
        )}
      </div>
    </section>
  );

  const list = (list: GuideDefinition[]) => (
    <ul className="guide-tasks">
      {list.map((guide) => (
        <li key={guide.id}>
          <button
            type="button"
            className="btn"
            disabled={launching}
            onClick={() => void start(guide)}
          >
            {t(guide.label)}
          </button>
        </li>
      ))}
    </ul>
  );
  return (
    <>
      <button
        type="button"
        ref={trigger}
        // Hidden (not unmounted) while a guide runs: the prompt has its own Exit.
        hidden={!!active}
        className="btn guide-launch"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        data-guide="help-launch"
      >
        <CircleHelp size={20} aria-hidden />
        {t('guideHelp')}
      </button>
      {open && (
        <Modal
          title={t('guideHelp')}
          description={t('guideIntro')}
          onClose={() => {
            setOpen(false);
            requestAnimationFrame(() => trigger.current?.focus());
          }}
          size="lg"
        >
          <div className="guide-library">
            <label>
              <span className="sr-only">{t('guideFind')}</span>
              <input
                type="search"
                autoFocus
                value={search}
                placeholder={t('guideFind')}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            {context.length > 0 && (
              <section>
                <h3>{t('guideHere')}</h3>
                {list(context)}
              </section>
            )}
            {matches.length === 0 && (
              <p className="muted">{t('guideNoMatch')}</p>
            )}
            {categories.map((category) => (
              <section key={category}>
                <h3>{t(category)}</h3>
                {list(other.filter((item) => item.category === category))}
              </section>
            ))}
          </div>
        </Modal>
      )}
      {active && typeof document !== 'undefined' && (
        <>
          {liveTarget &&
            !liveTarget.dialog &&
            createPortal(
              <div
                className="guide-spotlight"
                aria-hidden
                style={{
                  left: liveTarget.rect.left - 3,
                  top: liveTarget.rect.top - 3,
                  width: liveTarget.rect.width + 6,
                  height: liveTarget.rect.height + 6,
                }}
              />,
              document.body,
            )}
          {createPortal(content, modalHost ?? document.body)}
        </>
      )}
    </>
  );
}

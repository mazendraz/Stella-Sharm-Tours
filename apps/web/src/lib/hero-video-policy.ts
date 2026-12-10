/**
 * When may a home hero slide load its video? (audit 2026-12, bandwidth)
 *
 * The hero video is about 80 % of a mobile first visit's bytes. Videos are
 * skipped for visitors who asked for less (Save-Data, reduced motion) or are
 * on 2G, and each page view loads at most `heroVideoBudget` different clips;
 * after that the slides keep rotating as images. A clip already played may
 * play again: it comes from the browser cache.
 */
export const heroVideoBudget = 3;

export type ConnectionHints = {
  saveData?: boolean;
  effectiveType?: string;
};

export function heroVideoAllowed(options: {
  slideId: string;
  played: ReadonlySet<string>;
  reducedMotion: boolean;
  connection?: ConnectionHints | undefined;
  budget?: number | undefined;
}): boolean {
  const { slideId, played, reducedMotion, connection } = options;
  if (reducedMotion || connection?.saveData) return false;
  if (
    connection?.effectiveType === '2g' ||
    connection?.effectiveType === 'slow-2g'
  )
    return false;
  return (
    played.has(slideId) || played.size < (options.budget ?? heroVideoBudget)
  );
}

/** Network hints from the browser, when it exposes them (Chromium). */
export function connectionHints(): ConnectionHints | undefined {
  if (typeof navigator === 'undefined') return undefined;
  return (navigator as Navigator & { connection?: ConnectionHints }).connection;
}

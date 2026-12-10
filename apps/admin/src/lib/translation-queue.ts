export function translationQueueSummary(
  rows: readonly Record<string, unknown>[],
) {
  let missing = 0;
  let review = 0;
  for (const row of rows) {
    if (row.state === 'empty') missing++;
    else if (row.state !== 'repository') review++;
  }
  return {
    status: missing
      ? 'handoffTranslationMissing'
      : review
        ? 'handoffTranslationNeedsReview'
        : 'handoffTranslationCurrent',
    missing,
    review,
  };
}

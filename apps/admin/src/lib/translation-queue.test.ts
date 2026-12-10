import { describe, expect, it } from 'vitest';
import { translationQueueSummary } from './translation-queue';

describe('translation queue language status', () => {
  it('reports an empty review queue as up to date', () => {
    expect(translationQueueSummary([{ state: 'repository' }])).toEqual({
      status: 'handoffTranslationCurrent',
      missing: 0,
      review: 0,
    });
  });

  it('counts missing translations separately from drafts and changed source text', () => {
    expect(
      translationQueueSummary([
        { state: 'stale' },
        { state: 'draft' },
        { state: 'machine' },
        { state: 'empty' },
        { state: 'repository' },
      ]),
    ).toEqual({
      status: 'handoffTranslationMissing',
      missing: 1,
      review: 3,
    });
  });
});

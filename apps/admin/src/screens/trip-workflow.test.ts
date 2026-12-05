import { describe, expect, it } from 'vitest';
import {
  editorTaskForHash,
  setupStepsForRole,
  resolveSetupStep,
  tripSetupProblems,
} from './trip-workflow';

describe('trip editing workflows', () => {
  it('keeps list shortcuts linked to their editing tasks', () => {
    expect(editorTaskForHash('#section-format')).toBe('prices');
    expect(editorTaskForHash('#section-media')).toBe('media');
    expect(editorTaskForHash('#section-history')).toBe('advanced');
    expect(editorTaskForHash('#section-story')).toBe('itinerary');
    expect(editorTaskForHash('#unknown')).toBeNull();
  });

  it('omits the restricted price step and resolves stale links safely', () => {
    expect(setupStepsForRole(false)).toEqual([
      'basics',
      'schedule',
      'media',
      'review',
    ]);
    expect(resolveSetupStep('prices', false, 'draft')).toBe('schedule');
  });

  it('resumes only real drafts and accepts only known steps', () => {
    expect(resolveSetupStep('review', true, 'draft')).toBe('review');
    expect(resolveSetupStep('review', true, 'published')).toBeNull();
    expect(resolveSetupStep('review', true, 'hidden')).toBeNull();
    expect(resolveSetupStep('unknown', true, 'draft')).toBeNull();
  });

  it('identifies missing basics, primary pricing and cover in a new draft', () => {
    expect(
      tripSetupProblems({
        title: ' ',
        category: null,
        prices: [{ unit: 'child', isPrimary: false }],
        cover: null,
      }),
    ).toEqual([
      { step: 'basics', message: 'titleRequired' },
      { step: 'basics', message: 'tripWizardChooseCategory' },
      { step: 'prices', message: 'pricesNeedMain' },
      { step: 'media', message: 'errCoverRequired' },
    ]);
  });

  it('accepts an explicit on-request main price and optional child rate', () => {
    expect(
      tripSetupProblems({
        title: 'New trip',
        category: 'safari',
        prices: [
          { unit: 'person', isPrimary: true },
          { unit: 'child', isPrimary: false },
        ],
        cover: 'cover-id',
      }),
    ).toEqual([]);
  });
});

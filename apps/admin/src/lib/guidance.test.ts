import { describe, expect, it } from 'vitest';
import { guideSearch, guideWriteMatches, placeGuide } from './guidance';

describe('in-app walkthroughs', () => {
  it('matches search with and without accents in Arabic and Latin text', () => {
    expect(guideSearch('أضِف صورة').includes(guideSearch('اضف'))).toBe(true);
    expect(guideSearch('Départ')).toBe(guideSearch('depart'));
  });

  it('requires the right request transition and a successful response', () => {
    const expected = {
      path: /^\/v1\/admin\/requests\/[^/]+$/,
      method: 'PATCH',
      status: 'confirmed',
    };
    const attempted = {
      path: '/v1/admin/requests/id',
      method: 'PATCH',
      status: 'confirmed',
    };
    expect(guideWriteMatches(expected, { ...attempted, ok: false })).toBe(
      false,
    );
    expect(
      guideWriteMatches(expected, {
        ...attempted,
        ok: true,
        status: 'cancelled',
      }),
    ).toBe(false);
    expect(guideWriteMatches(expected, { ...attempted, ok: true })).toBe(true);
  });

  it('distinguishes homepage publication from saving a draft', () => {
    const expected = {
      path: /^\/v1\/admin\/homepage$/,
      method: 'PUT',
      publish: true,
    };
    const response = { path: '/v1/admin/homepage', method: 'PUT', ok: true };
    expect(guideWriteMatches(expected, { ...response, publish: false })).toBe(
      false,
    );
    expect(guideWriteMatches(expected, { ...response, publish: true })).toBe(
      true,
    );
  });

  it('moves the prompt above a target near the bottom on mobile', () => {
    const bounds = { top: 685, bottom: 739, left: 280, right: 372 };
    const point = placeGuide(
      bounds,
      { width: 390, height: 844 },
      { width: 342, height: 180 },
    );
    expect(point.top + 180).toBeLessThan(bounds.top);
    expect(point.left + 342).toBeLessThanOrEqual(378);
  });

  it('keeps the prompt below the control when there is room', () => {
    const bounds = { top: 75, bottom: 120, left: 120, right: 270 };
    const point = placeGuide(
      bounds,
      { width: 768, height: 844 },
      { width: 342, height: 180 },
    );
    expect(point.top).toBeGreaterThan(bounds.bottom);
    expect(point.left).toBeGreaterThanOrEqual(12);
  });
});

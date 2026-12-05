import { describe, expect, it } from 'vitest';
import { movePackageDay } from './package-itinerary';

describe('package itinerary day ordering', () => {
  it('moves all activities on a day together', () => {
    const first = { key: '1', tripId: 'sharm', dayIndex: 1 };
    const second = { key: '2', tripId: 'cairo', dayIndex: 1 };
    const third = { key: '3', tripId: 'luxor', dayIndex: 2 };
    const other = { key: '4', tripId: 'sinai', dayIndex: 3 };
    expect(movePackageDay([first, second, third, other], 1, 2)).toEqual([
      { ...first, dayIndex: 2 },
      { ...second, dayIndex: 2 },
      { ...third, dayIndex: 1 },
      other,
    ]);
  });

  it('can move an empty day', () => {
    expect(
      movePackageDay([{ key: '1', tripId: 'sharm', dayIndex: 2 }], 1, 2),
    ).toEqual([{ key: '1', tripId: 'sharm', dayIndex: 1 }]);
  });
});

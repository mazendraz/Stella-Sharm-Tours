import { describe, expect, it } from 'vitest';
import { groupHeroVariants } from './admin';

const slide = (
  id: string,
  showOn: string,
  ctaTarget = 'sea',
  ctaType = 'collection',
) => ({
  id,
  showOn,
  ctaType,
  ctaTarget,
});

describe('groupHeroVariants', () => {
  it('keeps matching variants adjacent and leaves all-device slides alone', () => {
    const phone = slide('phone', 'mobile');
    const all = slide('all', 'all');
    const desktop = slide('desktop', 'desktop');
    expect(groupHeroVariants([phone, all, desktop])).toEqual([
      [phone, desktop],
      [all],
    ]);
  });

  it('pairs each row once and matches both CTA fields', () => {
    const phone = slide('phone', 'mobile');
    const otherPhone = slide('other-phone', 'mobile');
    const differentType = slide('trip', 'desktop', 'sea', 'trip');
    const differentTarget = slide('other', 'desktop', 'desert');
    const desktop = slide('desktop', 'desktop');
    expect(
      groupHeroVariants([
        phone,
        otherPhone,
        differentType,
        differentTarget,
        desktop,
      ]),
    ).toEqual([
      [phone, desktop],
      [otherPhone],
      [differentType],
      [differentTarget],
    ]);
  });
});

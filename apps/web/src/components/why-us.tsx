import { getLocale, getTranslations } from 'next-intl/server';
import {
  ArrowUpRight,
  BadgeCheck,
  Store,
  CalendarCheck,
  Car,
  Compass,
  FileText,
  MessageCircle,
  ReceiptText,
  ShieldCheck,
  UsersRound,
} from 'lucide-react';
import { Reveal } from '@/components/reveal';
import { ReviewRail } from '@/components/review-rail';
import { TrustGallery, type GalleryItem } from '@/components/trust-gallery';
import { googleListingUrl, googleRating, quotesFor } from '@/lib/why-us-quotes';
import './why-us.css';

/**
 * "Why choose Stella?" (home and Contact). Every claim here was supplied by
 * the owner on 2026-11-29: the text "Why choose Stella?", the Ministry of
 * Tourism licence No. 1367 (scan in public/trust, issued 27-09-2005 to
 * Heroes Travel), the office address and the fleet photos in public/fleet.
 * Rating, count and quotes come from data/google-reviews.json. Never add
 * years, counts or ratings that the owner has not confirmed.
 */
const reasons = [
  { key: 'Licensed', Icon: ShieldCheck },
  { key: 'Office', Icon: Store },
  { key: 'Years', Icon: CalendarCheck },
  { key: 'Direct', Icon: UsersRound },
  { key: 'Prices', Icon: ReceiptText },
  { key: 'Support', Icon: MessageCircle },
  { key: 'Fleet', Icon: Car },
  { key: 'Guides', Icon: Compass },
] as const;

const LICENCE_PDF = '/trust/heroes-travel-license-1367.pdf';

/** Fleet photos sent by the owner, converted to WebP at 480 and 960 px. */
const fleet = [
  { file: 'hiace-front', w: 1088, h: 1445, alt: 'whyFleetAltHiaceFront' },
  {
    file: 'chery-tiggo-pyramids',
    w: 963,
    h: 1280,
    alt: 'whyFleetAltTiggoPyramids',
  },
  {
    file: 'land-cruisers-desert',
    w: 1600,
    h: 1022,
    alt: 'whyFleetAltLandCruisers',
  },
  { file: 'hiace-interior', w: 1088, h: 1446, alt: 'whyFleetAltHiaceInterior' },
  { file: 'chery-tiggo-sinai', w: 900, h: 1600, alt: 'whyFleetAltTiggoSinai' },
  { file: 'hiace-side', w: 900, h: 1600, alt: 'whyFleetAltHiaceSide' },
  { file: 'coach-interior', w: 1280, h: 960, alt: 'whyFleetAltCoachInterior' },
  { file: 'hiace-highway', w: 1200, h: 1600, alt: 'whyFleetAltHiaceRoad' },
  {
    file: 'toyota-suv-mountains',
    w: 900,
    h: 1600,
    alt: 'whyFleetAltToyotaMountains',
  },
  {
    file: 'stella-minibus-desert',
    w: 1600,
    h: 1067,
    alt: 'whyFleetAltStellaMinibus',
  },
  { file: 'hiace-sunset', w: 1288, h: 1599, alt: 'whyFleetAltHiaceSunset' },
  {
    file: 'blue-coach-mountains',
    w: 1280,
    h: 960,
    alt: 'whyFleetAltBlueCoach',
  },
] as const;

/** First letter of the reviewer's Google name, for the avatar circle. */
function initial(author: string) {
  const letter = Array.from(author.replace(/[^\p{L}\p{N}]/gu, ''))[0];
  return (letter ?? '★').toLocaleUpperCase();
}

export async function WhyUs({
  variant = 'home',
}: {
  /** Contact keeps the rating card but leaves out the review rail. */
  variant?: 'home' | 'contact';
}) {
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const quotes = variant === 'home' ? quotesFor(locale) : [];
  const rating = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(googleRating.rating);
  const headingId = `why-us-heading-${variant}`;

  const galleryLabels = {
    open: t('whyPhotoOpen'),
    close: t('whyPhotoClose'),
    prev: t('whyPhotoPrev'),
    next: t('whyPhotoNext'),
    position: '{n} / {total}',
  };
  const fleetItems: GalleryItem[] = fleet.map((f) => ({
    thumb: `/fleet/${f.file}-480.webp`,
    full: `/fleet/${f.file}-960.webp`,
    width: f.w,
    height: f.h,
    alt: t(f.alt),
  }));
  const licenceItems: GalleryItem[] = (['en', 'ar'] as const).map((p) => ({
    thumb: `/trust/license-1367-${p}-480.webp`,
    full: `/trust/license-1367-${p}-1100.webp`,
    width: 1406,
    height: 1988,
    alt: t(p === 'en' ? 'whyLicenceAltEn' : 'whyLicenceAltAr'),
  }));

  return (
    <section
      className={`section why-us why-us-${variant}`}
      aria-labelledby={headingId}
    >
      <Reveal>
        <p className="kicker section-kicker">{t('whyKicker')}</p>
        <div className="section-heading">
          <h2 id={headingId}>{t('whyTitle')}</h2>
          <p>{t('whySub')}</p>
        </div>
      </Reveal>

      {/* Proof first: the Ministry of Tourism licence, viewable by anyone. */}
      <Reveal className="licence-card">
        <div className="licence-copy">
          <span className="licence-seal" aria-hidden="true">
            <BadgeCheck size={26} strokeWidth={1.8} />
          </span>
          <p className="licence-kicker">{t('whyLicenceKicker')}</p>
          <h3>{t('whyLicenceTitle')}</h3>
          <p>{t('whyLicenceText')}</p>
          <dl className="licence-facts">
            <div>
              <dt>{t('whyLicenceNoLabel')}</dt>
              <dd>
                <bdi dir="ltr">1367</bdi>
              </dd>
            </div>
            <div>
              <dt>{t('whyLicenceSinceLabel')}</dt>
              <dd>
                <bdi dir="ltr">2005</bdi>
              </dd>
            </div>
            <div>
              <dt>{t('whyLicenceCompanyLabel')}</dt>
              <dd>
                <bdi dir="ltr">Heroes Travel</bdi>
              </dd>
            </div>
          </dl>
          <a
            className="button ink licence-pdf"
            href={LICENCE_PDF}
            target="_blank"
            rel="noopener"
          >
            <FileText size={18} aria-hidden="true" />
            {t('whyLicenceView')}
            <span className="sr-only"> {t('whyNewTab')}</span>
          </a>
        </div>
        <TrustGallery
          items={licenceItems}
          labels={galleryLabels}
          variant="licence"
        />
      </Reveal>

      <p className="why-trusted">
        <span className="why-stars" aria-hidden="true">
          ★★★★★
        </span>
        {t('whyTrusted')}
      </p>

      <ol className="why-grid">
        {reasons.map(({ key, Icon }, i) => (
          <li key={key}>
            <Reveal className="why-card">
              <span className="why-card-top">
                <span className="why-icon" aria-hidden="true">
                  <Icon size={20} strokeWidth={1.8} />
                </span>
                <span className="why-number" aria-hidden="true">
                  {String(i + 1).padStart(2, '0')}
                </span>
              </span>
              <h3>{t(`why${key}Title`)}</h3>
              <p>{t(`why${key}Text`)}</p>
            </Reveal>
          </li>
        ))}
      </ol>

      <div className="fleet-block">
        <Reveal>
          <p className="kicker section-kicker">{t('whyFleetKicker')}</p>
          <div className="section-heading">
            <h3 className="fleet-title">{t('whyFleetTitle')}</h3>
            <p>{t('whyFleetText')}</p>
          </div>
        </Reveal>
        <TrustGallery
          items={fleetItems}
          labels={{ ...galleryLabels, rail: t('whyFleetTitle') }}
          variant="fleet"
        />
      </div>

      {/* Google summary: rating and count come from data/google-reviews.json. */}
      <div className="why-rating-card">
        <div className="why-rating">
          <span className="why-rating-kicker">{t('whyRatingKicker')}</span>
          <span className="why-rating-score">
            <strong aria-hidden="true">{rating}</strong>
            <span className="why-stars" aria-hidden="true">
              ★★★★★
            </span>
          </span>
          <span className="sr-only">{t('whyRatingLabel', { rating })}. </span>
          <span className="why-rating-count">
            {t('whyRatingCount', { count: googleRating.count })}
          </span>
        </div>
        <a
          className="button ink why-all"
          href={googleListingUrl}
          target="_blank"
          rel="noopener"
        >
          {t('whyReadAll', { count: googleRating.count })}
          <ArrowUpRight size={18} aria-hidden="true" />
          <span className="sr-only"> {t('whyNewTab')}</span>
        </a>
      </div>
      {quotes.length > 0 && (
        <ReviewRail
          label={t('whyGuests')}
          prevLabel={t('whyPrev')}
          nextLabel={t('whyNext')}
        >
          <ul className="why-quote-list">
            {quotes.map((q) => (
              <li key={q.id}>
                <figure className="why-quote">
                  <figcaption className="why-author">
                    <span className="why-avatar" aria-hidden="true">
                      {initial(q.author)}
                    </span>
                    <span>
                      <strong dir="auto">{q.author}</strong>
                      <small>{t('whyGoogleReview')}</small>
                    </span>
                  </figcaption>
                  <span className="why-stars" aria-hidden="true">
                    ★★★★★
                  </span>
                  {/* dir="auto": a quote keeps its own direction on RTL pages. */}
                  <blockquote lang={q.lang} dir="auto">
                    <p>{q.text}</p>
                  </blockquote>
                </figure>
              </li>
            ))}
            {/* After the last quote: an invitation to keep reading on Google. */}
            <li>
              <div className="why-more">
                <span className="why-stars" aria-hidden="true">
                  ★★★★★
                </span>
                <h3>{t('whyMoreTitle')}</h3>
                <p>{t('whyMoreText', { count: googleRating.count })}</p>
                <a
                  className="button ink"
                  href={googleListingUrl}
                  target="_blank"
                  rel="noopener"
                >
                  {t('whyMoreCta')}
                  <ArrowUpRight size={18} aria-hidden="true" />
                  <span className="sr-only"> {t('whyNewTab')}</span>
                </a>
              </div>
            </li>
          </ul>
        </ReviewRail>
      )}

      <Reveal className="why-closing">
        <p className="why-closing-brand">{t('whyBrand')}</p>
        <p className="why-closing-title">{t('whyClosingTitle')}</p>
        <p>{t('whyClosingText')}</p>
      </Reveal>
    </section>
  );
}

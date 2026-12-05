'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { TripStoryEditor } from './trip-story-editor';
import { storyPatch, type Story } from '@stella/shared/story';
import { Plus, X } from 'lucide-react';
import { can } from '@stella/shared/admin';
import { locales, type Locale } from '@stella/shared';
import { useAdmin, useData, ApiError } from '../lib/admin-context';
import { content, obj, rows, type Row } from '../lib/content';
import { loc, locOut, markReviewed, type Loc } from '../lib/loc';
import { useEditor } from '../lib/editor';
import { amountString, money, weekday, languageName } from '../lib/format';
import {
  isDefaultChildPrice,
  priceUnits,
  usePreview,
  usePriceText,
} from '../lib/catalog';
import { useTripActions } from '../lib/trip-actions';
import { useGuard } from '../lib/guard';
import { EditorLayout } from '../components/ui/editor';
import {
  FormField,
  FieldGroup,
  I18nField,
  Segmented,
  Toggle,
  useEditLang,
} from '../components/ui/field';
import {
  StatusBadge,
  StatusMenu,
  contentStatus,
} from '../components/ui/status';
import { SortableList } from '../components/ui/sortable';
import {
  MediaPicker,
  MediaSlot,
  MediaThumb,
} from '../components/ui/media-picker';
import { useConfirm } from '../components/ui/dialog';
import { LoadError, Callout } from '../components/ui/states';
import { PublishBlocker } from '../components/publish-blocker';
import { HistorySection } from '../components/history';
import { useMediaMap } from '../lib/catalog';
import type { SearchKeywords } from '@stella/shared/search';
import {
  SearchKeywordsField,
  keywordsFrom,
  keywordsOut,
} from '../components/search-keywords';
import {
  editorTaskForHash,
  resolveSetupStep,
  setupSections,
  setupStepsForRole,
  tripSetupProblems,
  tripTasks,
  type SetupStep,
  type TripTask,
} from './trip-workflow';
import { TripSetupReview } from './trip-setup-review';
import './trip-workflow.css';

let keySeq = 0;
const newKey = () => 'k' + ++keySeq;

const transports = [
  'bus',
  'AC minibus',
  'private car',
  'jeep',
  'plane',
  'boat',
  'yacht',
  'speed boat',
  'bus + ferry',
  'quad',
  'buggy',
  'mixed',
  'transfer',
] as const;
const transportKey = (value: string) =>
  'tr_' + value.replace(/[^a-z0-9]+/gi, '_').toLowerCase();

type PriceRow = {
  key: string;
  id?: string;
  label: Loc;
  amount: string;
  onRequest: boolean;
  unit: string;
  minQty: string;
  maxQty: string;
  validFrom: string;
  validTo: string;
  isPrimary: boolean;
};
type PlanRow = { key: string; id?: string; timeLabel: string; text: Loc };
type ItemRow = {
  key: string;
  id?: string;
  type: string;
  text: Loc;
  extra: string;
};
export type TripState = {
  story: { story: Story | null };
  basics: {
    title: Loc;
    summary: Loc;
    description: Loc;
    collectionId: string;
    slug: string;
  };
  format: {
    format: string;
    privateMode: 'request' | 'supplement';
    surcharge: string;
    showOnHome: boolean;
    familyFriendly: boolean;
    minAge: string;
    featuredOrder: string;
  };
  schedule: {
    runDays: number[];
    onRequest: boolean;
    customDays: boolean;
    daysLabel: Loc;
    departure: string;
    returnTime: string;
    daysCount: string;
    hours: string;
    minutes: string;
    customDuration: boolean;
    durationLabel: Loc;
    transport: string;
    transportOther: string;
    flight: boolean;
    overnight: boolean;
  };
  prices: { rows: PriceRow[] };
  plan: { rows: PlanRow[] };
  included: { rows: ItemRow[] };
  media: { cover: string | null; gallery: string[]; videos: string[] };
  seo: { seoTitle: Loc; seoDescription: Loc; searchKeywords: SearchKeywords };
};

/** Generated per-locale labels (runs on / duration) from structured data. */
export function daysLabelFor(days: number[], every: string) {
  return Object.fromEntries(
    locales.map((code) => [
      code,
      days.length === 7
        ? every
        : [...days]
            .sort()
            .map((d) => weekday(d, code, 'long'))
            .join(' · '),
    ]),
  );
}
function durationLabelFor(daysCount: number, minutes: number | null) {
  return Object.fromEntries(
    locales.map((code) => {
      if (daysCount > 1)
        return [
          code,
          new Intl.NumberFormat(code, {
            style: 'unit',
            unit: 'day',
            unitDisplay: 'long',
          }).format(daysCount),
        ];
      if (!minutes) return [code, ''];
      const h = Math.floor(minutes / 60),
        m = minutes % 60;
      const fmt = (n: number, unit: 'hour' | 'minute') =>
        new Intl.NumberFormat(code, {
          style: 'unit',
          unit,
          unitDisplay: 'narrow',
        }).format(n);
      return [
        code,
        '~' +
          [h ? fmt(h, 'hour') : '', m ? fmt(m, 'minute') : '']
            .filter(Boolean)
            .join(' '),
      ];
    }),
  );
}

function build(
  data: Row,
  translations: Row[],
  privateSlugs: string[],
): TripState {
  const trip = obj(data.trip),
    tl = (key: string, field: string) => loc(trip[key], translations, field);
  const daysCount = Number(trip.daysCount ?? 1),
    minutes =
      trip.durationMinutes == null ? null : Number(trip.durationMinutes),
    runDays = Array.isArray(trip.runDays) ? (trip.runDays as number[]) : [];
  const generatedDuration = durationLabelFor(daysCount, minutes).en,
    durationEn = obj(trip.durationLabel).en;
  const transport = String(trip.transport ?? '');
  const media = rows(data.media).sort(
    (a, b) => Number(a.sort) - Number(b.sort),
  );
  const draft = rows(data.drafts).find((d) => d.section === 'story');
  const story = storyPatch.parse(draft?.data ?? { story: trip.story ?? null });
  return {
    story,
    basics: {
      title: tl('title', 'title'),
      summary: tl('summary', 'summary'),
      description: tl('description', 'description'),
      collectionId: String(trip.collectionId ?? ''),
      slug: String(trip.slug ?? ''),
    },
    format: {
      format: String(trip.format ?? 'group'),
      privateMode:
        trip.privateSurchargePct != null && !trip.privateOnRequest
          ? 'supplement'
          : 'request',
      surcharge:
        trip.privateSurchargePct == null
          ? ''
          : String(Number(trip.privateSurchargePct)),
      showOnHome: privateSlugs.includes(String(trip.slug)),
      familyFriendly: !!trip.familyFriendly,
      minAge: trip.minAge == null ? '' : String(trip.minAge),
      featuredOrder:
        trip.featuredOrder == null ? '' : String(trip.featuredOrder),
    },
    schedule: {
      runDays,
      onRequest: !!trip.onRequest,
      customDays: !runDays.length && !!obj(trip.daysLabel).en,
      daysLabel: tl('daysLabel', 'days_label'),
      departure: String(trip.departureLabel ?? ''),
      returnTime: String(trip.returnLabel ?? ''),
      daysCount: String(daysCount),
      hours: minutes == null ? '' : String(Math.floor(minutes / 60)),
      minutes: minutes == null ? '' : String(minutes % 60),
      customDuration: !!durationEn && durationEn !== generatedDuration,
      durationLabel: tl('durationLabel', 'duration_label'),
      transport: !transport
        ? ''
        : (transports as readonly string[]).includes(transport)
          ? transport
          : 'other',
      transportOther: (transports as readonly string[]).includes(transport)
        ? ''
        : transport,
      flight: !!trip.flight,
      overnight: !!trip.overnight,
    },
    prices: {
      rows: rows(data.prices)
        .sort((a, b) => Number(a.sort) - Number(b.sort))
        .map((p) => ({
          key: String(p.id),
          id: String(p.id),
          label: loc(p.label),
          amount: p.amountEur == null ? '' : String(Number(p.amountEur)),
          onRequest: p.unit !== 'child' && p.amountEur == null,
          unit: String(p.unit),
          minQty: p.minQty == null ? '' : String(p.minQty),
          maxQty: p.maxQty == null ? '' : String(p.maxQty),
          validFrom: String(p.validFrom ?? ''),
          validTo: String(p.validTo ?? ''),
          isPrimary: !!p.isPrimary,
        })),
    },
    plan: {
      rows: rows(data.itinerary)
        .sort((a, b) => Number(a.sort) - Number(b.sort))
        .map((r) => ({
          key: String(r.id),
          id: String(r.id),
          timeLabel: String(r.timeLabel ?? ''),
          text: loc(r.text),
        })),
    },
    included: {
      rows: rows(data.items)
        .sort((a, b) => Number(a.sort) - Number(b.sort))
        .map((r) => ({
          key: String(r.id),
          id: String(r.id),
          type: String(r.type),
          text: loc(r.text),
          extra: r.extraPriceEur == null ? '' : String(Number(r.extraPriceEur)),
        })),
    },
    media: {
      cover:
        String(media.find((m) => m.role === 'cover')?.mediaId ?? '') || null,
      gallery: media
        .filter((m) => m.role === 'gallery')
        .map((m) => String(m.mediaId)),
      videos: media
        .filter((m) => m.role === 'video')
        .map((m) => String(m.mediaId)),
    },
    seo: {
      seoTitle: tl('seoTitle', 'seo_title'),
      seoDescription: tl('seoDescription', 'seo_description'),
      searchKeywords: keywordsFrom(trip.searchKeywords),
    },
  };
}

const num = (v: string) => (v.trim() === '' ? null : Number(v));

export function TripEditor({ id }: { id: string }) {
  const { t, locale, me, write, notify, online, report } = useAdmin(),
    query = useData<Row>('/v1/admin/trips/' + id),
    translations = useData<Row[]>(`/v1/admin/i18n/values?entity=trip&id=${id}`),
    homepage = useData<Row>('/v1/admin/homepage'),
    collections = useData<Row[]>('/v1/admin/collections'),
    preview = usePreview(),
    actions = useTripActions('trip'),
    confirm = useConfirm(),
    { navigate } = useGuard(),
    role = me!.role,
    canPrices = can(role, 'prices'),
    canPublish = can(role, 'publish'),
    mediaMap = useMediaMap(),
    search = useSearchParams(),
    [activeTask, setActiveTask] = useState<TripTask | null>(null),
    [setupOverride, setSetupOverride] = useState<SetupStep | null>(),
    [checkedPrices, setCheckedPrices] = useState(false),
    [publishError, setPublishError] = useState<unknown>(null),
    [publishing, setPublishing] = useState(false),
    pendingFocus = useRef<string | null>(null),
    publishInFlight = useRef(false);
  const home = obj(homepage.data?.draft ?? homepage.data);
  const privateSlugs = useMemo(() => {
    const slugs = obj(home.home).private_trip_slugs;
    return Array.isArray(slugs) ? (slugs as string[]) : [];
  }, [home]);
  const ready = query.data && translations.data && homepage.data;
  const initial = useMemo(
    () => (ready ? build(query.data!, translations.data!, privateSlugs) : null),
    [
      ready,
      query.dataUpdatedAt,
      translations.dataUpdatedAt,
      homepage.dataUpdatedAt,
    ],
  );
  const trip = obj(query.data?.trip);
  const realDraft = trip.status === 'draft' && !trip.archivedAt;
  const setupSteps = setupStepsForRole(canPrices);
  const storageKey = 'stella.admin.trip-setup.' + id;
  const requestedSetup = search.get('setup');
  const rememberedSetup = () => {
    try {
      return localStorage.getItem(storageKey);
    } catch {
      return null;
    }
  };
  const setup = realDraft ? setupOverride : null;
  useEffect(() => {
    if (!realDraft || setupOverride !== undefined || !requestedSetup) return;
    const initial =
      requestedSetup === 'resume'
        ? (resolveSetupStep(rememberedSetup(), canPrices, 'draft') ??
          setupSteps[1]!)
        : resolveSetupStep(requestedSetup, canPrices, 'draft');
    setSetupOverride(initial);
  }, [realDraft, requestedSetup, setupOverride, canPrices, storageKey]);
  useEffect(() => {
    try {
      if (setup) localStorage.setItem(storageKey, setup);
      if (trip.status === 'published') localStorage.removeItem(storageKey);
    } catch {
      /* Navigation works with storage disabled. */
    }
  }, [setup, storageKey, trip.status]);
  const setSetup = (step: SetupStep | null) => {
    setSetupOverride(step);
    setCheckedPrices(false);
    if (step) pendingFocus.current = 'section-' + step;
  };
  const resumeSetup = () =>
    setSetup(
      resolveSetupStep(rememberedSetup(), canPrices, 'draft') ?? 'basics',
    );
  const labels = {
    story: t('tripStory'),
    basics: t('basics'),
    format: t('formatAudience'),
    schedule: t('schedule'),
    prices: t('prices'),
    plan: t('dayPlan'),
    included: t('whatsIncluded'),
    media: t('media'),
    seo: t('searchAppearance'),
  };
  const patch = async (section: string, body: unknown) =>
    (await write('/v1/admin/trips/' + id + '/' + section, 'PATCH', body))
      .revisions;
  const editor = useEditor<TripState>({
    id: 'trip-' + id,
    initial,
    sourceKey:
      String(query.dataUpdatedAt) +
      ':' +
      translations.dataUpdatedAt +
      ':' +
      homepage.dataUpdatedAt,
    order: [
      'basics',
      'format',
      'schedule',
      'prices',
      'plan',
      'story',
      'included',
      'media',
      'seo',
    ],
    labels,
    success: t('tripSaved'),
    allowMissingDraftTranslations: realDraft,
    afterSave: () =>
      Promise.all([
        query.refetch(),
        translations.refetch(),
        homepage.refetch(),
      ]),
    validate: {
      basics: (v) =>
        !(v.title.raw.en ?? '').trim()
          ? t('titleRequired')
          : !/^[a-z0-9-]{1,120}$/.test(v.slug)
            ? t('slugInvalid')
            : null,
      format: (v) =>
        v.format === 'both' &&
        v.privateMode === 'supplement' &&
        (v.surcharge === '' || Number(v.surcharge) < 0)
          ? t('supplementRequired')
          : null,
      schedule: (v) =>
        !(Number(v.daysCount) >= 1)
          ? t('daysCountInvalid')
          : v.customDays && !(v.daysLabel.raw.en ?? '').trim()
            ? t('customLabelRequired')
            : null,
      prices: (v) =>
        !v.rows.length
          ? t('pricesNeedRow')
          : v.rows.filter((r) => r.isPrimary).length !== 1
            ? t('pricesNeedMain')
            : v.rows.some(
                  (r) =>
                    !r.onRequest &&
                    !(r.unit === 'child' && r.amount === '') &&
                    !(
                      r.amount !== '' &&
                      Number(r.amount) >= 0 &&
                      Number(r.amount) <= 99999999
                    ),
                )
              ? t('pricesInvalidAmount')
              : null,
    },
    savers: {
      story: (value) => patch('story', value),
      basics: (v) =>
        patch('basics', {
          title: locOut(v.title),
          summary: locOut(v.summary),
          description: locOut(v.description),
          collectionId: v.collectionId,
          slug: v.slug,
        }),
      format: async (v, all) => {
        const ids = await patch('basics', {
          format: v.format,
          privateOnRequest: v.format === 'both' && v.privateMode === 'request',
          ...(canPrices
            ? {
                privateSurchargePct:
                  v.format === 'both' && v.privateMode === 'supplement'
                    ? Number(v.surcharge)
                    : null,
              }
            : {}),
          familyFriendly: v.familyFriendly,
          minAge: num(v.minAge),
          featuredOrder: num(v.featuredOrder),
        });
        if (v.showOnHome !== initial?.format.showOnHome) {
          const slug = all.basics.slug,
            current = privateSlugs.filter((s) => s !== String(trip.slug));
          const next = v.showOnHome ? [...current, slug] : current;
          const result = await write('/v1/admin/homepage', 'PUT', {
            home: { ...obj(home.home), private_trip_slugs: next },
            how_steps: home.how_steps,
            private_perks: home.private_perks,
            publish: can(role, 'publish'),
          });
          ids.push(...result.revisions);
        }
        return ids;
      },
      schedule: (v) => {
        const daysCount = Number(v.daysCount),
          minutes =
            daysCount === 1 && (v.hours !== '' || v.minutes !== '')
              ? Number(v.hours || 0) * 60 + Number(v.minutes || 0) || null
              : null;
        return patch('schedule', {
          runDays: v.onRequest
            ? null
            : v.runDays.length
              ? [...v.runDays].sort()
              : null,
          onRequest: v.onRequest,
          daysLabel:
            v.customDays || v.onRequest || !v.runDays.length
              ? locOut(v.daysLabel)
              : daysLabelFor(v.runDays, t('everyDay')),
          departureLabel: v.departure.trim() || null,
          returnLabel: v.returnTime.trim() || null,
          daysCount,
          durationMinutes: minutes,
          durationLabel: v.customDuration
            ? locOut(v.durationLabel)
            : (() => {
                const generated = durationLabelFor(daysCount, minutes);
                return generated.en ? generated : null;
              })(),
          transport:
            v.transport === 'other'
              ? v.transportOther.trim() || null
              : v.transport || null,
          flight: v.flight,
          overnight: v.overnight,
        });
      },
      prices: async (v) => {
        const body = {
          rows: v.rows.map((r) => ({
            ...(r.id ? { id: r.id } : {}),
            label: locOut(r.label),
            amountEur:
              r.onRequest || r.amount === ''
                ? null
                : Number(amountString(r.amount)),
            unit: r.unit,
            minQty: num(r.minQty),
            maxQty: num(r.maxQty),
            isPrimary: r.isPrimary,
            validFrom: r.validFrom || null,
            validTo: r.validTo || null,
          })),
        };
        try {
          return (await write('/v1/admin/trips/' + id + '/prices', 'PUT', body))
            .revisions;
        } catch (error) {
          if (
            error instanceof ApiError &&
            error.code === 'PRICE_CONFIRMATION_REQUIRED'
          ) {
            const ok = await confirm({
              title: t('largePriceTitle'),
              body: t('confirmLarge'),
              confirmLabel: t('savePrices'),
            });
            if (!ok) throw error;
            return (
              await write('/v1/admin/trips/' + id + '/prices', 'PUT', {
                ...body,
                confirmLargeChange: true,
              })
            ).revisions;
          }
          throw error;
        }
      },
      plan: async (v) =>
        (
          await write('/v1/admin/trips/' + id + '/itinerary', 'PUT', {
            rows: v.rows.map((r) => ({
              ...(r.id ? { id: r.id } : {}),
              timeLabel: r.timeLabel.trim() || null,
              text: locOut(r.text),
            })),
          })
        ).revisions,
      included: async (v) =>
        (
          await write('/v1/admin/trips/' + id + '/items', 'PUT', {
            rows: itemTypes.flatMap((type) =>
              v.rows
                .filter((r) => r.type === type)
                .map((r) => ({
                  ...(r.id ? { id: r.id } : {}),
                  type: r.type,
                  text: locOut(r.text),
                  extraPriceEur:
                    r.type === 'optional' && r.extra !== ''
                      ? Number(r.extra)
                      : null,
                })),
            ),
          })
        ).revisions,
      media: async (v) =>
        (
          await write('/v1/admin/trips/' + id + '/media', 'PUT', {
            rows: [
              ...(v.cover ? [{ mediaId: v.cover, role: 'cover' }] : []),
              ...v.gallery
                .filter((m) => m !== v.cover)
                .map((mediaId) => ({ mediaId, role: 'gallery' })),
              ...v.videos.map((mediaId) => ({ mediaId, role: 'video' })),
            ],
          })
        ).revisions,
      seo: (v) =>
        patch('seo', {
          seoTitle: locOut(v.seoTitle),
          seoDescription: locOut(v.seoDescription),
          searchKeywords: keywordsOut(v.searchKeywords),
        }),
    },
  });
  const chooseTask = (task: TripTask | null, section?: string) => {
    const group = tripTasks.find((candidate) => candidate.id === task);
    setActiveTask(task);
    if (group)
      pendingFocus.current =
        'section-' +
        (section ??
          (task === 'prices' && !canPrices ? 'format' : group.sections[0]));
    else pendingFocus.current = 'trip-task-navigation';
  };
  const loaded = Boolean(editor.values);
  useEffect(() => {
    if (!loaded || setup) return;
    const openHash = () => {
      const hash = window.location.hash;
      const task = editorTaskForHash(hash);
      if (!task) return;
      chooseTask(
        task,
        hash === '#section-details' ? 'basics' : hash.slice('#section-'.length),
      );
    };
    openHash();
    window.addEventListener('hashchange', openHash);
    return () => window.removeEventListener('hashchange', openHash);
  }, [id, loaded, setup, canPrices]);
  useEffect(() => {
    if (!loaded || !pendingFocus.current) return;
    const target = document.getElementById(pendingFocus.current);
    if (!target) return;
    pendingFocus.current = null;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'start' });
  }, [loaded, setup, activeTask]);
  useEffect(() => {
    const failed = Object.keys(editor.errors)[0];
    if (!failed) return;
    if (setup) {
      if (
        setupSections[setup].includes(failed) ||
        (setup === 'review' && failed === 'basics')
      )
        return;
      const failedStep = setupSteps.find((step) =>
        setupSections[step].includes(failed),
      );
      if (failedStep) {
        setSetup(failedStep);
        pendingFocus.current = 'section-' + failed;
      }
      return;
    }
    const task = editorTaskForHash('#section-' + failed);
    if (task && task !== activeTask && activeTask !== 'translations')
      chooseTask(task, failed);
  }, [editor.errors, setup, activeTask]);
  if (query.isError || translations.isError || homepage.isError)
    return (
      <div className="page">
        <LoadError
          retry={() =>
            void Promise.all([
              query.refetch(),
              translations.refetch(),
              homepage.refetch(),
            ])
          }
        />
      </div>
    );
  const v = editor.values,
    name = content(trip.title, locale) || t('untitled'),
    status = contentStatus(trip),
    missing = v
      ? locales.filter(
          (code) =>
            !(code === 'en'
              ? v.basics.title.raw.en
              : v.basics.title.raw[code] || v.basics.title.fb[code]),
        )
      : [];
  const publish = async () => {
    if (!canPublish || !online || publishInFlight.current) return;
    publishInFlight.current = true;
    setPublishing(true);
    try {
      if (editor.dirty.length && !(await editor.save())) return;
      setPublishError(null);
      await actions.publish(id);
      if (setup) setSetup(null);
    } catch (error) {
      setPublishError(error);
      throw error;
    } finally {
      publishInFlight.current = false;
      setPublishing(false);
    }
  };
  const activeIndex = setup ? setupSteps.indexOf(setup) : -1;
  const previousStep =
    activeIndex > 0 ? setupSteps[activeIndex - 1] : undefined;
  const nextStep = activeIndex >= 0 ? setupSteps[activeIndex + 1] : undefined;
  const draftSave = async () => {
    if (editor.dirty.length && !(await editor.save())) return false;
    return true;
  };
  const normalCollections = (collections.data ?? []).filter(
    (c) => c.kind === 'normal',
  );
  const selectedCategory = normalCollections.find(
    (row) => row.id === v?.basics.collectionId,
  );
  const setupProblems = v
    ? tripSetupProblems({
        title: v.basics.title.raw.en,
        category: collections.data
          ? (selectedCategory?.id ?? null)
          : v.basics.collectionId,
        cover: v.media.cover,
        prices: v.prices.rows,
      })
    : [];
  const missingMainPrice = setupProblems.some(({ step }) => step === 'prices');
  const sections = v
    ? [
        {
          id: 'basics',
          label: labels.basics,
          content: (
            <BasicsSection
              v={v.basics}
              set={(next) => editor.set('basics', next)}
              collections={normalCollections}
              originalSlug={String(trip.slug ?? '')}
              showErrors={editor.showErrors}
              showSlug={false}
            />
          ),
        },
        {
          id: 'format',
          label: labels.format,
          content: (
            <FormatSection
              v={v.format}
              set={(next) => editor.set('format', next)}
              canPrices={canPrices}
              loadedShowOnHome={!!editor.base?.format.showOnHome}
            />
          ),
        },
        {
          id: 'schedule',
          label: labels.schedule,
          content: (
            <ScheduleSection
              v={v.schedule}
              set={(next) => editor.set('schedule', next)}
              showErrors={editor.showErrors}
            />
          ),
        },
        {
          id: 'prices',
          label: labels.prices,
          hidden: !canPrices,
          content: (
            <>
              {setup === 'prices' && checkedPrices && missingMainPrice && (
                <p role="alert" className="section-error">
                  {t('pricesNeedMain')}
                </p>
              )}
              <PricesSection
                v={v.prices}
                set={(next) => editor.set('prices', next)}
                onRequestTrip={v.schedule.onRequest}
              />
            </>
          ),
        },
        {
          id: 'plan',
          label: labels.plan,
          content: (
            <PlanSection
              v={v.plan}
              set={(next) => editor.set('plan', next)}
              showErrors={editor.showErrors}
            />
          ),
        },
        {
          id: 'included',
          label: labels.included,
          content: (
            <IncludedSection
              v={v.included}
              set={(next) => editor.set('included', next)}
              showErrors={editor.showErrors}
            />
          ),
        },
        {
          id: 'story',
          label: labels.story,
          content: (
            <TripStoryEditor
              value={v.story.story}
              onChange={(story) => editor.set('story', { story })}
            />
          ),
        },
        {
          id: 'media',
          label: labels.media,
          content: (
            <TripMediaSection
              v={v.media}
              set={(next) => editor.set('media', next)}
            />
          ),
        },
        {
          id: 'seo',
          label: labels.seo,
          content: (
            <SeoSection
              v={v.seo}
              set={(next) => editor.set('seo', next)}
              title={v.basics.title}
              summary={v.basics.summary}
              slug={v.basics.slug}
              kind="t"
            />
          ),
        },
        {
          id: 'settings',
          label: t('tripTaskAdvanced'),
          content: (
            <>
              <TripAddressField
                v={v.basics}
                set={(next) => editor.set('basics', next)}
                originalSlug={String(trip.slug ?? '')}
              />
              <TripListingFields
                v={v.format}
                set={(next) => editor.set('format', next)}
                published={status === 'published'}
              />
            </>
          ),
        },
        {
          id: 'translations',
          label: t('translations'),
          content: (
            <>
              <p className="muted section-desc">{t('tripTranslationHelp')}</p>
              <TripCopyFields
                v={v.basics}
                set={(next) => editor.set('basics', next)}
                showErrors={editor.showErrors}
              />
              {editor.errors.basics && (
                <p className="section-error" role="alert">
                  {editor.errors.basics}
                </p>
              )}
              <div className="trip-related-tasks">
                {tripTasks
                  .filter(
                    (task) => task.id !== 'translations' && task.id !== 'media',
                  )
                  .map((task) => (
                    <button
                      key={task.id}
                      type="button"
                      className="btn"
                      onClick={() => {
                        if (setup) setSetup(null);
                        chooseTask(task.id);
                      }}
                    >
                      {t(task.label)}
                    </button>
                  ))}
              </div>
            </>
          ),
        },
        {
          id: 'review',
          label: t('tripWizardReview'),
          content: (
            <TripSetupReview
              values={v}
              canPrices={canPrices}
              canPublish={canPublish}
              category={content(selectedCategory?.name, locale)}
              problems={setupProblems}
              onFix={setSetup}
            />
          ),
        },
        {
          id: 'history',
          label: t('history'),
          content: (
            <HistorySection
              entities={[
                'trip',
                ...(canPrices ? ['trip_prices'] : []),
                'trip_itinerary',
                'trip_items',
                'trip_media',
              ]}
              id={id}
              auditEntity="trip"
            />
          ),
        },
      ]
    : [];
  const drafts = rows(query.data?.drafts);
  // API draft sections -> the editor section names people see.
  const draftSection: Record<string, keyof typeof labels> = {
    basics: 'basics',
    schedule: 'schedule',
    seo: 'seo',
    story: 'story',
    itinerary: 'plan',
    items: 'included',
    media: 'media',
  };
  const taskCards = tripTasks.map((task) => ({
    ...task,
    label: t(task.label),
    description: t('tripTaskHint_' + task.id),
  }));
  const stepCards = setupSteps.map((step) => ({
    id: step,
    label: t(
      {
        basics: 'tripWizardBasics',
        prices: 'prices',
        schedule: 'tripWizardSchedule',
        media: 'tripWizardMedia',
        review: 'tripWizardReview',
      }[step],
    ),
    sections: setupSections[step],
  }));
  const draftNames = new Intl.ListFormat(locale, {
    type: 'conjunction',
  }).format([
    ...new Set(
      drafts.map((d) => labels[draftSection[String(d.section)] ?? 'basics']),
    ),
  ]);
  // Where this trip uses each file, so a refused publish can name the place.
  const mediaUses: Record<string, string[]> = {};
  const useAs = (mediaId: unknown, label: string) => {
    if (typeof mediaId !== 'string' || !mediaId) return;
    (mediaUses[mediaId] ??= []).push(label);
  };
  for (const m of rows(query.data?.media))
    useAs(
      m.mediaId,
      m.role === 'cover'
        ? t('coverImage')
        : m.role === 'video'
          ? t('video')
          : t('gallery'),
    );
  const storyScenes: Record<string, string> = {};
  for (const scene of v?.story.story?.scenes ?? []) {
    const title = content(scene.title, locale) || scene.id;
    storyScenes[scene.id] = title;
    useAs(scene.mediaId, t('publishBlockedStoryStop', { name: title }));
  }
  return (
    <EditorLayout
      back={{ href: '/trips', label: t('trips') }}
      title={v ? content(v.basics.title.raw, locale) || name : t('loading')}
      loading={!v}
      editor={editor as never}
      sections={sections}
      thumbnail={
        <MediaThumb
          media={v?.media.cover ? mediaMap.get(v.media.cover) : undefined}
          size={56}
        />
      }
      workflow={
        setup
          ? { tasks: stepCards, active: setup, wizard: true, choose: () => {} }
          : {
              tasks: taskCards,
              active: activeTask,
              choose: (task) => chooseTask(task as TripTask | null),
            }
      }
      saveActions={
        setup && v ? (
          <>
            {previousStep && (
              <button
                type="button"
                className="btn"
                disabled={editor.saving || publishing}
                onClick={() => setSetup(previousStep)}
              >
                {t('previous')}
              </button>
            )}
            <button
              type="button"
              className="btn"
              data-guide="wizard-save-draft"
              disabled={!online || editor.saving || publishing}
              onClick={async () => {
                const wasDirty = editor.dirty.length > 0;
                if ((await draftSave()) && !wasDirty)
                  notify(t('tripWizardDraftSaved'));
              }}
            >
              {t('saveDraft')}
            </button>
            {nextStep && (
              <button
                type="button"
                className="btn btn-primary"
                disabled={!online || editor.saving || publishing}
                data-guide="wizard-next"
                onClick={async () => {
                  if (setup === 'prices' && missingMainPrice) {
                    setCheckedPrices(true);
                    document.getElementById('section-prices')?.focus();
                    return;
                  }
                  if (await draftSave()) setSetup(nextStep);
                }}
              >
                {editor.saving && <span className="spinner" aria-hidden />}
                {t('next')}
              </button>
            )}
            {setup === 'review' && canPublish && (
              <button
                type="button"
                className="btn btn-primary"
                disabled={
                  !online ||
                  editor.saving ||
                  publishing ||
                  setupProblems.length > 0
                }
                data-guide="wizard-publish"
                onClick={async () => {
                  const ok = await confirm({
                    title: t('publishTitle', { name }),
                    body: t('publishBody'),
                    confirmLabel: t('publish'),
                  });
                  if (ok) await publish().catch(report);
                }}
              >
                {publishing && <span className="spinner" aria-hidden />}
                {t('publish')}
              </button>
            )}
          </>
        ) : undefined
      }
      onMarkReviewed={(code: Locale) =>
        v && editor.replaceAll(markReviewed(v, code))
      }
      banner={
        <>
          {status === 'archived' && (
            <Callout tone="warning">{t('archivedBanner')}</Callout>
          )}
          {publishError != null && (
            <PublishBlocker
              error={publishError}
              uses={mediaUses}
              scenes={storyScenes}
              onDismiss={() => setPublishError(null)}
              {...(setup && {
                onOpenStory: () => {
                  setSetup('schedule');
                  pendingFocus.current = 'section-story';
                },
              })}
            />
          )}
          {drafts.length > 0 && (
            <Callout tone="info">
              {t(canPublish ? 'pendingDraftsPublish' : 'pendingDraftsManager', {
                sections: draftNames,
              })}
            </Callout>
          )}
          {role === 'editor' && status === 'published' && (
            <Callout tone="info">{t('editorDraftNote')}</Callout>
          )}
        </>
      }
      actions={
        <>
          {v && (
            <button
              type="button"
              className="btn"
              data-guide="trip-editor-preview"
              onClick={() => void preview('t', String(trip.slug))}
            >
              {t('preview')}
            </button>
          )}
          {v && realDraft && !setup && (
            <button
              type="button"
              className="btn btn-primary"
              data-guide="trip-setup-resume"
              onClick={resumeSetup}
            >
              {t('tripWizardResume')}
            </button>
          )}
          {setup && (
            <button
              type="button"
              className="btn"
              onClick={() => setSetup(null)}
            >
              {t('tripAllTasks')}
            </button>
          )}
        </>
      }
      status={
        setup ? (
          <StatusBadge status={status} />
        ) : (
          <StatusMenu
            status={status}
            hasDrafts={drafts.length > 0}
            name={name}
            canPublish={can(role, 'publish')}
            missingLocales={missing.map((code) => languageName(code, locale))}
            onPublish={publish}
            onUnpublish={() => actions.unpublish(id)}
            onArchive={
              can(role, 'publish')
                ? () => actions.archive(id, () => void navigate('/trips'))
                : undefined
            }
            onUnarchive={
              can(role, 'publish') ? () => actions.unarchive(id) : undefined
            }
          />
        )
      }
      menu={
        setup
          ? []
          : [
              {
                label: t('duplicate'),
                onSelect: () => void actions.duplicate(id),
              },
              {
                label: t('viewHistory'),
                onSelect: () => chooseTask('advanced', 'history'),
              },
              {
                label: t('copyPageAddress'),
                onSelect: () =>
                  void navigator.clipboard?.writeText(
                    '/' + locale + '/t/' + String(trip.slug),
                  ),
              },
              ...(can(role, 'publish')
                ? actions.archiveMenu(id, name, status === 'archived')
                : []),
            ]
      }
    />
  );
}

/* ---------- sections ---------- */

export function BasicsSection({
  v,
  set,
  collections,
  originalSlug,
  showErrors,
  showSlug = true,
  slugPrefix = '…/en/t/',
}: {
  v: TripState['basics'];
  set: (v: TripState['basics']) => void;
  collections?: Row[];
  originalSlug: string;
  showErrors: boolean;
  showSlug?: boolean;
  slugPrefix?: string;
}) {
  const { t, locale } = useAdmin();
  return (
    <>
      <TripCopyFields v={v} set={set} showErrors={showErrors} />
      {collections && (
        <FormField label={t('collection')}>
          {(p) => (
            <select
              {...p}
              data-guide="trip-category"
              value={v.collectionId}
              onChange={(e) => set({ ...v, collectionId: e.target.value })}
            >
              {collections.map((c) => (
                <option key={c.id} value={c.id}>
                  {content(c.name, locale)}
                </option>
              ))}
            </select>
          )}
        </FormField>
      )}
      {showSlug && (
        <TripAddressField
          v={v}
          set={set}
          originalSlug={originalSlug}
          slugPrefix={slugPrefix}
        />
      )}
    </>
  );
}

function TripCopyFields({
  v,
  set,
  showErrors,
}: {
  v: TripState['basics'];
  set: (v: TripState['basics']) => void;
  showErrors: boolean;
}) {
  const { t } = useAdmin();
  return (
    <>
      <I18nField
        label={t('title')}
        value={v.title}
        onChange={(title) => set({ ...v, title })}
        required
        showErrors={showErrors}
      />
      <I18nField
        label={t('summary')}
        value={v.summary}
        onChange={(summary) => set({ ...v, summary })}
        multiline
        showErrors={showErrors}
      />
      <div data-guide="trip-description">
        <I18nField
          label={t('description')}
          value={v.description}
          onChange={(description) => set({ ...v, description })}
          multiline
          showErrors={showErrors}
        />
      </div>
    </>
  );
}

function TripAddressField({
  v,
  set,
  originalSlug,
  slugPrefix = '…/en/t/',
}: {
  v: TripState['basics'];
  set: (v: TripState['basics']) => void;
  originalSlug: string;
  slugPrefix?: string;
}) {
  const { t } = useAdmin();
  return (
    <FormField
      label={t('pageAddress')}
      hint={v.slug !== originalSlug ? undefined : t('slugHint')}
      error={v.slug !== originalSlug ? t('slugWarning') : undefined}
    >
      {(p) => (
        <div className="prefixed">
          <span className="prefix" aria-hidden>
            {slugPrefix}
          </span>
          <input
            {...p}
            value={v.slug}
            spellCheck={false}
            maxLength={120}
            onChange={(e) =>
              set({
                ...v,
                slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
              })
            }
          />
        </div>
      )}
    </FormField>
  );
}

function FormatSection({
  v,
  set,
  canPrices,
  loadedShowOnHome,
}: {
  v: TripState['format'];
  set: (v: TripState['format']) => void;
  canPrices: boolean;
  loadedShowOnHome: boolean;
}) {
  const { t } = useAdmin();
  return (
    <>
      <FieldGroup legend={t('format')} hint={t('formatHint')}>
        <Segmented
          label={t('format')}
          value={v.format}
          onChange={(format) =>
            set({
              ...v,
              format,
              // Group-only trips can't be in the Private section; switching back restores it.
              showOnHome: format === 'group' ? false : loadedShowOnHome,
            })
          }
          options={[
            { value: 'group', label: t('fmtGroup') },
            { value: 'private', label: t('fmtPrivate') },
            { value: 'both', label: t('fmtBoth') },
          ]}
        />
      </FieldGroup>
      {v.format === 'both' && (
        <div data-guide="trip-private-price">
          <FieldGroup legend={t('privatePrice')}>
            <Segmented
              label={t('privatePrice')}
              value={v.privateMode}
              onChange={(privateMode) => set({ ...v, privateMode })}
              disabled={!canPrices}
              options={[
                { value: 'request', label: t('privateOnRequestOpt') },
                { value: 'supplement', label: t('privateSupplementOpt') },
              ]}
            />
            {v.privateMode === 'supplement' && (
              <FormField
                label={t('privateSupplement')}
                hint={t('privateSupplementHint')}
              >
                {(p) => (
                  <input
                    {...p}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={999}
                    disabled={!canPrices}
                    value={v.surcharge}
                    onChange={(e) => set({ ...v, surcharge: e.target.value })}
                  />
                )}
              </FormField>
            )}
          </FieldGroup>
        </div>
      )}
      <Toggle
        checked={v.familyFriendly}
        onChange={(familyFriendly) => set({ ...v, familyFriendly })}
        label={t('familyFriendly')}
      />
      <FormField label={t('minAge')} hint={t('optional')}>
        {(p) => (
          <input
            {...p}
            type="number"
            inputMode="numeric"
            min={0}
            max={100}
            value={v.minAge}
            onChange={(e) => set({ ...v, minAge: e.target.value })}
          />
        )}
      </FormField>
    </>
  );
}

function TripListingFields({
  v,
  set,
  published,
}: {
  v: TripState['format'];
  set: (v: TripState['format']) => void;
  published: boolean;
}) {
  const { t } = useAdmin();
  return (
    <>
      {v.format !== 'group' && (
        <Toggle
          checked={v.showOnHome}
          onChange={(showOnHome) => set({ ...v, showOnHome })}
          label={t('showPrivate')}
          hint={published ? t('showPrivateHint') : t('showPrivateNeedsPublish')}
          disabled={!published && !v.showOnHome}
        />
      )}
      <FormField label={t('featuredOrder')} hint={t('featuredOrderHint')}>
        {(p) => (
          <input
            {...p}
            type="number"
            inputMode="numeric"
            min={0}
            max={99}
            value={v.featuredOrder}
            onChange={(e) => set({ ...v, featuredOrder: e.target.value })}
          />
        )}
      </FormField>
    </>
  );
}

function ScheduleSection({
  v,
  set,
  showErrors,
}: {
  v: TripState['schedule'];
  set: (v: TripState['schedule']) => void;
  showErrors: boolean;
}) {
  const { t, locale } = useAdmin(),
    every = v.runDays.length === 7;
  const toggleDay = (day: number) =>
    set({
      ...v,
      runDays: v.runDays.includes(day)
        ? v.runDays.filter((d) => d !== day)
        : [...v.runDays, day].sort(),
    });
  return (
    <>
      <FieldGroup
        legend={t('runsOn')}
        hint={v.onRequest ? t('onRequestDaysHint') : t('runsOnHint')}
      >
        <div className="chip-row" data-guide="trip-operating-days">
          {Array.from({ length: 7 }, (_, day) => (
            <button
              key={day}
              type="button"
              className="chip-toggle"
              aria-pressed={v.runDays.includes(day) && !v.onRequest}
              disabled={v.onRequest}
              onClick={() => toggleDay(day)}
              title={weekday(day, locale, 'long')}
            >
              {weekday(day, locale, 'short')}
            </button>
          ))}
          <button
            type="button"
            className="chip-toggle"
            aria-pressed={every && !v.onRequest}
            disabled={v.onRequest}
            onClick={() =>
              set({ ...v, runDays: every ? [] : [0, 1, 2, 3, 4, 5, 6] })
            }
          >
            {t('everyDay')}
          </button>
          <button
            type="button"
            className="chip-toggle"
            aria-pressed={v.onRequest}
            data-guide="trip-availability"
            onClick={() => set({ ...v, onRequest: !v.onRequest })}
          >
            {t('onRequest')}
          </button>
        </div>
      </FieldGroup>
      <details className="advanced" open={v.customDays}>
        <summary>{t('customDaysLabel')}</summary>
        <Toggle
          checked={v.customDays}
          onChange={(customDays) => set({ ...v, customDays })}
          label={t('useCustomLabel')}
          hint={t('customDaysHint')}
        />
        {v.customDays && (
          <I18nField
            label={t('runsOnLabel')}
            value={v.daysLabel}
            onChange={(daysLabel) => set({ ...v, daysLabel })}
            showErrors={showErrors}
          />
        )}
      </details>
      <div className="field-row-2">
        <FormField label={t('departureTime')} hint={t('timeHint')}>
          {(p) => (
            <input
              {...p}
              value={v.departure}
              data-guide="trip-departure"
              maxLength={100}
              placeholder="07:30"
              onChange={(e) => set({ ...v, departure: e.target.value })}
            />
          )}
        </FormField>
        <FormField label={t('returnTime')} hint={t('timeHint')}>
          {(p) => (
            <input
              {...p}
              value={v.returnTime}
              maxLength={100}
              placeholder="17:00"
              onChange={(e) => set({ ...v, returnTime: e.target.value })}
            />
          )}
        </FormField>
      </div>
      <div className="field-row-3" data-guide="trip-duration">
        <FormField label={t('numberOfDays')}>
          {(p) => (
            <input
              {...p}
              type="number"
              inputMode="numeric"
              min={1}
              max={120}
              value={v.daysCount}
              onChange={(e) => set({ ...v, daysCount: e.target.value })}
            />
          )}
        </FormField>
        {Number(v.daysCount) === 1 && (
          <>
            <FormField label={t('hours')}>
              {(p) => (
                <input
                  {...p}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={24}
                  value={v.hours}
                  onChange={(e) => set({ ...v, hours: e.target.value })}
                />
              )}
            </FormField>
            <FormField label={t('minutes')}>
              {(p) => (
                <input
                  {...p}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={59}
                  step={5}
                  value={v.minutes}
                  onChange={(e) => set({ ...v, minutes: e.target.value })}
                />
              )}
            </FormField>
          </>
        )}
      </div>
      <details className="advanced" open={v.customDuration}>
        <summary>{t('customDurationLabel')}</summary>
        <Toggle
          checked={v.customDuration}
          onChange={(customDuration) => set({ ...v, customDuration })}
          label={t('useCustomLabel')}
          hint={t('customDurationHint')}
        />
        {v.customDuration && (
          <I18nField
            label={t('duration')}
            value={v.durationLabel}
            onChange={(durationLabel) => set({ ...v, durationLabel })}
            showErrors={showErrors}
          />
        )}
      </details>
      <FormField label={t('transport')}>
        {(p) => (
          <select
            {...p}
            value={v.transport}
            onChange={(e) => set({ ...v, transport: e.target.value })}
          >
            <option value="">{t('notSet')}</option>
            {transports.map((value) => (
              <option key={value} value={value}>
                {t(transportKey(value))}
              </option>
            ))}
            <option value="other">{t('otherEllipsis')}</option>
          </select>
        )}
      </FormField>
      {v.transport === 'other' && (
        <FormField label={t('transportOther')}>
          {(p) => (
            <input
              {...p}
              value={v.transportOther}
              maxLength={80}
              onChange={(e) => set({ ...v, transportOther: e.target.value })}
            />
          )}
        </FormField>
      )}
      <Toggle
        checked={v.flight}
        onChange={(flight) => set({ ...v, flight })}
        label={t('includesFlight')}
      />
      <Toggle
        checked={v.overnight}
        onChange={(overnight) => set({ ...v, overnight })}
        label={t('overnight')}
      />
    </>
  );
}

export function PricesSection({
  v,
  set,
  onRequestTrip,
}: {
  v: TripState['prices'];
  set: (v: TripState['prices']) => void;
  onRequestTrip: boolean;
}) {
  const { t, locale } = useAdmin(),
    priceText = usePriceText(),
    primary = v.rows.find((r) => r.isPrimary);
  const defaultChild = v.rows.find(isDefaultChildPrice);
  const otherRates = v.rows.filter((r) => r !== defaultChild);
  const setOtherRates = (rates: PriceRow[]) =>
    set({ rows: defaultChild ? [...rates, defaultChild] : rates });
  const update = (key: string, patch: Partial<PriceRow>) =>
    set({ rows: v.rows.map((r) => (r.key === key ? { ...r, ...patch } : r)) });
  const newRow = (unit: 'person' | 'child', amount = ''): PriceRow => ({
    key: newKey(),
    label: loc(null),
    amount,
    onRequest: false,
    unit,
    minQty: '',
    maxQty: '',
    validFrom: '',
    validTo: '',
    isPrimary: unit === 'person' && !primary,
  });
  const childAmountField = (
    amount: string,
    change: (value: string) => void,
  ) => (
    <FormField label={t('childPriceEur')} hint={t('childPriceHint')}>
      {(p) => (
        <input
          {...p}
          type="number"
          inputMode="decimal"
          min={0}
          max={99999999}
          step="0.01"
          value={amount === 'NaN' ? '' : amount}
          onChange={(e) =>
            change(e.target.validity.badInput ? 'NaN' : e.target.value)
          }
        />
      )}
    </FormField>
  );
  return (
    <>
      <p className="preview-line">
        {t('shownAs')}{' '}
        <strong>
          {primary
            ? t('fromPrice', {
                price: priceText(
                  {
                    amountEur: primary.onRequest
                      ? null
                      : primary.amount || null,
                    unit: primary.unit,
                  },
                  onRequestTrip || primary.onRequest,
                ),
              })
            : t('onRequest')}
        </strong>
      </p>
      {childAmountField(defaultChild?.amount ?? '', (amount) =>
        defaultChild
          ? update(defaultChild.key, { amount, onRequest: false })
          : set({ rows: [...v.rows, newRow('child', amount)] }),
      )}
      <SortableList
        items={otherRates}
        getKey={(r) => r.key}
        itemName={(r, i) =>
          content(r.label.raw, locale) || t('priceRowN', { n: i + 1 })
        }
        onChange={setOtherRates}
        onRemove={(index) => {
          const next = otherRates.filter((_, i) => i !== index);
          const firstAdult = next.findIndex((r) => r.unit !== 'child');
          if (otherRates[index]?.isPrimary && firstAdult !== -1)
            next[firstAdult] = { ...next[firstAdult]!, isPrimary: true };
          setOtherRates(next);
        }}
        render={(r) => (
          <div className="price-row">
            <div className="price-main">
              {r.unit !== 'child' && (
                <label className="radio-main">
                  <input
                    type="radio"
                    name="main-price"
                    checked={r.isPrimary}
                    onChange={() =>
                      set({
                        rows: v.rows.map((x) => ({
                          ...x,
                          isPrimary: x.key === r.key,
                        })),
                      })
                    }
                  />
                  <span>{t('mainPriceShort')}</span>
                </label>
              )}
              {r.unit === 'child' ? (
                childAmountField(r.amount, (amount) =>
                  update(r.key, { amount, onRequest: false }),
                )
              ) : (
                <FormField label={t('amountEur')} className="price-amount">
                  {(p) =>
                    r.onRequest ? (
                      <span className="pill-onrequest" id={p.id}>
                        {t('onRequest')}
                      </span>
                    ) : (
                      <input
                        {...p}
                        type="number"
                        inputMode="decimal"
                        min={0}
                        step="0.01"
                        value={r.amount}
                        onChange={(e) =>
                          update(r.key, { amount: e.target.value })
                        }
                        onBlur={() =>
                          r.amount !== '' &&
                          update(r.key, {
                            amount: String(Number(amountString(r.amount))),
                          })
                        }
                      />
                    )
                  }
                </FormField>
              )}
              <FormField label={t('per')}>
                {(p) => (
                  <select
                    {...p}
                    value={r.unit}
                    onChange={(e) =>
                      update(r.key, {
                        unit: e.target.value,
                        onRequest: e.target.value !== 'child' && r.onRequest,
                      })
                    }
                  >
                    {priceUnits
                      .filter((unit) => !r.isPrimary || unit !== 'child')
                      .map((unit) => (
                        <option key={unit} value={unit}>
                          {t('unitName_' + unit)}
                        </option>
                      ))}
                  </select>
                )}
              </FormField>
              {r.unit !== 'child' && (
                <Toggle
                  checked={r.onRequest}
                  onChange={(onRequest) =>
                    update(r.key, {
                      onRequest,
                      ...(onRequest ? { amount: '' } : {}),
                    })
                  }
                  label={t('onRequest')}
                />
              )}
            </div>
            <I18nField
              label={t('priceLabel')}
              placeholder={t('priceLabelPlaceholder')}
              value={r.label}
              onChange={(label) => update(r.key, { label })}
            />
            <details className="advanced">
              <summary>{t('capacitySeasonal')}</summary>
              <div className="field-row-2">
                <FormField label={t('minQty')}>
                  {(p) => (
                    <input
                      {...p}
                      type="number"
                      min={1}
                      max={100}
                      value={r.minQty}
                      onChange={(e) =>
                        update(r.key, { minQty: e.target.value })
                      }
                    />
                  )}
                </FormField>
                <FormField label={t('maxQty')}>
                  {(p) => (
                    <input
                      {...p}
                      type="number"
                      min={1}
                      max={100}
                      value={r.maxQty}
                      onChange={(e) =>
                        update(r.key, { maxQty: e.target.value })
                      }
                    />
                  )}
                </FormField>
                <FormField label={t('validFrom')}>
                  {(p) => (
                    <input
                      {...p}
                      type="date"
                      value={r.validFrom}
                      onChange={(e) =>
                        update(r.key, { validFrom: e.target.value })
                      }
                    />
                  )}
                </FormField>
                <FormField label={t('validTo')}>
                  {(p) => (
                    <input
                      {...p}
                      type="date"
                      value={r.validTo}
                      onChange={(e) =>
                        update(r.key, { validTo: e.target.value })
                      }
                    />
                  )}
                </FormField>
              </div>
            </details>
            {r.amount !== '' && !r.onRequest && (
              <p className="muted small">{money(r.amount, locale)}</p>
            )}
          </div>
        )}
      />
      <button
        type="button"
        className="btn"
        onClick={() =>
          set({
            rows: [...v.rows, newRow('person')],
          })
        }
      >
        <Plus size={18} aria-hidden />
        {t('addPriceRow')}
      </button>
    </>
  );
}

function PlanSection({
  v,
  set,
  showErrors,
}: {
  v: TripState['plan'];
  set: (v: TripState['plan']) => void;
  showErrors: boolean;
}) {
  const { t, locale } = useAdmin();
  return (
    <>
      {!v.rows.length && <p className="muted">{t('noStepsYet')}</p>}
      <SortableList
        items={v.rows}
        getKey={(r) => r.key}
        itemName={(r, i) =>
          r.timeLabel || content(r.text.raw, locale) || t('stepN', { n: i + 1 })
        }
        onChange={(rows) => set({ rows })}
        onRemove={(index) =>
          set({ rows: v.rows.filter((_, i) => i !== index) })
        }
        render={(r, index) => (
          <div className="plan-row">
            <FormField label={t('time')} className="plan-time">
              {(p) => (
                <input
                  {...p}
                  value={r.timeLabel}
                  placeholder="07:30"
                  maxLength={100}
                  onChange={(e) =>
                    set({
                      rows: v.rows.map((x, i) =>
                        i === index ? { ...x, timeLabel: e.target.value } : x,
                      ),
                    })
                  }
                />
              )}
            </FormField>
            <I18nField
              label={t('whatHappens')}
              value={r.text}
              multiline
              required
              showErrors={showErrors}
              onChange={(text) =>
                set({
                  rows: v.rows.map((x, i) =>
                    i === index ? { ...x, text } : x,
                  ),
                })
              }
            />
          </div>
        )}
      />
      <button
        type="button"
        className="btn"
        onClick={() =>
          set({
            rows: [
              ...v.rows,
              { key: newKey(), timeLabel: '', text: loc(null) },
            ],
          })
        }
      >
        <Plus size={18} aria-hidden />
        {t('addStep')}
      </button>
    </>
  );
}

const itemTypes = [
  'include',
  'exclude',
  'optional',
  'bring',
  'highlight',
] as const;
function IncludedSection({
  v,
  set,
  showErrors,
}: {
  v: TripState['included'];
  set: (v: TripState['included']) => void;
  showErrors: boolean;
}) {
  const { t, locale } = useAdmin();
  return (
    <>
      {itemTypes.map((type) => {
        const list = v.rows.filter((r) => r.type === type);
        const replace = (next: ItemRow[]) =>
          set({ rows: [...v.rows.filter((r) => r.type !== type), ...next] });
        return (
          <div key={type} className="sublist">
            <h3>{t('itemType_' + type)}</h3>
            <SortableList
              items={list}
              getKey={(r) => r.key}
              itemName={(r) =>
                content(r.text.raw, locale) || t('itemType_' + type)
              }
              onChange={replace}
              onRemove={(index) => replace(list.filter((_, i) => i !== index))}
              render={(r, index) => (
                <div
                  className={
                    type === 'optional' ? 'item-row with-price' : 'item-row'
                  }
                >
                  <I18nField
                    label={t('text')}
                    value={r.text}
                    required
                    showErrors={showErrors}
                    onChange={(text) =>
                      replace(
                        list.map((x, i) => (i === index ? { ...x, text } : x)),
                      )
                    }
                  />
                  {type === 'optional' && (
                    <FormField label={t('extraPrice')} hint={t('optional')}>
                      {(p) => (
                        <input
                          {...p}
                          type="number"
                          min={0}
                          step="0.01"
                          value={r.extra}
                          onChange={(e) =>
                            replace(
                              list.map((x, i) =>
                                i === index
                                  ? { ...x, extra: e.target.value }
                                  : x,
                              ),
                            )
                          }
                        />
                      )}
                    </FormField>
                  )}
                </div>
              )}
            />
            <button
              type="button"
              className="btn btn-sm"
              onClick={() =>
                replace([
                  ...list,
                  { key: newKey(), type, text: loc(null), extra: '' },
                ])
              }
            >
              <Plus size={16} aria-hidden />
              {t('addTo_' + type)}
            </button>
          </div>
        );
      })}
    </>
  );
}

export function TripMediaSection({
  v,
  set,
}: {
  v: TripState['media'];
  set: (v: TripState['media']) => void;
}) {
  const { t, locale } = useAdmin(),
    media = useMediaMap(),
    [picking, setPicking] = useState<'image' | 'video' | null>(null);
  return (
    <>
      <div data-guide="trip-cover">
        <MediaSlot
          label={t('coverImage')}
          pickerGuide="trip-cover-pick"
          kind="image"
          mediaId={v.cover}
          hint={t('coverHint')}
          onChange={(cover) =>
            set({ ...v, cover, gallery: v.gallery.filter((g) => g !== cover) })
          }
        />
      </div>
      <div className="field" data-guide="trip-gallery">
        <div className="field-label">
          <span className="label-text">{t('gallery')}</span>
        </div>
        {!v.gallery.length && <p className="muted">{t('galleryEmpty')}</p>}
        <SortableList
          items={v.gallery}
          menuGuide="trip-gallery-menu"
          removeGuide="trip-gallery-remove"
          getKey={(mid) => mid}
          itemName={(mid) =>
            content(media.get(mid)?.alt, locale) || t('untitledMedia')
          }
          onChange={(gallery) => set({ ...v, gallery })}
          onRemove={(index) =>
            set({ ...v, gallery: v.gallery.filter((_, i) => i !== index) })
          }
          extraMenu={(mid) => [
            {
              label: t('makeCover'),
              onSelect: () =>
                set({
                  ...v,
                  cover: mid,
                  gallery: v.gallery
                    .filter((g) => g !== mid)
                    .concat(v.cover ? [v.cover] : []),
                }),
            },
          ]}
          render={(mid) => (
            <div className="gallery-row">
              <MediaThumb media={media.get(mid)} size={56} />
              <span className="truncate">
                {content(media.get(mid)?.alt, locale) || t('untitledMedia')}
              </span>
              <span className="chip">{t('gallery')}</span>
            </div>
          )}
        />
        <button
          type="button"
          className="btn"
          onClick={() => setPicking('image')}
          data-guide="trip-gallery-add"
        >
          <Plus size={18} aria-hidden />
          {t('addToGallery')}
        </button>
      </div>
      <div className="field" data-guide="trip-video">
        <div className="field-label">
          <span className="label-text">{t('videos')}</span>
        </div>
        {v.videos.length > 0 && (
          <ul className="inline-media">
            {v.videos.map((mid) => (
              <li key={mid}>
                <MediaThumb media={media.get(mid)} size={56} />
                <span className="truncate">
                  {content(media.get(mid)?.alt, locale)}
                </span>
                <button
                  type="button"
                  className="icon-btn sm"
                  aria-label={t('removeNamed', {
                    name: content(media.get(mid)?.alt, locale),
                  })}
                  onClick={() =>
                    set({ ...v, videos: v.videos.filter((x) => x !== mid) })
                  }
                >
                  <X size={16} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
        <button
          type="button"
          className="btn"
          onClick={() => setPicking('video')}
          data-guide="trip-video-add"
        >
          <Plus size={18} aria-hidden />
          {t('chooseVideo')}
        </button>
      </div>
      {picking && (
        <MediaPicker
          kind={picking}
          multiple
          title={t(picking === 'image' ? 'addToGallery' : 'chooseVideo')}
          selected={picking === 'image' ? v.gallery : v.videos}
          onClose={() => setPicking(null)}
          onDone={(ids) => {
            if (picking === 'image')
              set({ ...v, gallery: ids.filter((id) => id !== v.cover) });
            else set({ ...v, videos: ids });
            setPicking(null);
          }}
        />
      )}
    </>
  );
}

export function SeoSection<
  V extends {
    seoTitle: Loc;
    seoDescription: Loc;
    searchKeywords?: SearchKeywords;
  },
>({
  v,
  set,
  title,
  summary,
  slug,
  kind,
}: {
  v: V;
  set: (v: V) => void;
  title: Loc;
  summary: Loc;
  slug: string;
  kind: 't' | 'c';
}) {
  const { t, webOrigin } = useAdmin();
  return (
    <>
      <p className="muted">{t('seoFallback')}</p>
      <I18nField
        label={t('seoTitle')}
        value={v.seoTitle}
        limit={60}
        onChange={(seoTitle) => set({ ...v, seoTitle })}
      />
      <I18nField
        label={t('seoDescription')}
        value={v.seoDescription}
        limit={160}
        multiline
        onChange={(seoDescription) => set({ ...v, seoDescription })}
      />
      <SerpPreview
        v={v}
        title={title}
        summary={summary}
        slug={slug}
        kind={kind}
        origin={webOrigin}
      />
      {v.searchKeywords && (
        <SearchKeywordsField
          value={v.searchKeywords}
          onChange={(searchKeywords) => set({ ...v, searchKeywords })}
        />
      )}
    </>
  );
}

function SerpPreview({
  v,
  title,
  summary,
  slug,
  kind,
  origin,
}: {
  v: { seoTitle: Loc; seoDescription: Loc };
  title: Loc;
  summary: Loc;
  slug: string;
  kind: string;
  origin: string;
}) {
  const { t } = useAdmin(),
    lang = useLangSafe(),
    pick = (l: Loc) => l.raw[lang] ?? l.fb[lang] ?? '';
  const heading = pick(v.seoTitle) || pick(title),
    body = pick(v.seoDescription) || pick(summary);
  return (
    <figure className="serp" aria-label={t('googlePreview')}>
      <figcaption className="muted small">{t('googlePreview')}</figcaption>
      <p className="serp-url">
        {origin.replace(/^https?:\/\//, '')} › {lang} › {kind} › {slug}
      </p>
      <p className="serp-title">{heading.slice(0, 60) || t('untitled')}</p>
      <p className="serp-desc">{body.slice(0, 160)}</p>
    </figure>
  );
}
const useLangSafe = useEditLang;

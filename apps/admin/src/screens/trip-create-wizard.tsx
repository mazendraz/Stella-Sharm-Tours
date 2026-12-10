'use client';
import { useRef, useState } from 'react';
import { can, createTripSchema } from '@stella/shared/admin';
import { ApiError, useAdmin } from '../lib/admin-context';
import { content, type Row } from '../lib/content';
import { slugify } from '../lib/format';
import { useDirtySource, useGuard } from '../lib/guard';
import { Modal } from '../components/ui/dialog';
import { FormField } from '../components/ui/field';
import { setupStepsForRole } from './trip-workflow';
import './trip-workflow.css';

export function TripCreateWizard({
  collections,
  onClose,
}: {
  collections: Row[];
  onClose: () => void;
}) {
  const { t, locale, me, save, errorText, online } = useAdmin();
  const { confirmLeave, navigate } = useGuard();
  const steps = setupStepsForRole(can(me!.role, 'prices'));
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [format, setFormat] = useState('group');
  const [category, setCategory] = useState('');
  const [customSlug, setCustomSlug] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const slug = customSlug ?? slugify(name).slice(0, 120);
  useDirtySource(
    'trip-create',
    name || description || customSlug || category || format !== 'group'
      ? [t('tripWizardBasics')]
      : [],
  );

  const create = async (continueSetup: boolean) => {
    if (!online || inFlight.current) return;
    const checked = createTripSchema.safeParse({
      title: { en: name.trim() },
      ...(description.trim()
        ? { description: { en: description.trim() } }
        : {}),
      format,
      collectionId: category,
      slug,
      ...(format === 'both' ? { privateOnRequest: true } : {}),
    });
    if (!checked.success) {
      const next: Record<string, string> = {};
      for (const error of checked.error.issues) {
        const field = String(error.path[0]);
        next[field] = t(field === 'slug' ? 'slugInvalid' : 'requiredField');
      }
      setErrors(next);
      return;
    }
    setErrors({});
    inFlight.current = true;
    setBusy(true);
    try {
      const { id } = await save<{ id: string }>(
        '/v1/admin/trips',
        'POST',
        checked.data,
        { success: t('tripWizardDraftSaved') },
      );
      if (continueSetup) {
        const moved = await navigate('/trips/' + id + '?setup=resume', {
          savedSource: 'trip-create',
        });
        if (!moved) onClose();
      } else onClose();
    } catch (error) {
      const message = errorText(error);
      setErrors(
        error instanceof ApiError && error.status === 409
          ? { slug: t('slugTaken') }
          : { form: message },
      );
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };
  const close = async () => {
    if (!inFlight.current && (await confirmLeave())) onClose();
  };
  return (
    <Modal
      title={t('newTrip')}
      description={t('tripWizardStep', {
        current: 1,
        total: steps.length,
        name: t('tripWizardBasics'),
      })}
      onClose={() => void close()}
    >
      <form
        data-guide="wizard-basics"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void create(true);
        }}
      >
        <FormField
          label={t('titleEn')}
          hint={t('createEnglishHint')}
          error={errors.title}
        >
          {(props) => (
            <input
              {...props}
              autoFocus
              data-guide="wizard-title"
              value={name}
              maxLength={200}
              onChange={(event) => setName(event.target.value)}
            />
          )}
        </FormField>
        <FormField label={t('catalogCategory')} error={errors.collectionId}>
          {(props) => (
            <select
              {...props}
              data-guide="wizard-category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option value="">{t('tripWizardChooseCategory')}</option>
              {collections.map((row) => (
                <option key={row.id} value={row.id}>
                  {content(row.name, locale)}
                </option>
              ))}
            </select>
          )}
        </FormField>
        <FormField
          label={t('description')}
          hint={t('optional')}
          error={errors.description}
        >
          {(props) => (
            <textarea
              {...props}
              value={description}
              maxLength={20000}
              rows={3}
              onChange={(event) => setDescription(event.target.value)}
            />
          )}
        </FormField>
        <FormField label={t('format')} error={errors.format}>
          {(props) => (
            <select
              {...props}
              data-guide="wizard-format"
              value={format}
              onChange={(event) => setFormat(event.target.value)}
            >
              <option value="group">{t('fmtGroup')}</option>
              <option value="private">{t('fmtPrivate')}</option>
              <option value="both">{t('fmtBoth')}</option>
            </select>
          )}
        </FormField>
        <details
          className="trip-wizard-advanced"
          open={errors.slug ? true : undefined}
        >
          <summary>{t('pageAddress')}</summary>
          <FormField
            label={t('pageAddress')}
            hint={t('slugHint')}
            error={errors.slug}
          >
            {(props) => (
              <input
                {...props}
                value={slug}
                spellCheck={false}
                maxLength={120}
                onChange={(event) =>
                  setCustomSlug(event.target.value.toLowerCase())
                }
              />
            )}
          </FormField>
        </details>
        {errors.form && (
          <p role="alert" className="section-error">
            {errors.form}
          </p>
        )}
        <div className="dialog-actions trip-wizard-actions">
          <button
            type="button"
            className="btn"
            disabled={busy || !online}
            data-guide="wizard-save-draft"
            onClick={() => void create(false)}
          >
            {t('saveDraft')}
          </button>
          <button
            className="btn btn-primary"
            type="submit"
            disabled={busy || !online}
            data-guide="wizard-next"
          >
            {busy && <span className="spinner" aria-hidden />}
            {t('next')}
          </button>
        </div>
      </form>
    </Modal>
  );
}

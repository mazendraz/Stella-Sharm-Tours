export const tripTasks = [
  { id: 'prices', label: 'prices', sections: ['prices', 'format'] },
  { id: 'schedule', label: 'tripTaskSchedule', sections: ['schedule'] },
  {
    id: 'information',
    label: 'tripTaskInformation',
    sections: ['basics', 'included'],
  },
  { id: 'itinerary', label: 'tripTaskItinerary', sections: ['plan', 'story'] },
  { id: 'media', label: 'tripTaskMedia', sections: ['media'] },
  { id: 'translations', label: 'translations', sections: ['translations'] },
  {
    id: 'advanced',
    label: 'tripTaskAdvanced',
    sections: ['settings', 'seo', 'history'],
  },
] as const;

export type TripTask = (typeof tripTasks)[number]['id'];

export function editorTaskForHash(hash: string): TripTask | null {
  if (hash === '#section-details') return 'information';
  if (!hash.startsWith('#section-')) return null;
  const section = hash.slice('#section-'.length);
  return (
    tripTasks.find((task) => task.sections.some((id) => id === section))?.id ??
    null
  );
}

export const setupSteps = [
  'basics',
  'prices',
  'schedule',
  'media',
  'review',
] as const;
export type SetupStep = (typeof setupSteps)[number];

export const setupSections: Record<SetupStep, readonly string[]> = {
  basics: ['basics', 'format'],
  prices: ['prices'],
  schedule: ['schedule', 'plan', 'included', 'story'],
  media: ['media'],
  review: ['review', 'translations'],
};

export type SetupProblem = {
  step: SetupStep;
  message: string;
};

export function tripSetupProblems({
  title,
  category,
  prices,
  cover,
}: {
  title: string | undefined;
  category: string | null;
  prices: { isPrimary: boolean; unit: string }[];
  cover: string | null;
}): SetupProblem[] {
  const problems: SetupProblem[] = [];
  if (!title?.trim())
    problems.push({ step: 'basics', message: 'titleRequired' });
  if (!category)
    problems.push({ step: 'basics', message: 'tripWizardChooseCategory' });
  if (
    !prices.some((row) => row.isPrimary && row.unit !== 'child') ||
    prices.filter((row) => row.isPrimary).length !== 1
  )
    problems.push({ step: 'prices', message: 'pricesNeedMain' });
  if (!cover) problems.push({ step: 'media', message: 'errCoverRequired' });
  return problems;
}

export const setupStepsForRole = (canPrice: boolean) =>
  setupSteps.filter((step) => step !== 'prices' || canPrice);

export function resolveSetupStep(
  value: string | null,
  canPrice: boolean,
  status: unknown,
): SetupStep | null {
  if (status !== 'draft') return null;
  const step = setupSteps.find((candidate) => candidate === value);
  return step === 'prices' && !canPrice ? 'schedule' : (step ?? null);
}

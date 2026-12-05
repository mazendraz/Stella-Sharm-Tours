import type { Permission } from '@stella/shared/admin';

export type GuideWriteRule = {
  path: RegExp;
  method: string;
  status?: string;
  field?: string;
  publish?: boolean;
};
export type GuideWriteEvent = {
  path: string;
  method: string;
  status?: string;
  fields?: string[];
  publish?: boolean;
  ok: boolean;
};
export type GuideStep = {
  target: string;
  when?: 'click' | 'change' | 'ready' | 'manual';
  label?: string;
  advanceOnTarget?: string;
  write?: GuideWriteRule | GuideWriteRule[];
  route?: RegExp;
};
export type GuideDefinition = {
  id: string;
  label: string;
  category: string;
  route: string;
  permission?: Permission;
  keywords?: string[];
  steps: GuideStep[];
};
export const guideWriteEvent = 'stella:admin-write';
export const guideNavigationEvent = 'stella:admin-link-navigated';

export function observeGuideWrite(
  path: string,
  method: string,
  body: unknown,
  ok: boolean,
) {
  if (!['POST', 'PATCH', 'PUT', 'DELETE'].includes(method)) return;
  const status =
    body &&
    typeof body === 'object' &&
    'status' in body &&
    typeof body.status === 'string'
      ? body.status
      : undefined;
  const detail: GuideWriteEvent = {
    path: path.split('?')[0]!,
    method,
    ...(status === undefined ? {} : { status }),
    ...(body && typeof body === 'object' ? { fields: Object.keys(body) } : {}),
    ...(body &&
    typeof body === 'object' &&
    'publish' in body &&
    typeof body.publish === 'boolean'
      ? { publish: body.publish }
      : {}),
    ok,
  };
  window.dispatchEvent(new CustomEvent(guideWriteEvent, { detail }));
}

export const guideSearch = (value: string) =>
  value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .toLowerCase()
    .trim();

export function guideWriteMatches(
  rule: GuideWriteRule,
  event: GuideWriteEvent,
  includeErrors = false,
) {
  return (
    (event.ok || includeErrors) &&
    rule.method === event.method &&
    rule.path.test(event.path) &&
    (rule.status === undefined || rule.status === event.status) &&
    (rule.field === undefined || event.fields?.includes(rule.field) === true) &&
    (rule.publish === undefined || rule.publish === event.publish)
  );
}

export function placeGuide(
  target: Pick<DOMRect, 'top' | 'bottom' | 'left' | 'right'>,
  viewport: { width: number; height: number },
  panel: { width: number; height: number },
) {
  const margin = 12;
  const gap = 14;
  const above = target.top;
  const below = viewport.height - target.bottom;
  const side =
    below >= panel.height + gap + margin || below >= above ? 'below' : 'above';
  return {
    side,
    top: Math.max(
      margin,
      Math.min(
        side === 'below'
          ? target.bottom + gap
          : target.top - gap - panel.height,
        viewport.height - panel.height - margin,
      ),
    ),
    left: Math.max(
      margin,
      Math.min(
        (target.left + target.right - panel.width) / 2,
        viewport.width - panel.width - margin,
      ),
    ),
  };
}

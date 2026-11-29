import { z } from 'zod';
import { requestSummarySchema } from '@/lib/request-summary';

/**
 * Requests this device has sent (owner, 2026-11-29): My trip lists them with
 * their live status, and the confirmation page can be reopened later.
 *
 * Kept in localStorage on the guest's own device only. The guest's name and
 * hotel are left out; the status key is an HMAC of the reference that lets
 * this device (and nobody who only knows the reference) ask for the status.
 */
const KEY = 'stella.requests.v1';
const MAX = 10;
/** Kept for 90 days, or until a week after the last service day if later. */
const TTL = 90 * 24 * 60 * 60 * 1000;
const WEEK = 7 * 24 * 60 * 60 * 1000;

export const sentRequestSchema = z.object({
  ref: z.string().regex(/^STL-[A-Z0-9]{3,30}$/),
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  at: z.number().int().positive(),
  whatsapp_url: z.url().refine((v) => {
    const u = new URL(v);
    return u.protocol === 'https:' && u.hostname === 'wa.me';
  }),
  summary: requestSummarySchema,
});
export type SentRequest = z.infer<typeof sentRequestSchema>;

export const statusTokenSchema = z.object({
  status_token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
});

export const requestStatuses = [
  'received',
  'in_progress',
  'confirmed',
  'completed',
  'cancelled',
] as const;
export type RequestStatus = (typeof requestStatuses)[number];
export const requestStatusSchema = z.object({
  ref: z.string(),
  status: z.enum(requestStatuses),
});

function keep(request: SentRequest, now: number) {
  const lastDay = Date.parse(request.summary.end + 'T23:59:59Z');
  const until = Math.max(
    request.at + TTL,
    Number.isNaN(lastDay) ? 0 : lastDay + WEEK,
  );
  return now < until;
}

export function loadSentRequests(): SentRequest[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    if (!Array.isArray(raw)) return [];
    const now = Date.now();
    const list = raw
      .map((item) => sentRequestSchema.safeParse(item))
      .flatMap((r) => (r.success && keep(r.data, now) ? [r.data] : []))
      .sort((a, b) => b.at - a.at)
      .slice(0, MAX);
    if (list.length !== raw.length) save(list);
    return list;
  } catch {
    return [];
  }
}

function save(list: SentRequest[]) {
  try {
    if (list.length) localStorage.setItem(KEY, JSON.stringify(list));
    else localStorage.removeItem(KEY);
  } catch {
    /* Private mode or full storage: the request still shows this visit. */
  }
}

export function rememberSentRequest(request: SentRequest) {
  const summary = { ...request.summary, name: '', hotel: '' };
  const entry = sentRequestSchema.safeParse({ ...request, summary });
  if (!entry.success) return;
  save(
    [
      entry.data,
      ...loadSentRequests().filter((r) => r.ref !== request.ref),
    ].slice(0, MAX),
  );
}

export function forgetSentRequest(ref: string) {
  save(loadSentRequests().filter((r) => r.ref !== ref));
}

export function findSentRequest(ref: string) {
  return loadSentRequests().find((r) => r.ref === ref) ?? null;
}

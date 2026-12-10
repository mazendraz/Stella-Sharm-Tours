/**
 * Per-address limits for visitor endpoints (audit 2026-12, shared-IP check).
 *
 * Tourists in Sharm often share one public address: hotel Wi-Fi, a tour bus
 * hotspot, or an Egyptian mobile carrier's NAT. The limits are sized so about
 * 30 people browsing and booking at the same time behind one address are never
 * blocked, while one machine still cannot flood an endpoint.
 *
 * Measured per visitor (home -> collection -> 2 trips -> My Trip -> request):
 * - web /api/*: saved-trip lookup 1 per page load with saved trips + 1 per
 *   add/remove, trip story 1 per story opened, search index 1 per visit
 *   (browser-cached 60 s): about 3-8 per visit, peaks of 4-6 per minute.
 * - quote: 1 when the request sheet opens + 1 per change of date, guests,
 *   option or format (250 ms debounce): about 4-12 per booking.
 * - request: 1 per booking (lost-response retries replay, not counted twice).
 * - status: 1 per sent request each time My Trip opens.
 */
export const visitorLimits = {
  /** Web /api/trips, /api/search-index, /api/trip-story per address. */
  webProxyPerMinute: 240,
  /** POST /v1/requests/quote per address. */
  quotePerMinute: 120,
  /** POST /v1/requests per address (the per-phone daily cap still applies). */
  requestsPerWindow: 15,
  requestsWindowSeconds: 600,
  /** POST /v1/requests/status per address. */
  statusPerMinute: 120,
} as const;

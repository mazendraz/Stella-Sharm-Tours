import { test } from '@playwright/test';

/** The booking mode the isolated fixture API currently serves. */
export async function fixtureBookingMode() {
  const response = await fetch('http://127.0.0.1:4100/v1/public/site');
  const site = (await response.json()) as { booking_mode?: string };
  return site.booking_mode === 'dashboard' ? 'dashboard' : 'direct';
}

/**
 * Skips the current test unless the fixture serves `mode`. CI runs the suite
 * in direct mode, then the @dashboard tests against a dashboard-mode fixture.
 */
export async function requireBookingMode(mode: 'direct' | 'dashboard') {
  test.skip(
    (await fixtureBookingMode()) !== mode,
    `Needs the fixture in ${mode} booking mode`,
  );
}

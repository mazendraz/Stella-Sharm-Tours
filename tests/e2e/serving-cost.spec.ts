import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';

// Page-serving cost of the public website (audit 2026-12 PERF-02): latency
// and web-server CPU per request, printed to the job log. It measures, it
// does not gate; the same file runs on the comparison branch.
const tick = 100; // USER_HZ on Linux runners
function webCpu() {
  let total = 0;
  for (const pid of readdirSync('/proc').filter((d) => /^\d+$/.test(d))) {
    try {
      const cmd = readFileSync(`/proc/${pid}/cmdline`, 'utf8');
      if (!/next-server|next start|server-csp|next\/dist/.test(cmd)) continue;
      const stat = readFileSync(`/proc/${pid}/stat`, 'utf8');
      const fields = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
      total += (Number(fields[11]) + Number(fields[12])) / tick;
    } catch {
      // The process ended between listing and reading.
    }
  }
  return total;
}
test('serving cost of public pages', async ({ request }, info) => {
  test.skip(
    info.project.name !== 'mobile' || process.platform !== 'linux',
    'measured once, on Linux',
  );
  test.setTimeout(300_000);
  const rounds = 100,
    rows: string[] = [];
  for (const path of [
    '/en',
    '/en/c/sea',
    '/en/t/quad-bike-safari',
    '/it/faq',
  ]) {
    expect((await request.get(path)).ok()).toBe(true);
    const times: number[] = [],
      cpu0 = webCpu();
    for (let i = 0; i < rounds; i++) {
      const t0 = performance.now();
      const response = await request.get(path);
      await response.body();
      times.push(performance.now() - t0);
      expect(response.ok()).toBe(true);
    }
    const cpu = ((webCpu() - cpu0) * 1000) / rounds;
    times.sort((a, b) => a - b);
    const p = (q: number) => times[Math.floor(times.length * q)]!.toFixed(1);
    rows.push(`| ${path} | ${p(0.5)} | ${p(0.95)} | ${cpu.toFixed(1)} |`);
  }
  console.log(
    [
      `SERVING-COST ${rounds} sequential requests per page after one warm-up`,
      '| Page | p50 ms | p95 ms | Web CPU ms/request |',
      '|---|---|---|---|',
      ...rows,
    ].join('\n'),
  );
});

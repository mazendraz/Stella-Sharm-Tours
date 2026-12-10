import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Static public pages carry a hash-based CSP (server-csp.mjs) that allows
// only Next's data pushes. A <Suspense> around async server content can be
// streamed out of order with React's inline $RC/$RV runtime script, which has
// no hash: the browser blocks it, the section shows late and the console
// reports CSP errors. That happened on the home page in production after
// #57 and depends on timing, so CI's browser test did not see it.
// Client components may still use <Suspense> (useSearchParams bailouts render
// on the client and never stream $RC).
const root = join(__dirname);
function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? files(join(dir, e.name))
      : /\.tsx$/.test(e.name)
        ? [join(dir, e.name)]
        : [],
  );
}

describe('server components and streaming', () => {
  it('no server component wraps content in <Suspense>', () => {
    const offenders = files(root).filter((file) => {
      const code = readFileSync(file, 'utf8');
      const client = /^\s*['"]use client['"]/.test(code);
      return !client && /<Suspense[\s>]/.test(code);
    });
    expect(offenders.map((f) => f.slice(root.length + 1))).toEqual([]);
  });
});

// Compiles the API and worker to plain JavaScript (audit 2026-12 PERF-04), so
// production starts them with `node` instead of compiling TypeScript at
// start-up through tsx. Workspace packages (@stella/*) are TypeScript source
// and are bundled in; every npm dependency stays external and is loaded from
// node_modules as before.
import { existsSync, realpathSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { build } from 'esbuild';

const api = resolve('apps/api');
/** The installed folder of `name` as seen from `dir` (Node's lookup order). */
function packageRoot(name, dir) {
  for (let d = dir; ; d = dirname(d)) {
    const candidate = join(d, 'node_modules', name, 'package.json');
    if (existsSync(candidate)) return realpathSync(dirname(candidate));
    if (dirname(d) === d) return undefined;
  }
}
const unresolved = new Set();

const result = await build({
  entryPoints: {
    server: 'apps/api/src/server.ts',
    worker: 'apps/api/src/worker-main.ts',
  },
  outdir: 'apps/api/dist',
  outExtension: { '.js': '.mjs' },
  bundle: true,
  splitting: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  sourcemap: true,
  metafile: true,
  logLevel: 'warning',
  plugins: [
    {
      name: 'external-npm',
      setup(b) {
        b.onResolve({ filter: /^[^./]/ }, (args) => {
          if (args.path.startsWith('@stella/')) return undefined;
          if (args.path.startsWith('node:')) return { external: true };
          const parts = args.path.split('/');
          const name = args.path.startsWith('@')
            ? parts.slice(0, 2).join('/')
            : parts[0];
          // The bundle runs from apps/api, so each import must find the very
          // same installed copy from there as from the file that imports it.
          const wanted = packageRoot(name, args.resolveDir);
          if (wanted && packageRoot(name, api) !== wanted) unresolved.add(name);
          return { external: true };
        });
      },
    },
  ],
});
if (unresolved.size)
  throw new Error(
    'Add to apps/api dependencies (same version as the workspace package): ' +
      [...unresolved].sort().join(', '),
  );
// Files that locate data next to their own source would read the wrong
// folder once bundled; they must stay out of the runtime bundles.
const located = /migration-service|privacy-draft|migrate\.ts|seed|fixture/;
const bad = Object.keys(result.metafile.inputs).filter((i) => located.test(i));
if (bad.length) throw new Error('Path-sensitive modules bundled: ' + bad);

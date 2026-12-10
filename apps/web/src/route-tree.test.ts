import { readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// Next.js refuses to route anything (every request answers 500, /healthz
// included) when two folders at the same place in the URL tree use different
// names for the same kind of dynamic segment, e.g. `[locale]/[...rest]` next
// to `[locale]/@modal/[...catchAll]`: parallel-route slots (@x), route groups
// ((x)) and interception markers ((.)x) do not add a URL level. `next build`
// does not catch it, so check the tree here.
const appDir = path.resolve(import.meta.dirname, 'app');

/** URL-level segment for a folder name, or null if it adds no level. */
function urlSegment(name: string): string | null {
  if (name.startsWith('@')) return null;
  if (/^\(.*\)$/.test(name)) return null;
  return name.replace(/^(\(\.{1,3}\))+/, '');
}

function dynamicKind(segment: string) {
  if (/^\[\[\.\.\.\w+\]\]$/.test(segment)) return 'optional-catch-all';
  if (/^\[\.\.\.\w+\]$/.test(segment)) return 'catch-all';
  if (/^\[\w+\]$/.test(segment)) return 'dynamic';
  return null;
}

type Conflict = { at: string; kind: string; names: string[] };

export function slugConflicts(root: string): Conflict[] {
  // URL position (with dynamic names normalised) -> kind -> names used there.
  const seen = new Map<string, Map<string, Set<string>>>();
  const walk = (dir: string, url: string[]) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const segment = urlSegment(entry.name);
      let next = url;
      if (segment) {
        const kind = dynamicKind(segment);
        if (kind) {
          const at = '/' + url.join('/');
          const kinds = seen.get(at) ?? new Map<string, Set<string>>();
          seen.set(at, kinds);
          const names = kinds.get(kind) ?? new Set<string>();
          kinds.set(kind, names);
          names.add(segment.replace(/[[\].]/g, ''));
        }
        next = [...url, kind ? `<${kind}>` : segment];
      }
      walk(path.join(dir, entry.name), next);
    }
  };
  walk(root, []);
  const conflicts: Conflict[] = [];
  for (const [at, kinds] of seen)
    for (const [kind, names] of kinds)
      if (names.size > 1)
        conflicts.push({ at, kind, names: [...names].sort() });
  return conflicts;
}

describe('app route tree', () => {
  it('uses one name per dynamic segment at each URL level', () => {
    expect(slugConflicts(appDir)).toEqual([]);
  });

  it('counts slots, groups and interception markers as the same level', () => {
    expect(urlSegment('@modal')).toBeNull();
    expect(urlSegment('(shop)')).toBeNull();
    expect(urlSegment('(.)t')).toBe('t');
    expect(urlSegment('(..)(..)c')).toBe('c');
    expect(dynamicKind('[...rest]')).toBe('catch-all');
    expect(dynamicKind('[[...slug]]')).toBe('optional-catch-all');
    expect(dynamicKind('[slug]')).toBe('dynamic');
  });
});

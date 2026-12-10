import { afterEach, describe, expect, it } from 'vitest';
import {
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  readlink,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { syncPublicMediaLinks } from './public-media-links';

const key = (c: string) => c.repeat(2) + '/' + c.repeat(64);
let root = '';
afterEach(() => rm(root, { recursive: true, force: true }));
async function setup(...keys: string[]) {
  root = await mkdtemp(join(tmpdir(), 'stella-links-'));
  for (const k of keys) {
    await mkdir(join(root, k), { recursive: true });
    await writeFile(join(root, k, '480.jpg'), k);
  }
}
const linked = async (k: string) => {
  try {
    return (await lstat(join(root, 'public', k))).isSymbolicLink();
  } catch {
    return false;
  }
};

describe('published media links (audit 2026-12 PERF-03)', () => {
  it('links exactly the allowed renditions, relative to the media root', async () => {
    await setup(key('a'), key('b'));
    expect(await syncPublicMediaLinks(root, new Set([key('a')]))).toEqual({
      added: 1,
      removed: 0,
      published: 1,
    });
    expect(await readlink(join(root, 'public', key('a')))).toBe(
      join('..', '..', key('a')),
    );
    expect(
      await readFile(join(root, 'public', key('a'), '480.jpg'), 'utf8'),
    ).toBe(key('a'));
    expect(await linked(key('b'))).toBe(false);
  });
  it('removes the link when rights are withdrawn, and is idempotent', async () => {
    await setup(key('a'), key('b'));
    await syncPublicMediaLinks(root, new Set([key('a'), key('b')]));
    expect(await syncPublicMediaLinks(root, new Set([key('b')]))).toMatchObject(
      {
        added: 0,
        removed: 1,
      },
    );
    expect(await linked(key('a'))).toBe(false);
    expect(await syncPublicMediaLinks(root, new Set([key('b')]))).toMatchObject(
      {
        added: 0,
        removed: 0,
      },
    );
  });
  it('skips renditions not on disk yet and never touches real files', async () => {
    await setup(key('c'));
    await mkdir(join(root, 'public', 'dd'), { recursive: true });
    await writeFile(join(root, 'public', 'dd', 'd'.repeat(64)), 'not a link');
    expect(
      await syncPublicMediaLinks(root, new Set([key('c'), key('e')])),
    ).toMatchObject({ added: 1 });
    expect(await linked(key('e'))).toBe(false);
    expect(await readFile(join(root, 'public', key('d')), 'utf8')).toBe(
      'not a link',
    );
  });
});

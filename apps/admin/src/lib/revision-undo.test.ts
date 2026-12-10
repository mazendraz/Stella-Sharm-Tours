import { describe, expect, it } from 'vitest';
import { restorePendingRevisions } from './revision-undo';

describe('restorePendingRevisions', () => {
  it('retries only pending revisions in the original restore order', async () => {
    const failed = new Error('Temporarily unavailable');
    const attempted: string[] = [];
    const first = await restorePendingRevisions(['3', '2', '1'], async (id) => {
      attempted.push(id);
      if (id === '2') throw failed;
      return true;
    });
    expect(first).toEqual({ pending: ['2', '1'], error: failed });

    const retried = await restorePendingRevisions(first.pending, async (id) => {
      attempted.push(id);
      return true;
    });
    expect(retried).toEqual({ pending: [] });
    expect(attempted).toEqual(['3', '2', '2', '1']);
  });

  it('pauses at the first unconfirmed reversal', async () => {
    const attempted: string[] = [];
    const result = await restorePendingRevisions(
      ['3', '2', '1'],
      async (id) => {
        attempted.push(id);
        return id !== '2';
      },
    );
    expect(result).toEqual({ pending: ['2', '1'] });
    expect(attempted).toEqual(['3', '2']);
  });
});

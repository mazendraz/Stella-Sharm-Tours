/**
 * Restores revisions one at a time, in the order given (newest first).
 * Stops at the first restore that fails or is not confirmed, and returns the
 * revisions still waiting so an Undo retry never repeats a finished restore.
 */
export async function restorePendingRevisions(
  ids: readonly string[],
  restore: (id: string) => Promise<boolean>,
): Promise<{ pending: string[]; error?: unknown }> {
  for (const [index, id] of ids.entries()) {
    try {
      if (!(await restore(id))) return { pending: ids.slice(index) };
    } catch (error) {
      return { pending: ids.slice(index), error };
    }
  }
  return { pending: [] };
}

export function movePackageDay<T extends { dayIndex: number }>(
  parts: T[],
  from: number,
  to: number,
): T[] {
  return parts.map((part) =>
    part.dayIndex === from
      ? { ...part, dayIndex: to }
      : part.dayIndex === to
        ? { ...part, dayIndex: from }
        : part,
  );
}

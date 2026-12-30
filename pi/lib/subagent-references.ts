export type BusinessRef = { type: string; id: string };

// Metadata is never a grant, an execution owner or part of the model prompt.
export function references(input: readonly BusinessRef[] = []): BusinessRef[] {
  if (!Array.isArray(input) || input.length > 64) throw Error("Invalid execution references");
  const result: BusinessRef[] = [];
  for (const ref of input) {
    if (
      !ref ||
      typeof ref.type !== "string" ||
      !/^[a-z][a-z0-9_.-]{0,63}$/.test(ref.type) ||
      typeof ref.id !== "string" ||
      !ref.id.trim() ||
      ref.id.length > 512 ||
      /[\x00-\x1f]/.test(ref.id)
    )
      throw Error("Invalid execution reference");
    if (!result.some((x) => x.type === ref.type && x.id === ref.id)) result.push({ type: ref.type, id: ref.id });
  }
  return result;
}
export function matches(items: readonly BusinessRef[] | undefined, filter: readonly BusinessRef[]) {
  return filter.every((ref) => items?.some((x) => x.type === ref.type && x.id === ref.id));
}

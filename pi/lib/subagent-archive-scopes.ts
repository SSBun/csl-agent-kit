import type { sessionStore } from "./subagent-store.ts";
type Archive = NonNullable<ReturnType<typeof sessionStore>>;

// One lock and one atomic archive. A scoped save replaces only that consumer's slice.
export function archiveScopes(store?: Archive, onBusiness?: (key: string, communication: unknown) => void) {
  if (!store) return (_?: string, _observed?: boolean) => undefined;
  type Payload = { consumers?: Record<string, { observed?: boolean; communication?: unknown }> };
  let partitions: Payload["consumers"];
  const select = (data: Payload | undefined, key?: string) => {
    if (!data) return;
    if (key) return Object.hasOwn(data.consumers ?? {}, key) ? data.consumers![key] : undefined;
    const { consumers, ...main } = data;
    return main;
  };
  // The writer checks the on-disk version. Do not read the whole archive on each main update.
  return (key?: string, observed = false): Archive => ({
    ...store,
    close: () => {
      if (!key) store.close?.();
    },
    load() {
      if (key) return structuredClone(select({ consumers: partitions }, key));
      const data = store.load() as Payload | undefined;
      partitions = data?.consumers;
      for (const [name, scope] of Object.entries(partitions ?? {})) {
        if (scope.observed === true) onBusiness?.(name, scope.communication);
      }
      return select(data);
    },
    current: () => select(store.current(), key),
    save(data) {
      if (!key) return store.save(partitions ? { ...data, consumers: partitions } : data);
      const main = store.current() ?? { runs: [], conversations: [], communication: [] };
      const next = { ...partitions, [key]: { ...structuredClone(data), observed } };
      store.save({ ...main, consumers: next });
      partitions = next;
    },
  });
}

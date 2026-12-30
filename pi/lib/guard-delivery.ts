// Staged under pi/lib in an isolated candidate only. A session-local capability
// prevents an arbitrary custom message from claiming a Mission identity.
const key = Symbol.for("csl.guard.pending-deliveries.v2");
const active: Map<string, string> = ((globalThis as any)[key] ??= new Map<
  string,
  string
>());
export function reserve(details: any) {
  if (
    !details?.parent ||
    !details.attempt ||
    !details.mission ||
    !Number.isSafeInteger(details.run) ||
    !details.task ||
    active.has(details.parent)
  )
    throw Error("Invalid reservation");
  const key = JSON.stringify(details);
  active.set(details.parent, key);
  return () => {
    if (active.get(details.parent) === key) active.delete(details.parent);
  };
}
export function guardDelivery(message: any) {
  const d = message?.details;
  if (
    message?.customType !== "guard-mission" ||
    !d?.parent ||
    active.get(d.parent) !== JSON.stringify(d)
  )
    return;
  return {
    sessionId: d.parent,
    missionId: d.mission,
    taskId: d.task,
    attemptId: d.attempt,
    runId: d.run,
  };
}

const positive = (n) => Number.isSafeInteger(n) && n > 0;
const text = (s) => typeof s === "string" && s.trim().length > 0;
export function composition(input) {
  const c = structuredClone(input);
  const { schedule: s, objective: o } = c;
  if (!text(c.instructions) || (!s && !o) || !positive(c.budget ?? 3))
    throw Error("Invalid mission");
  if (
    s &&
    ((s.cron !== undefined
      ? s.interval !== undefined || s.cadence !== undefined
      : !positive(s.interval) || !["rate", "delay"].includes(s.cadence)) ||
      !["skip", "coalesce"].includes(s.missed) ||
      !["run", "check"].includes(s.trigger))
  )
    throw Error("Invalid schedule");
  if (
    o &&
    (!["mission", "run"].includes(o.scope) ||
      !Array.isArray(o.criteria) ||
      !o.criteria.length ||
      !o.criteria.every(text))
  )
    throw Error("Invalid objective");
  if (c.deadline !== undefined && !positive(c.deadline))
    throw Error("Invalid deadline");
  if (s?.trigger === "run") {
    if (c.taskId !== undefined || (c.limit !== undefined && !positive(c.limit)))
      throw Error("Invalid repeat");
  } else if (
    !text(c.taskId) ||
    o?.scope !== "mission" ||
    c.limit !== undefined ||
    (s && !c.deadline)
  )
    throw Error("Invalid continuous goal");
  return c;
}

// The five recipes compile to one policy. No mode-specific runtime or lifecycle.
export function policy(m, now) {
  const c = m.config,
    repeat = c.schedule?.trigger === "run";
  return {
    checkOnly: c.schedule?.trigger === "check",
    parent: m.parent,
    origin: `${m.id}/${m.run}`,
    bound: c.taskId,
    repeat,
    objective: c.objective,
    expired: now >= c.deadline,
    due: now >= m.due,
    expectTask: m.expectTask,
    stalls: m.stalls,
    budget: c.budget ?? 3,
    progress: m.progress,
    recover: m.recover,
  };
}

export class Evaluator {
  constructor(assess) {
    this.assess = assess;
  }
  gate(p, f) {
    if (f.uncertain) return "unknown";
    if (f.interrupted) return "pause";
    if (f.parent !== p.parent || f.authorized !== true) return "deny";
    if (p.expired) return "expired";
    if (f.idle === true && !f.active && f.needsOwner) return 'pause';
    if (f.idle !== true || f.pendingResults || f.active || f.waiting)
      return "wait";
    const t = f.task;
    if (!t)
      return p.expectTask
        ? "unknown"
        : p.bound
          ? "deny"
          : p.due
            ? "ready"
            : "wait";
    if (p.repeat && !p.due && !p.expectTask) return "wait";
    if (p.bound ? t.id !== p.bound : t.origin !== p.origin) return "deny";
    if (f.focus !== t.id) return "wait";
    if (
      !t.id ||
      !Number.isSafeInteger(t.version) ||
      !Number.isSafeInteger(t.progressSeq) ||
      t.progressSeq < 0 ||
      t.version < 1 ||
      (Array.isArray(t.stale) ? t.stale.length : t.stale) ||
      (t.held && !t.ready) ||
      !["in_progress", "in_review", "completed", "cancelled"].includes(t.status)
    )
      return "deny";
    if (p.objective && (!t.reviewRequired || t.status === "cancelled"))
      return "deny";
    if (p.checkOnly && !p.due && t.status === "in_progress" && !p.recover)
      return "wait";
    if (t.status === "in_review") return "wait";
    return "ready";
  }
  async evaluate(p, f) {
    const gate = this.gate(p, f);
    if (gate !== "ready") return { action: gate };
    const t = f.task,
      closed = ["completed", "cancelled"].includes(t?.status);
    const advance = (t?.progressSeq ?? 0) > p.progress;
    let gaps = [];
    if (
      p.objective &&
      (closed || (!t && p.objective.scope === "mission") || t?.progressSeq > 0)
    ) {
      const { criteria, scope } = p.objective;
      const evidence =
        scope === "mission" && p.repeat ? f.missionEvidence : t?.evidence;
      let results;
      try {
        results = await this.assess(
          structuredClone({ criteria, evidence, scope, final: closed }),
        );
      } catch {
        return { action: "assessment-failed" };
      }
      if (
        !Array.isArray(results) ||
        results.length !== criteria.length ||
        criteria.some(
          (_, i) => !["met", "missing", "blocked"].includes(results[i]),
        )
      )
        return { action: "assessment-failed" };
      if (results.includes("blocked")) return { action: "deny" };
      gaps = criteria.filter((_, i) => results[i] !== "met");
      if (!gaps.length && scope === "mission" && (closed || !t))
        return { action: "achieved", closed };
    }
    if (closed && p.repeat && (p.objective?.scope !== "run" || !gaps.length))
      return { action: "close", result: t.status };
    if (!advance && p.stalls >= p.budget) return { action: "stalled" };
    const action = closed
      ? "repair"
      : !t
        ? "dispatch"
        : p.recover
          ? "recover"
          : "continue";
    return { action, gaps, advance };
  }
}

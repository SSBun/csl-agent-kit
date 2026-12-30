import { randomUUID } from "node:crypto";
import { composition, policy } from "./composition.mjs";
const ended = (m) => ["completed", "stopped"].includes(m.status);
export class GuardRuntime {
  #working = false;
  #unsubscribe;
  #dirty = false;
  #epoch = 0;
  constructor({
    observer,
    scheduler,
    evaluator,
    messenger,
    store,
    onChange,
    onError = console.error,
  }) {
    Object.assign(this, {
      observer,
      scheduler,
      evaluator,
      messenger,
      store,
      onChange,
      onError,
    });
  }
  current() {
    return this.store.current();
  }
  #append(revision, event, record) {
    const saved = this.store.append(revision, event, record);
    // A display failure must not turn a committed transition into a failed one.
    try {
      this.onChange?.(saved);
    } catch (error) {
      this.onError(error);
    }
    return saved;
  }
  #save(m, event, patch) {
    return this.#append(m.revision, event, { ...m, ...patch });
  }
  create(input) {
    const old = this.current();
    if (old && !ended(old)) throw Error("Occupied");
    const config = composition(input),
      now = this.scheduler.now();
    const m = this.#append(old?.revision ?? 0, "created", {
      parent: this.store.parent,
      id: randomUUID(),
      config,
      status: "pending",
      run: 1,
      closed: 0,
      progress: 0,
      stalls: 0,
      due: this.scheduler.first(config.schedule, now),
    });
    this.#wake();
    return m;
  }
  control({ id, revision }, action, proof) {
    const m = this.current();
    if (!m || m.id !== id || m.revision !== revision || ended(m))
      throw Error("Inactive");
    let patch;
    if (action === "update") {
      if (
        m.status !== "paused" ||
        m.unknown ||
        m.attempt ||
        !proof ||
        !Object.keys(proof).length ||
        Object.keys(proof).some(
          (k) => !["budget", "deadline", "limit", "schedule"].includes(k),
        )
      )
        throw Error("Unsafe update");
      const config = composition({ ...m.config, ...proof });
      if (
        config.schedule?.trigger !== m.config.schedule?.trigger ||
        (config.limit !== undefined && config.limit <= m.closed)
      )
        throw Error("Cannot replace mission commitments");
      const due = proof.schedule
        ? this.scheduler.first(config.schedule)
        : m.due;
      patch = { config, due };
    } else if (action === "stop" || action === "pause") {
      const unknown = !!(
        m.status === "running" ||
        m.unknown ||
        (m.expectTask && !this.observer.capture(m).facts.task)
      );
      patch = {
        status: unknown ? "blocked" : action === "stop" ? "stopped" : "paused",
        unknown,
        stopRequested: m.stopRequested || action === "stop",
      };
    } else if (
      action === "reconcile" &&
      m.unknown &&
      proof?.attempt === (m.attempt?.attempt ?? null) &&
      proof.evidence?.trim()
    ) {
      const f = this.observer.capture(m).facts;
      if (
        f.parent !== m.parent ||
        f.uncertain ||
        !f.idle ||
        f.interrupted ||
        f.active ||
        f.pendingResults ||
        f.waiting ||
        !["applied", "not-applied"].includes(proof.effect) ||
        (!m.stopRequested &&
          proof.effect === "applied" &&
          (!f.task ||
            f.task.status !== "completed" ||
            (m.config.taskId
              ? f.task.id !== m.config.taskId
              : f.task.origin !== `${m.id}/${m.run}`)))
      )
        throw Error("Not verified");
      patch = {
        status: m.stopRequested ? "stopped" : "paused",
        unknown: false,
        expectTask: !m.stopRequested && proof.effect === "applied",
        attempt: null,
        proof: proof.evidence,
      };
    } else if (
      action === "resume" &&
      !m.unknown &&
      ["paused", "blocked"].includes(m.status)
    )
      patch = {
        status: "pending",
        reason: undefined,
        stalls: 0,
        recover: true,
      };
    else throw Error("Unsafe transition");
    const next = this.#save(m, action, patch);
    this.#wake();
    return next;
  }
  restore() {
    const m = this.current();
    if (m?.status === "running")
      this.#save(m, "interrupted", { status: "blocked", unknown: true });
  }
  start() {
    if (this.#unsubscribe) throw Error("Already watching");
    const epoch = this.#epoch;
    const detach = this.observer.watch(() => {
      if (epoch === this.#epoch) this.#wake();
    });
    this.#unsubscribe = detach;
    this.#wake();
    return () => {
      if (epoch !== this.#epoch) return;
      this.#epoch++;
      this.#unsubscribe = null;
      this.scheduler.cancel();
      detach();
    };
  }
  #wake() {
    if (this.#unsubscribe)
      queueMicrotask(() => {
        if (this.#unsubscribe) this.check().catch(this.onError);
      });
  }
  async check() {
    if (this.#working) {
      this.#dirty = true;
      return;
    }
    this.#working = true;
    try {
      await this.#process(this.#epoch);
    } finally {
      this.#working = false;
      if (this.#unsubscribe) {
        const m = this.current();
        this.scheduler.cancel();
        if (m?.status === "pending") {
          const now = this.scheduler.now();
          const at = Math.min(
            m.config.deadline ?? Infinity,
            this.#dirty ? now + 1 : m.due > now ? m.due : now + 1000,
          );
          this.scheduler.arm(at, () => this.#wake());
        }
      }
      this.#dirty = false;
    }
  }
  async #process(epoch) {
    const m = this.current();
    if (m?.status !== "pending") return;
    const snapshot = this.observer.capture(m),
      { facts, key } = snapshot;
    const decision = await this.evaluator.evaluate(
      policy(m, this.scheduler.now()),
      facts,
    );
    if (
      epoch !== this.#epoch ||
      m.revision !== this.current().revision ||
      this.observer.capture(m).key !== key
    )
      return;
    const save = (event, patch) => this.#save(m, event, patch);
    const { action } = decision,
      now = this.scheduler.now();
    if (action === "wait" && !(now >= m.config.deadline)) return;
    if (
      ["deny", "unknown", "pause", "stalled", "assessment-failed"].includes(
        action,
      )
    )
      return save(action, {
        status: action === "pause" ? "paused" : "blocked",
        unknown: action === "unknown",
        reason: action,
      });
    if (now >= m.config.deadline)
      return save("expired", { status: "stopped", reason: "deadline" });
    if (action === "achieved")
      return save(action, {
        status: "completed",
        reason: action,
        closed: m.closed + Number(decision.closed),
        attempt: null,
        expectTask: false,
      });
    if (action === "close") {
      const closed = m.closed + 1;
      if (closed === m.config.limit)
        return save(decision.result, {
          status: "completed",
          reason: "limit",
          attempt: null,
          closed,
          expectTask: false,
        });
      return save(decision.result, {
        closed,
        run: m.run + 1,
        attempt: null,
        due: this.scheduler.next(m.due, m.config.schedule, now),
        expectTask: false,
        stalls: 0,
        progress: 0,
        recover: false,
      });
    }
    if (!["continue", "recover", "dispatch", "repair"].includes(action))
      throw Error("Invalid decision");
    const attempt = {
      parent: m.parent,
      mission: m.id,
      run: m.run,
      attempt: randomUUID(),
      action,
      task: facts.task?.id ?? `mission-${m.id}-${m.run}`,
      version: facts.task?.version,
    };
    const active = save("reserved", {
      status: "running",
      attempt,
      gaps: decision.gaps,
    });
    const admit = () =>
      epoch === this.#epoch &&
      this.current().revision === active.revision &&
      !(this.scheduler.now() >= m.config.deadline) &&
      this.observer.capture(m).key === key;
    const result = await this.messenger.notify(
      attempt,
      m.config.instructions,
      decision.gaps,
      admit,
    );
    if (epoch !== this.#epoch || this.current().revision !== active.revision)
      return;
    if (result === "unknown")
      return this.#save(active, result, { status: "blocked", unknown: true });
    this.#dirty = true;
    const expectTask =
      m.config.schedule?.trigger === "run" &&
      (action === "dispatch" ? result === "settled" : !!facts.task);
    const due =
      m.config.schedule?.trigger === "check"
        ? this.scheduler.next(m.due, m.config.schedule)
        : m.due;
    return this.#save(active, result, {
      due,
      status: result === "aborted-safe" ? "paused" : "pending",
      expectTask,
      attempt: expectTask ? attempt : null,
      stalls: decision.advance ? 1 : m.stalls + 1,
      progress: facts.task?.progressSeq ?? 0,
      recover: false,
    });
  }
}

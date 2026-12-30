import { calendar } from "./calendar.mjs";
export class Scheduler {
  #timer;
  constructor(clock = Date.now) {
    this.now = clock;
  }
  cancel() {
    clearTimeout(this.#timer);
    this.#timer = undefined;
  }
  arm(at, wake) {
    this.cancel();
    if (!Number.isSafeInteger(at)) throw Error("Invalid time");
    this.#timer = setTimeout(
      () => {
        if (this.now() < at) return this.arm(at, wake);
        wake({ source: "time", at });
      },
      Math.min(2147483647, Math.max(0, at - this.now())),
    );
  }
  first(schedule, now = this.now()) {
    if (schedule?.cron !== undefined) return calendar(schedule)(now);
    return now;
  }
  next(previous, schedule, now = this.now()) {
    const { interval, cadence, missed } = schedule;
    if (schedule.cron !== undefined) {
      const occurrence = calendar(schedule);
      if (now <= previous) return occurrence(previous);
      if (missed === "skip") return occurrence(now - 1);
      const latest = occurrence(now + 1, -1);
      return latest > previous ? latest : occurrence(previous);
    }
    if (cadence === "delay") return now + interval;
    const due = previous + interval;
    if (due >= now) return due;
    const slots = (now - due) / interval;
    return (
      due +
      interval * (missed === "skip" ? Math.ceil(slots) : Math.floor(slots))
    );
  }
}

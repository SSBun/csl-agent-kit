import { createHash } from "node:crypto";

// Sources supply facts limited to the requested parent, run and Task.
export class Observer {
  constructor({ read, subscribe }) {
    this.read = read;
    this.subscribe = subscribe;
  }
  watch(wake) {
    return this.subscribe((event) =>
      wake({ source: "execution", type: event.type }),
    );
  }
  capture({ parent, id, run, config }) {
    const facts = structuredClone(
      this.read({ parent, mission: id, run, taskId: config.taskId }),
    );
    const key = createHash("sha256")
      .update(JSON.stringify(facts))
      .digest("hex");
    return { facts, key };
  }
}

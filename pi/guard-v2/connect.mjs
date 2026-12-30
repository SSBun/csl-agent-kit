import { Observer } from "./observer.mjs";
import { Scheduler } from "./scheduler.mjs";
import { Evaluator } from "./evaluator.mjs";
import { MissionStore } from "./mission-store.mjs";
import { Messenger } from "./messenger.mjs";
import { GuardRuntime } from "./runtime.mjs";
export function connect(host) {
  return new GuardRuntime({
    observer: new Observer(host),
    scheduler: new Scheduler(host.clock),
    evaluator: new Evaluator(host.assess),
    messenger: new Messenger(host.send),
    store: new MissionStore(host.file, host.parent),
    onChange: host.onChange,
    onError: host.onError,
  });
}

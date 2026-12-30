import {SubagentRuntime as Runtime} from '../../pi/lib/subagent-runtime.ts';
import {builtins} from '../../pi/lib/subagent-registry.ts';
// Match the Pi extension's composition. The bare runtime starts empty.
export class SubagentRuntime extends Runtime {
  constructor(observer, host, store, registry = builtins) { super(observer, host, store, registry); }
}

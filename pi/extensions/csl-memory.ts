import { createRequire } from "node:module";
import { join } from "node:path";
import { bindFooterStatus } from "../lib/guard-status.ts";
import { reviewMemory } from "../lib/memory-permission.ts";
import { getAgentDir, getPackageDir, VERSION, type ExtensionAPI, type ExtensionContext } from "@earendil-works/pi-coding-agent";

const require = createRequire(import.meta.url);

export default function memoryFormation(pi: ExtensionAPI) {
  // Native require caches these modules across Pi extension reloads.
  for (const file of ["../../bin/memory/formation/bridge.js", "../../bin/memory/panel-status.js"]) {
    delete require.cache[require.resolve(file)];
  }
  let label = "", reviewing = false;
  let current: ExtensionContext | undefined;
  let release: (() => void) | undefined;
  async function open() {
    const ctx = current;
    if (!ctx || reviewing) return;
    reviewing = true;
    try { await reviewMemory(ctx, () => current === ctx); }
    finally { reviewing = false; }
  }
  pi.registerCommand("memory-review", { description: "Inspect memory activity and proposals", handler: open });
  pi.on("session_start", (_event, ctx) => {
    release?.();
    label = "";
    current = ctx.hasUI && ctx.mode === "tui" ? ctx : undefined;
    if (current) ctx.ui.setWidget("csl-memory-status", tui => {
      release?.();
      const dispose = bindFooterStatus(tui, () => label, () => { void open(); });
      release = dispose;
      return { render: () => [], invalidate() {}, dispose };
    }, { placement: "belowEditor" });
  });
  pi.on("session_shutdown", () => {
    release?.();
    release = undefined;
    current?.ui.setWidget("csl-memory-status", undefined, { placement: "belowEditor" });
    current = undefined;
  });
  const { bind } = require("../../bin/memory/formation/bridge.js");
  bind(pi, { defaults: true, agentDir: getAgentDir(), sdkEntry: join(getPackageDir(), "dist/index.js"), version: VERSION },
    undefined, (text?: string) => { label = text ?? ""; });
}

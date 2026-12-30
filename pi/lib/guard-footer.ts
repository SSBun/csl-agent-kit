import type { ExtensionContext } from "@earendil-works/pi-coding-agent";
import { bindFooterStatus } from "./footer-status.ts";

type Mission = {
  status: "pending" | "running" | "paused" | "blocked" | "completed" | "stopped";
  config: {
    schedule?: { trigger: "run" | "check"; timeZone?: string };
    objective?: unknown;
    limit?: number;
  };
  closed: number;
  run: number;
  due: number;
};

const states = {
  pending: ["Pending", "accent"],
  running: ["Running", "success"],
  paused: ["Paused", "warning"],
  blocked: ["Blocked", "error"],
  completed: ["Done", "success"],
  stopped: ["Stopped", "muted"],
} as const;

function guardDue(m: Mission) {
  if (!m.config.schedule || m.status !== "pending" || !Number.isFinite(m.due) || m.due <= Date.now()) return "";
  const timeZone = m.config.schedule.timeZone;
  const options: Intl.DateTimeFormatOptions = {
    month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  };
  // Interval schedules may carry an unused timezone. Fall back to local time.
  let format: Intl.DateTimeFormat;
  try {
    format = new Intl.DateTimeFormat("en-US", { ...options, timeZone });
  } catch {
    format = new Intl.DateTimeFormat("en-US", options);
  }
  return format.format(m.due).replace(",", "");
}

export function guardLabel(theme: ExtensionContext["ui"]["theme"], m?: Mission) {
  if (!m) return theme.fg("muted", "🛡 Guard");
  const { schedule, objective, limit } = m.config;
  const mode = !schedule ? "Goal" : objective ? "Hybrid" : "Loop";
  const [state, color] = states[m.status];
  const parts = [`🛡 ${mode}`, m.status === "pending" && !schedule ? "Watching" : state];
  if (schedule?.trigger === "run") {
    const count = m.status === "running" ? m.run : m.closed;
    parts.push(limit ? `${count}/${limit}` : `#${count}`);
  }
  const due = guardDue(m);
  if (due) parts.push(due);
  return theme.fg(color, parts.join(" "));
}

export function mountGuardFooter(ctx: ExtensionContext, open: () => void) {
  const key = "!csl-guard";
  const widget = "csl-guard-status";
  let label = "";
  let release: (() => void) | undefined;
  ctx.ui.setWidget(widget, (tui) => {
    release?.();
    const dispose = bindFooterStatus(tui, () => label, open);
    release = dispose;
    return { render: () => [], invalidate() {}, dispose };
  }, { placement: "belowEditor" });
  return {
    update(m?: Mission) {
      label = guardLabel(ctx.ui.theme, m);
      ctx.ui.setStatus(key, label);
    },
    dispose() {
      release?.();
      ctx.ui.setWidget(widget, undefined, { placement: "belowEditor" });
      ctx.ui.setStatus(key, undefined);
    },
  };
}

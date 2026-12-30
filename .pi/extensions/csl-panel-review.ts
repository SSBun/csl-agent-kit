import type { ExtensionAPI, Theme } from "@earendil-works/pi-coding-agent";
import { matchesKey, truncateToWidth, visibleWidth, wrapTextWithAnsi } from "@earendil-works/pi-tui";

// Design fixtures only. Each row describes one interaction, not one scheduled run.
type Round = {
  tone: "accent" | "warning" | "success";
  time: string;
  run?: number;
  trigger: string;
  decision: string;
  summary: string;
  instruction?: string;
  outcome: string;
  duration: string;
};

type Sample = {
  mode: string;
  name: string;
  plan: string;
  status: string;
  progress: [number, number, string];
  next: string;
  rounds: Round[];
};

const samples: Sample[] = [
  {
    mode: "Goal", name: "Release readiness", status: "Achieved",
    plan: "Watch the release checklist until export, documentation and verification all pass.",
    progress: [3, 3, "criteria met"], next: "Supervision complete. No further dispatch.",
    rounds: [
      { tone: "accent", time: "09:00:00", trigger: "Mission created", decision: "Continue", summary: "Release checklist opened",
        instruction: "Prepare the export and document the output format.", outcome: "Dispatch acknowledged. Export ready for assessment.", duration: "6m 18s" },
      { tone: "warning", time: "09:06:18", trigger: "Observer · turn settled", decision: "Continue", summary: "1/3 met · documentation missing",
        instruction: "Add the format guide and verify the sample output.", outcome: "Documentation added. Verification evidence pending.", duration: "4m 12s" },
      { tone: "warning", time: "09:10:30", trigger: "Observer · task completed", decision: "Repair", summary: "2/3 met · verification incomplete",
        instruction: "Reopen the task and attach the missing export verification results.", outcome: "Repair acknowledged. New evidence submitted.", duration: "2m 05s" },
      { tone: "success", time: "09:12:35", trigger: "Observer · evidence updated", decision: "Complete", summary: "3/3 met · final assessment passed",
        outcome: "All three criteria passed. Guard closed the mission without another dispatch.", duration: "8s" },
    ],
  },
  {
    mode: "Loop", name: "Daily engagement report", status: "Running",
    plan: "Every day at 10:00 Asia/Shanghai · Skip missed days · Stop after 5 closed runs.",
    progress: [2, 5, "runs closed"], next: "Wait for the follow-up to finish. Run 03 stays open.",
    rounds: [
      { tone: "success", run: 1, time: "Jan 01 10:00", trigger: "Scheduled · day 1", decision: "Dispatch", summary: "Daily report delivered",
        instruction: "Process the first batch and report the totals.", outcome: "Run 01 closed. Report delivered.", duration: "18m 32s" },
      { tone: "success", run: 2, time: "Jan 02 10:00", trigger: "Scheduled · day 2", decision: "Dispatch", summary: "Daily report delivered",
        instruction: "Process the next batch and report the totals.", outcome: "Run 02 closed. Report delivered.", duration: "21m 15s" },
      { tone: "warning", run: 3, time: "Jan 03 10:00", trigger: "Scheduled · day 3", decision: "Dispatch", summary: "Batch processed · report missing",
        instruction: "Process the third batch and report the totals.", outcome: "Batch complete. Run 03 remains open because the report is missing.", duration: "12m 08s" },
      { tone: "accent", run: 3, time: "Jan 03 10:13", trigger: "Observer · incomplete run", decision: "Continue", summary: "Waiting for the missing report",
        instruction: "Finish the report for run 03 using the existing batch results. Do not process a new batch.", outcome: "Instruction received. Waiting for settlement.", duration: "In progress" },
    ],
  },
];

const number = (value: number) => String(value).padStart(2, "0");

function preview(theme: Theme, rows: () => number, redraw: () => void, close: () => void, initial: number) {
  let sample = initial, selected = 0, detail = false, scroll = 0, maxScroll = 0, capacity = 1;
  let first = 0, pageSize = 1;
  const accent = (s: string) => theme.fg("accent", theme.bold(s));
  const dim = (s: string) => theme.fg("muted", s);
  return {
    capturesViewportInput: true,
    invalidate() {},
    handleInput(key: string) {
      if (matchesKey(key, "q") || (matchesKey(key, "escape") && !detail)) return close();
      if (matchesKey(key, "tab") || matchesKey(key, "shift+tab")) {
        sample = 1 - sample;
        first = selected = scroll = 0;
        detail = false;
      } else if (matchesKey(key, "enter") || matchesKey(key, "escape")) {
        detail = !detail;
        scroll = 0;
      } else {
        const limit = detail ? maxScroll : samples[sample].rounds.length - 1;
        const pos = detail ? scroll : selected;
        const jump = detail ? capacity : pageSize;
        const next = matchesKey(key, "up") ? pos - 1 : matchesKey(key, "down") ? pos + 1 :
          matchesKey(key, "pageUp") ? pos - jump : matchesKey(key, "pageDown") ? pos + jump :
          matchesKey(key, "home") ? 0 : matchesKey(key, "end") ? limit : undefined;
        if (next === undefined) return;
        const bounded = Math.max(0, Math.min(limit, next));
        if (detail) scroll = bounded;
        else selected = bounded;
      }
      redraw();
    },
    render(width: number) {
      const height = Math.min(34, Math.floor(rows() * 0.85));
      if (height < 15 || width < 44) return [truncateToWidth("Mock · Enlarge terminal · Esc", width)];
      const w = width - 6;
      const m = samples[sample], count = m.rounds.length;
      const [done, total, unit] = m.progress;
      const split = (left: string, right: string) => {
        const room = w - visibleWidth(right) - 1;
        return truncateToWidth(left, room, "…", true) + " " + right;
      };
      const rule = dim("─".repeat(w));
      const state = theme.fg(done === total ? "success" : "accent", `● ${m.status}`);
      const bar = w >= 60 ? accent("━".repeat(Math.round(15 * done / total))) + dim("━".repeat(15 - Math.round(15 * done / total))) + "  " : "";
      const compact = height < 20;
      const top = [
        split(accent("GUARD") + dim("  /  Activity"), theme.fg("warning", `MOCK · ${m.mode}`)),
        rule,
        split(theme.bold(m.name), state),
        ...(compact ? [truncateToWidth(m.plan, w)] : wrapTextWithAnsi(m.plan, w)),
        split(`${bar}${done}/${total} ${unit}`, accent(`${count} rounds`)),
        ...(compact ? [] : wrapTextWithAnsi(`Next · ${m.next}`, w).map(dim)),
        rule,
      ];
      const body: string[] = [];
      const chosen = m.rounds[count - selected - 1];
      const label = (r: Round, index: number) => `#${number(index)}${r.run ? `  Run ${number(r.run)}` : ""}`;
      top.push(split(accent(detail ? `Round ${label(chosen, count - selected)}` : "Rounds"), dim(detail ? chosen.time : "Newest first")));
      if (top.length > height - 5) top.splice(1, 1);
      capacity = Math.max(1, height - top.length - 4);
      if (detail) {
        const field = (title: string, value: string) => {
          body.push(accent(title), ...wrapTextWithAnsi(value, w), "");
        };
        field("Trigger", chosen.trigger);
        field("Decision", `${chosen.decision} · ${chosen.summary}`);
        field("Instruction", chosen.instruction ?? "No dispatch in this round.");
        field("Outcome", chosen.outcome);
        field("Duration", chosen.duration);
        maxScroll = Math.max(0, body.length - 1 - capacity);
        scroll = Math.min(scroll, maxScroll);
      } else {
        const inner = w - 4;
        const blocks = [...m.rounds].reverse().map((r, i) => {
          const active = i === selected;
          const stripe = theme.fg(r.tone, "▌");
          const title = `${label(r, count - i)}  ${r.decision}`;
          const time = inner >= 54 ? `${r.time} · ${r.duration}` : r.time;
          const heading = split((active ? accent("› ") : "  ") + stripe + " " +
            (active ? theme.bold(title) : title), dim(time));
          const prefix = `  ${stripe} `;
          const text = wrapTextWithAnsi(r.instruction ?? r.trigger, inner);
          const limit = Math.max(1, capacity - 2);
          const content = text.length > limit ? [...text.slice(0, limit - 1),
            truncateToWidth(text.slice(limit - 1).join(" "), inner, "…")] : text;
          return [heading, ...content.map(line => prefix + line),
            prefix + theme.fg(r.tone, truncateToWidth(r.summary, inner, "…"))];
        });
        first = Math.min(first, selected);
        const size = (from: number, to: number) => blocks.slice(from, to + 1)
          .reduce((sum, block) => sum + block.length + 1, -1);
        while (first < selected && size(first, selected) > capacity) first++;
        while (first > 0 && size(first - 1, count - 1) <= capacity) first--;
        pageSize = 0;
        for (const block of blocks.slice(first)) {
          if (body.length && body.length + 1 + block.length > capacity) break;
          if (body.length) body.push("");
          body.push(...block);
          pageSize++;
        }
      }
      const lines = [...top, ...body.slice(scroll, scroll + capacity)];
      while (lines.length < height - 4) lines.push("");
      const help = detail ? "↑↓ Scroll   Esc Back   Q Close" : w < 58 ? "Tab Mode  ↑↓ Select  Enter View  Q Quit" : "Tab Goal / Loop    ↑↓ Select    Enter Details    Q Close";
      lines.push(rule, dim(help));
      const border = (a: string, b: string) => dim(a + "─".repeat(width - 2) + b);
      return [border("╭", "╮"), ...lines.map(line => dim("│  ") + truncateToWidth(line, w, "…", true) + dim("  │")), border("╰", "╯")];
    },
  };
}

export default function panelReview(pi: ExtensionAPI) {
  pi.registerCommand("csl-panel-review", {
    description: "Preview mock Guard rounds · [goal|loop] · project only",
    async handler(args, ctx) {
      if (!ctx.hasUI || ctx.mode !== "tui") return ctx.ui.notify("Open this preview in Pi TUI.", "warning");
      const mode = args.trim().toLowerCase();
      if (mode && mode !== "goal" && mode !== "loop") return ctx.ui.notify("Use /csl-panel-review [goal|loop]", "warning");
      await ctx.ui.custom<void>((tui, theme, _keys, done) =>
        preview(theme, () => tui.terminal.rows, () => tui.requestRender(), done, mode === "loop" ? 1 : 0),
        { overlay: true, overlayOptions: { anchor: "center", width: "92%", maxHeight: "90%", margin: 1 } });
    },
  });
}

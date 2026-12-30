import type { Theme } from "@earendil-works/pi-coding-agent";
import { matchesKey, truncateToWidth, wrapTextWithAnsi, type TUI } from "@earendil-works/pi-tui";
import type { GuardRunReader } from "./guard-subagent.ts";
import { guardLabel } from "./guard-footer.ts";

export const guardOverlayOptions = { anchor: "center", width: "92%", maxHeight: "90%", margin: 1 } as const;
const tabs = ["Activity", "Instructions", "History", "Guard agents"];
const clean = (value: unknown) => String(value ?? "").replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, " ");
const preview = (m) => clean(m.config.instructions).replace(/\s+/g, " ").trim();
const mode = (m) => !m.config.schedule ? "Goal" : m.config.objective ? "Hybrid" : "Loop";
function date(value, timeZone?: string) {
  if (!Number.isFinite(value)) return "-";
  const time = new Date(value);
  try {
    const fmt = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "medium", timeZone });
    return `${fmt.format(time)} ${fmt.resolvedOptions().timeZone}`;
  } catch { return time.toString(); }
}

export function guardSummary(m) {
  if (!m || ["completed", "stopped"].includes(m.status)) return undefined;
  return (_tui, theme: Theme) => ({
    invalidate() {},
    render(width: number) {
      const lines = [`${guardLabel(theme, m)}  ${preview(m)}`];
      if (m.unknown || m.reason) lines.push(theme.fg("warning", m.unknown ? "Unconfirmed effect" : clean(m.reason)));
      return lines.map(line => truncateToWidth(line, width, "…"));
    },
  });
}

export function guardPanel(tui: Pick<TUI, "terminal" | "requestRender">, theme: Theme, done: () => void, runtime, readRuns: GuardRunReader = () => []) {
  let current = runtime.current(), archive, tab = 0, offset = 0, max = 0, room = 1;
  let historyPage = 0, eventPage = 0, selected = 0, more = false;
  let rows = [], cache = "", counts;
  const accent = (s: string) => theme.fg("accent", theme.bold(s));
  const muted = (s: string) => theme.fg("muted", s);
  function changeTab(next: number) {
    tab = next;
    offset = eventPage = 0;
    if (tab === 2) archive = undefined;
    rows = [];
    cache = "";
    more = false;
  }
  return {
    capturesViewportInput: true,
    invalidate() { cache = ""; },
    refreshRuns() { if (tab === 3) tui.requestRender(); },
    refresh(m) {
      if (m.id !== current?.id && !archive) historyPage = selected = eventPage = offset = 0;
      current = m;
      tui.requestRender();
    },
    handleInput(key: string) {
      const hit = (name: string) => matchesKey(key, name as Parameters<typeof matchesKey>[1]);
      if (hit("q")) return done();
      if (hit("escape")) {
        if (archive) changeTab(2);
        else if (tab) changeTab(0);
        else return done();
      } else if (hit("tab") || hit("shift+tab")) changeTab((tab + (hit("tab") ? 1 : tabs.length - 1)) % tabs.length);
      else if (hit("g")) changeTab(3);
      else if (hit("i")) changeTab(1);
      else if (hit("h")) changeTab(2);
      else if (hit("a")) changeTab(0);
      else if (hit("enter") && tab === 2 && rows[selected]) {
        const record = rows[selected].record;
        archive = record.id === current?.id ? undefined : record;
        changeTab(0);
      } else if ((tab === 0 || tab === 2) && (hit("left") || hit("right"))) {
        const page = tab === 2 ? historyPage : eventPage;
        if (hit("right") ? !more : !page) return;
        const next = page + (hit("right") ? 1 : -1);
        if (tab === 2) { historyPage = next; selected = 0; }
        else eventPage = next;
        offset = 0;
        rows = [];
        cache = "";
        more = false;
      } else {
        const end = tab === 2 ? Math.max(0, rows.length - 1) : max;
        const pos = tab === 2 ? selected : offset;
        const next = hit("up") ? pos - 1 : hit("down") ? pos + 1 : hit("pageUp") ? pos - room :
          hit("pageDown") ? pos + room : hit("home") ? 0 : hit("end") ? end : undefined;
        if (next === undefined) return;
        if (tab === 2) selected = Math.min(end, Math.max(0, next));
        else offset = Math.min(end, Math.max(0, next));
      }
      tui.requestRender();
    },
    render(width: number) {
      const height = Math.floor(tui.terminal.rows * 0.85), w = width - 6;
      if (w < 24 || height < 9) return [truncateToWidth("Guard · Enlarge terminal · Esc", width)];
      const m = archive ?? current, page = tab === 2 ? historyPage : eventPage;
      const body: string[] = [];
      const put = (text: unknown) => {
        for (const line of clean(text).split("\n")) body.push(...wrapTextWithAnsi(line, w));
      };
      const section = (text: string) => body.push(accent(text));
      room = height - 7;
      try {
        const key = `${current?.revision}/${m?.id}/${tab}/${page}`;
        if (key !== cache) {
          const result = m && (tab === 0 || tab === 2) ? runtime.store.panelPage(m.id, page, tab === 2) : [];
          if (m && tab === 0) counts = runtime.store.panelCounts(m.id);
          rows = result.slice(0, 10);
          more = result.length > 10;
          cache = key;
        }
        if (tab === 2) {
          if (!rows.length) put("No missions in this session.");
          rows.forEach(({ record: r }, i) => {
            const text = `${i === selected ? "›" : " "} ${r.id === current.id ? "● " : ""}${mode(r)} · ${r.status} · r${r.revision}  ${preview(r)}`;
            body.push(i === selected ? accent(text) : text);
          });
          offset = Math.max(0, selected - room + 1, Math.min(offset, selected));
        } else if (!m) put("Idle. Describe a goal or recurring task in chat.");
        else if (tab === 3) {
          const runs = readRuns(m.id);
          section("Guard evaluations");
          put(`Mission · ${m.id}`);
          if (!runs.length) put("No retained Guard runs available for this mission.");
          for (const run of runs) {
            put(`${run.role} · ${run.status} · ${date(run.createdAt)}`);
            put(`Run · ${run.runId}`);
          }
        } else {
          const c = m.config, s = c.schedule;
          const schedule = !s ? "Continuous" : s.cron ? `${s.cron} · ${s.timeZone}` : `Every ${s.interval / 1000}s · ${s.cadence}`;
          if (tab === 1) {
            section("Instructions");
            put(c.instructions);
            if (c.objective) {
              section(`Criteria · ${c.objective.scope}`);
              c.objective.criteria.forEach((x, i) => put(`${i + 1}. ${x}`));
            }
            section("Schedule");
            put(schedule);
            if (s) put(`Trigger ${s.trigger} · Missed ${s.missed}`);
            if (s?.trigger === "run") put(`Run limit ${c.limit ?? "Unlimited"}`);
            put(`No-progress limit ${c.budget ?? 3}`);
            if (c.deadline) put(`Deadline ${date(c.deadline, s?.timeZone)}`);
            put(`Mission ${m.id}`);
          } else {
            section("Mission");
            put(`${mode(m)} · ${m.status} · Run ${m.run} · Closed ${m.closed}${c.limit ? `/${c.limit}` : ""}`);
            put(schedule);
            if (s && !["completed", "stopped"].includes(m.status)) put(`${m.status === "pending" ? "Due" : "Scheduled"} · ${date(m.due, s.timeZone)}`);
            if (m.unknown) put("Unconfirmed effect · Reconcile in chat");
            if (m.reason) put(`Reason · ${m.reason}`);
            if (m.proof) put(`Evidence · ${m.proof}`);
            put(`Task · ${m.attempt?.task ?? c.taskId ?? `mission-${m.id}-${m.run}`}`);
            if (m.attempt) put(`Attempt · ${m.attempt.action} · ${m.attempt.attempt}`);
            if (s?.trigger === "run") put(`${m.closed - counts.cancelled} completed · ${counts.cancelled} cancelled · ${counts.attempts} attempts`);
            else put(`Attempts · ${counts.attempts}`);
            put(`Progress sequence ${m.progress} · No progress ${m.stalls}/${c.budget ?? 3}`);
            for (const gap of m.gaps ?? []) put(`Gap · ${gap}`);
            section("Instructions · I for full text");
            body.push(truncateToWidth(preview(m), w, "…"));
            section("Events · newest first");
            for (const { revision, event, record: r } of rows) {
              const run = ["completed", "cancelled"].includes(event) ? r.closed : r.run;
              put(`r${revision}  Run ${run} · ${event} · ${r.status}${r.attempt ? ` · ${r.attempt.action} ${r.attempt.attempt.slice(-8)}` : ""}`);
              if (r.reason && r.reason !== event) put(`  ${r.reason}`);
            }
          }
        }
      } catch (error) { put(error); }
      max = Math.max(0, body.length - room);
      offset = Math.min(offset, max);
      const edge = (l: string, r: string) => muted(l + "─".repeat(width - 2) + r);
      const title = `Guard ${tabs[tab]} · ${archive ? "Archived" : tab === 2 ? "Session" : m?.status ?? "idle"}`;
      const pages = tab === 1 || tab === 3 ? "" : ` · ←→ ${page + 1}${more ? "+" : ""}`;
      const nav = tabs.map((t, i) => i === tab ? accent(t) : muted(w < 50 ? t[0] : t)).join("  ");
      const lines = [accent(title), nav, muted("─".repeat(w)), ...body.slice(offset, offset + room)];
      while (lines.length < height - 4) lines.push("");
      lines.push(muted("─".repeat(w)), muted(`${tab === 2 ? "Enter inspect · " : ""}Tab · ↑↓ ${offset + 1}/${max + 1}${pages} · Esc back · Q close · Manage in chat`));
      return [edge("╭", "╮"), ...lines.map(l => muted("│  ") + truncateToWidth(l, w, "…", true) + muted("  │")), edge("╰", "╯")];
    },
  };
}

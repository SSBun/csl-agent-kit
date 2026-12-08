"use strict";

const { fail } = require("./runtime.js");
const MINUTE = 60_000;
const LIMITS = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 7]];

function field(source, min, max) {
  const values = new Set();
  for (const part of source.split(",")) {
    const match = /^(\*|\d+(?:-\d+)?)(?:\/(\d+))?$/.exec(part);
    if (!match) fail("INVALID_CRON", "Cron fields support numbers, *, comma lists, ranges and steps");
    const step = match[2] ? Number(match[2]) : 1;
    const [start, end] = match[1] === "*" ? [min, max] : match[1].includes("-") ? match[1].split("-").map(Number) : [Number(match[1]), match[2] ? max : Number(match[1])];
    if (step < 1 || step > max + 1 || start < min || end > max || start > end) fail("INVALID_CRON", "Cron value is outside its field range");
    for (let value = start; value <= end; value += step) values.add(value);
  }
  return values;
}
function parse(schedule) {
  if (!schedule || typeof schedule !== "object") fail("INVALID_SCHEDULE", "Provide intervalSeconds or cron with an IANA time zone");
  if (schedule.intervalSeconds !== undefined) {
    if (schedule.cron !== undefined || !Number.isSafeInteger(schedule.intervalSeconds) || schedule.intervalSeconds < 10 || schedule.intervalSeconds > 365 * 86400) fail("INVALID_SCHEDULE", "Interval must be 10 seconds to 365 days, without cron");
    return { intervalSeconds: schedule.intervalSeconds };
  }
  if (typeof schedule.cron !== "string" || schedule.cron.length > 200) fail("INVALID_CRON", "Provide a five-field numeric cron expression");
  const parts = schedule.cron.trim().split(/\s+/);
  if (parts.length !== 5) fail("INVALID_CRON", "Cron requires five fields: minute hour day month weekday");
  const fields = parts.map((part, index) => field(part, ...LIMITS[index]));
  const timeZone = schedule.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  try { new Intl.DateTimeFormat("en", { timeZone }).format(); } catch { fail("INVALID_TIME_ZONE", "Provide a valid IANA time zone"); }
  if (fields[4].has(7)) { fields[4].delete(7); fields[4].add(0); }
  return { cron: parts.join(" "), timeZone, fields, anyDay: parts[2] === "*", anyWeekday: parts[4] === "*" };
}
function normalize(schedule) {
  const parsed = parse(schedule);
  return parsed.cron ? { cron: parsed.cron, timeZone: parsed.timeZone } : parsed;
}
function next(schedule, now = Date.now()) {
  const parsed = parse(schedule);
  if (parsed.intervalSeconds) return now + parsed.intervalSeconds * 1000;
  const formatter = new Intl.DateTimeFormat("en-GB", { timeZone: parsed.timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const local = epoch => {
    const parts = Object.fromEntries(formatter.formatToParts(epoch).filter(p => p.type !== "literal").map(p => [p.type, Number(p.value)]));
    return { ...parts, weekday: new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay() };
  };
  const start = local(now);
  const firstDay = Date.UTC(start.year, start.month - 1, start.day);
  const [minutes, hours, days, months, weekdays] = parsed.fields;
  const sortedMinutes = [...minutes].sort((a, b) => a - b);
  const sortedHours = [...hours].sort((a, b) => a - b);
  // Search local calendar dates, then resolve candidate offsets around each date.
  // Both DST folds are considered; nonexistent local times are skipped.
  for (let dayIndex = 0; dayIndex < 366 * 5; dayIndex++) {
    const date = new Date(firstDay + dayIndex * 86400000);
    const year = date.getUTCFullYear(), month = date.getUTCMonth() + 1, day = date.getUTCDate();
    const dayMatches = days.has(day), weekdayMatches = weekdays.has(date.getUTCDay());
    const matches = parsed.anyDay ? weekdayMatches : parsed.anyWeekday ? dayMatches : dayMatches || weekdayMatches;
    if (!months.has(month) || !matches) continue;
    const offsets = new Set();
    const noon = Date.UTC(year, month - 1, day, 12);
    for (const delta of [-86400000, 0, 86400000]) {
      const epoch = noon + delta, parts = local(epoch);
      offsets.add(Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute) - epoch);
    }
    let earliest = Infinity;
    for (const hour of sortedHours) for (const minute of sortedMinutes) for (const offset of offsets) {
      const candidate = Date.UTC(year, month - 1, day, hour, minute) - offset;
      if (candidate <= now || candidate >= earliest) continue;
      const actual = local(candidate);
      if (actual.year === year && actual.month === month && actual.day === day && actual.hour === hour && actual.minute === minute) earliest = candidate;
    }
    if (earliest !== Infinity) return earliest;
  }
  fail("INVALID_CRON", "Cron has no occurrence within five years");
}
module.exports = { MINUTE, normalize, next };

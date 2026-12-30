// Numeric five-field cron. Enumerate local calendar dates, then resolve UTC
// candidates against the zone to skip gaps and preserve both sides of a fold.
const minute = 60000,
  day = 86400000;
function values(field, min, max) {
  const set = new Set();
  for (const token of field.split(",")) {
    const match = /^(\*|\d+)(?:-(\d+))?(?:\/(\d+))?$/.exec(token);
    if (!match) throw Error("Invalid cron expression");
    const [, start, end, step] = match;
    const lo = start === "*" ? min : Number(start),
      hi = end ? Number(end) : start === "*" || step ? max : lo;
    if (
      (start === "*" && end) ||
      lo < min ||
      hi > max ||
      lo > hi ||
      Number(step) === 0 ||
      Number(step) > max + 1
    )
      throw Error("Invalid cron range");
    for (let n = lo; n <= hi; n += Number(step ?? 1)) set.add(n);
  }
  return [...set].sort((a, b) => a - b);
}
export function calendar({ cron, timeZone }) {
  if (
    typeof cron !== "string" ||
    cron.length > 180 ||
    typeof timeZone !== "string" ||
    !timeZone
  )
    throw Error("Invalid cron configuration");
  const fields = cron.trim().split(/\s+/);
  if (fields.length !== 5) throw Error("Expected five fields");
  const [minutes, hours, days, months, week] = [
    [0, 59],
    [0, 23],
    [1, 31],
    [1, 12],
    [0, 7],
  ].map(([lo, hi], i) => values(fields[i], lo, hi));
  const format = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  });
  function local(ts) {
    const parts = {};
    for (const { type, value } of format.formatToParts(ts))
      parts[type] = Number(value);
    return Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
    );
  }
  return (from, direction = 1) => {
    const reference = local(from),
      first = Math.floor(reference / day) * day;
    for (let i = 0; i <= 366 * 8; i++) {
      const midnight = first + direction * i * day,
        date = new Date(midnight);
      const dom = days.includes(date.getUTCDate()),
        dow = week.some((n) => n % 7 === date.getUTCDay());
      if (
        !months.includes(date.getUTCMonth() + 1) ||
        !(fields[2] === "*" || fields[4] === "*" ? dom && dow : dom || dow)
      )
        continue;
      const offsets = new Set(
        [-1, 0, 1].map((n) => {
          const ts = midnight + n * day + day / 2;
          return local(ts) - ts;
        }),
      );
      let best;
      for (const h of hours)
        for (const m of minutes)
          for (const zone of offsets) {
            const wall = midnight + (60 * h + m) * minute,
              candidate = wall - zone;
            if (
              (candidate - from) * direction > 0 &&
              (best === undefined || (candidate - best) * direction < 0) &&
              local(candidate) === wall
            )
              best = candidate;
          }
      if (best !== undefined) return best;
    }
    throw Error("No occurrence within eight years");
  };
}

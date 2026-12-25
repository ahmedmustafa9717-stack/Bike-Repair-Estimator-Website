export const repairs = [
  {
    id: "tune",
    name: "Standard tune-up",
    price: 85,
    timing: "Same day before 10 AM",
    issue: "Spring tune-up",
  },
  {
    id: "flat",
    name: "Flat tire repair",
    price: 28,
    timing: "About 2 hours",
    issue: "Flat tire",
  },
  {
    id: "brakes",
    name: "Brake pad replacement",
    price: 45,
    timing: "2 pairs left",
    issue: "Squeaky or weak brakes",
  },
  {
    id: "chain",
    name: "Chain replacement",
    price: 32,
    timing: "About 1 hour",
    issue: "Skipping chain",
  },
  {
    id: "clean",
    name: "Drivetrain deep clean",
    price: 120,
    timing: "1 business day",
    issue: "Grimy gears",
  },
  {
    id: "wheel",
    name: "Wheel truing",
    price: 35,
    timing: "Next business day",
    issue: "Wobbly wheel",
  },
];
const chicago = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Chicago",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
// Calendar dates are Chicago date keys. UTC is used only for civil date arithmetic.
export function nowCT(date = new Date()) {
  const p = Object.fromEntries(
    chicago.formatToParts(date).map((t) => [t.type, t.value]),
  );
  return {
    date: p.year + "-" + p.month + "-" + p.day,
    minute: Number(p.hour) * 60 + Number(p.minute),
  };
}
export function addDay(date) {
  return new Date(Date.parse(date) + 86400000).toISOString().slice(0, 10);
}
export function hours(date) {
  const day = new Date(date).getUTCDay();
  return day === 0
    ? null
    : day === 6
      ? { open: 540, close: 960 }
      : { open: 480, close: 1080 };
}
export function isOpen({ date, minute }) {
  const h = hours(date);
  return !!h && minute >= h.open && minute < h.close;
}
export function nextBusiness(date) {
  do {
    date = addDay(date);
  } while (!hours(date));
  return date;
}
export function slots(date, now, flat) {
  const h = hours(date);
  if (!h || date < now.date) return [];
  const start = Math.max(
    date === now.date ? Math.ceil(now.minute / 15) * 15 : 0,
    h.open,
  );
  const options = [];
  for (let m = start; m <= h.close - (flat ? 120 : 15); m += 15)
    options.push(m);
  return options;
}
export function price(ids) {
  const items = repairs.filter((r) => ids.has(r.id));
  const savings =
    ids.has("tune") && (ids.has("brakes") || ids.has("chain")) ? 10 : 0;
  return {
    items,
    savings,
    total: items.reduce((n, r) => n + r.price, 0) - savings,
  };
}
function workMinutes(date, minute, remaining) {
  while (minute + remaining > hours(date).close) {
    remaining -= hours(date).close - minute;
    date = nextBusiness(date);
    minute = hours(date).open;
  }
  return { date, minute: minute + remaining };
}
function ready(id, date, minute, ordered) {
  function deadline(d, m = hours(d).close) {
    return {
      date: d,
      minute: Math.min(hours(d).close, Math.max(hours(d).open, m)),
    };
  }
  const next = nextBusiness(date);
  switch (id) {
    case "tune":
      return deadline(minute < 600 ? date : next, 1020);
    case "flat":
      return workMinutes(date, minute, 120);
    case "chain":
      return workMinutes(date, minute, 60);
    case "brakes":
      return deadline(
        ordered ? nextBusiness(next) : minute < 840 ? date : next,
      );
    case "clean":
      return deadline(next, minute);
    case "wheel":
      return deadline(next, 1020);
  }
}
export function estimate(ids, date, minute, ordered = false) {
  if (!isOpen({ date, minute }))
    throw new RangeError("Choose a time during shop hours.");
  if (ids.has("flat") && minute > hours(date).close - 120)
    throw new RangeError("Flat tires need two hours before closing.");
  const bill = price(ids);
  const results = bill.items.map((r) => ready(r.id, date, minute, ordered));
  results.sort((a, b) => b.date.localeCompare(a.date) || b.minute - a.minute);
  return { ...bill, pickup: results[0] || null };
}

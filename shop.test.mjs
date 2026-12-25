import test from "node:test";
import assert from "node:assert/strict";
import {
  repairs,
  estimate,
  price,
  slots,
  nowCT,
  isOpen,
  hours,
} from "./dist/shop.mjs";
const fri = "2026-12-25",
  sat = "2026-12-26",
  sun = "2026-12-27",
  mon = "2026-12-28",
  tue = "2026-12-29";
const check = (services, date, minute, dueDay, dueMinute, order = false) =>
  assert.deepEqual(estimate(new Set(services), date, minute, order).pickup, {
    date: dueDay,
    minute: dueMinute,
  });

test("Chicago clock honors daylight saving time and midnight", () => {
  assert.deepEqual(nowCT(new Date("2026-12-25T06:00Z")), {
    date: fri,
    minute: 0,
  });
  assert.deepEqual(nowCT(new Date("2026-07-01T13:00Z")), {
    date: "2026-07-01",
    minute: 480,
  });
  assert.deepEqual(nowCT(new Date("2026-01-01T04:00Z")), {
    date: "2025-12-31",
    minute: 1320,
  });
});
test("Shop opens inclusively, closes exclusively, with no Sunday or past slots", () => {
  for (const [date, open, close] of [
    [sat, 540, 960],
    [mon, 480, 1080],
  ]) {
    assert(!isOpen({ date, minute: open - 1 }));
    assert(isOpen({ date, minute: open }));
    assert(!isOpen({ date, minute: close }));
  }
  assert(!isOpen({ date: sun, minute: 600 }));
  assert.deepEqual(slots(sun, { date: fri, minute: 480 }, false), []);
  assert.deepEqual(slots(fri, { date: sat, minute: 0 }, false), []);
  assert.deepEqual(
    slots(fri, { date: fri, minute: 1043 }, false),
    [1050, 1065],
  );
});
test("Flat cutoff is inclusive and invalid late slots are rejected", () => {
  for (const [date, last] of [
    [fri, 960],
    [sat, 840],
  ]) {
    assert.deepEqual(slots(date, { date, minute: last }, true), [last]);
    assert.deepEqual(slots(date, { date, minute: last + 1 }, true), []);
    assert.throws(
      () => estimate(new Set(["flat"]), date, last + 1),
      RangeError,
    );
    check(["flat"], date, last, date, last + 120);
  }
});
test("Tune-up cutoff is strict, deadlines honor Saturday close and skip Sunday", () => {
  check(["tune"], fri, 599, fri, 1020);
  check(["tune"], fri, 600, sat, 960);
  check(["tune"], sat, 540, sat, 960);
  check(["tune"], sat, 600, mon, 1020);
  check(["wheel"], sat, 600, mon, 1020);
});
test("Brake pads honor the 2 PM cutoff and two-business-day order time", () => {
  check(["brakes"], fri, 839, fri, 1080);
  check(["brakes"], fri, 840, sat, 960);
  check(["brakes"], fri, 540, mon, 1080, true);
  check(["brakes"], sat, 540, tue, 1080, true);
});
test("Chain work resumes after closed hours. Deep clean uses the next business day.", () => {
  check(["chain"], fri, 1050, sat, 570);
  check(["chain"], sat, 945, mon, 525);
  check(["clean"], fri, 480, sat, 540);
  check(["clean"], sat, 780, mon, 780);
  check(["clean"], "2026-12-31", 840, "2027-01-01", 840);
});
test("Combined repairs show one discount and the latest pickup", () => {
  assert.equal(price(new Set(["tune", "brakes"])).total, 120);
  assert.equal(price(new Set(["tune", "chain"])).total, 107);
  assert.equal(price(new Set(["tune", "chain", "brakes"])).total, 152);
  assert.equal(price(new Set(["chain", "brakes"])).total, 77);
  check(["flat", "chain", "wheel"], sat, 540, mon, 1020);
});
test("All 64 baskets on weekday and Saturday slots, both stock states", () => {
  for (let mask = 0; mask < 64; mask++) {
    const services = new Set(
      repairs.filter((_, i) => mask & (1 << i)).map((r) => r.id),
    );
    for (const date of [fri, sat])
      for (const ordered of [true, false]) {
        let last = 0;
        for (const m of slots(
          date,
          { date, minute: 0 },
          services.has("flat"),
        )) {
          const { pickup, total } = estimate(services, date, m, ordered);
          assert(total >= 0);
          if (!mask) {
            assert.equal(pickup, null);
            continue;
          }
          const h = hours(pickup.date);
          assert(h && pickup.minute >= h.open && pickup.minute <= h.close);
          const stamp = Date.parse(pickup.date) + pickup.minute * 60000;
          assert(stamp >= last && stamp > Date.parse(date) + m * 60000);
          last = stamp;
        }
      }
  }
});

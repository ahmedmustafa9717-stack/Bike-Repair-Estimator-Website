import {
  repairs,
  estimate,
  slots,
  nowCT,
  isOpen,
  hours,
  addDay,
} from "./shop.mjs";
import { icon, art } from "./art.mjs";

const $ = (s) => document.querySelector(s);
const all = (s) => document.querySelectorAll(s);
const selected = new Set();
const day = $("#day"),
  time = $("#time"),
  order = $("#order"),
  dialog = $("dialog");
const dateFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  weekday: "short",
  month: "short",
  day: "numeric",
});
const dateText = (d) => dateFormat.format(new Date(d));
const clock = (m) =>
  (Math.floor(m / 60) % 12 || 12) +
  ":" +
  String(m % 60).padStart(2, "0") +
  (m < 720 ? " AM" : " PM");
const money = (n) => "$" + n;
let now = nowCT(),
  passText = "";
all("[data-icon]").forEach((i) => (i.innerHTML = icon(i.dataset.icon)));
for (const r of repairs) {
  const card = document.createElement("button");
  card.dataset.id = r.id;
  card.className = "card";
  card.innerHTML =
    art(r.id) +
    '<span class="action"></span><strong>' +
    r.name +
    '</strong><span class="detail"><b>' +
    money(r.price) +
    '</b><span class="timing">' +
    r.timing +
    "</span></span>";
  card.onclick = () => {
    if (selected.has(r.id)) selected.delete(r.id);
    else selected.add(r.id);
    $("#matched").textContent = "";
    refresh();
  };
  $("#cards").append(card);
  const issue = document.createElement("button");
  issue.textContent = r.issue;
  issue.onclick = () => {
    const exists = selected.has(r.id);
    selected.add(r.id);
    refresh();
    $("#matched").textContent =
      r.name +
      (exists
        ? " is already in your estimate."
        : " added for " + money(r.price) + ".");
  };
  $("#issues").append(issue);
}
$("#help").onclick = () => {
  const panel = $("#symptoms");
  panel.hidden = !panel.hidden;
  $("#help").setAttribute("aria-expanded", !panel.hidden);
};
function updateClock() {
  const open = isOpen(now);
  all(".status").forEach((s) => {
    s.textContent = open ? "Open now" : "Closed";
    s.classList.toggle("open", open);
  });
}
function refresh(reset = false) {
  now = nowCT();
  updateClock();
  const flat = selected.has("flat");
  const oldDay = reset ? "" : day.value,
    oldTime = reset ? "" : time.value;
  let options = [];
  for (let i = 0, d = now.date; i <= 30; i++, d = addDay(d)) {
    if (!slots(d, now, flat).length) continue;
    const label =
      d === now.date ? "Today, " + dateText(d).split(", ")[1] : dateText(d);
    options.push(new Option(label, d));
  }
  day.replaceChildren(...options);
  if (options.some((o) => o.value === oldDay)) day.value = oldDay;
  const times = slots(day.value, now, flat);
  time.replaceChildren(...times.map((m) => new Option(clock(m), m)));
  if (oldTime && oldDay === day.value)
    time.value = Math.min(times.at(-1), Math.max(times[0], +oldTime));
  const moved = oldTime && (oldTime !== time.value || oldDay !== day.value);
  $("#adjusted").textContent = moved
    ? "Drop-off adjusted to " +
      dateText(day.value) +
      " at " +
      clock(+time.value) +
      " for shop hours" +
      (flat ? " and the flat tire cutoff." : ".")
    : "";
  if (!selected.has("brakes")) order.checked = false;
  render();
}
function render() {
  const date = day.value,
    m = +time.value;
  const { items, savings, total, pickup } = estimate(
    selected,
    date,
    m,
    order.checked,
  );
  const ready = pickup
    ? dateText(pickup.date) + " · " + clock(pickup.minute)
    : "Select a repair";
  const has = (id) => selected.has(id);
  $("#warning").textContent = "";
  all(".card").forEach((card) => {
    const on = has(card.dataset.id);
    card.setAttribute("aria-pressed", on);
    card.querySelector(".action").innerHTML = icon(on ? "check" : "plus");
  });
  $('[data-id="brakes"] .timing').textContent = order.checked
    ? "Out of stock"
    : "Low stock · 2 pairs";
  $("#total").textContent = money(total);
  $("#pickup").textContent = ready;
  $("#bill").innerHTML =
    items
      .map(
        (item) =>
          '<div class="row"><span>' +
          item.name +
          "</span><span>" +
          money(item.price) +
          "</span></div>",
      )
      .join("") || "<p>No repairs selected yet.</p>";
  if (savings)
    $("#bill").insertAdjacentHTML(
      "beforeend",
      '<div class="row saving"><span>Tune-up bundle</span><span>−$10</span></div>',
    );
  const notes = [];
  if (has("flat"))
    notes.push(
      "Flat tire cutoff is " +
        clock(hours(date).close - 120) +
        " for this day.",
    );
  if (has("tune") && m >= 600)
    notes.push(
      "Tune-ups dropped off at 10 AM or later take until the next business day.",
    );
  if (has("brakes"))
    notes.push(
      order.checked
        ? "Preview only. Ordered pads take two business days."
        : m >= 840
          ? "At or after 2 PM, brake pads are ready next business day."
          : "Brake pads are ready by closing while in stock.",
    );
  if (pickup && pickup.minute === hours(pickup.date).close)
    notes.push("Pickup is at closing. Call ahead to arrange collection.");
  $("#notes").textContent = notes.join(" ");
  $("#preview").hidden = !has("brakes");
  $("#announcement").textContent = items.length
    ? items.length +
      " selected. Estimated total " +
      money(total) +
      ". Ready by " +
      ready +
      ". " +
      notes.join(" ")
    : "No repairs selected.";
  $("#miniTotal").textContent = money(total);
  $("#miniTime").textContent = pickup
    ? "Ready " +
      (pickup.date === now.date ? "today" : dateText(pickup.date)) +
      " · " +
      clock(pickup.minute)
    : "";
  updateMini();
  const end = Math.min(
    m + 15,
    hours(date).close - (has("flat") ? 120 : 0),
    has("tune") && m < 600 ? 599 : Infinity,
    has("brakes") && m < 840 ? 839 : Infinity,
  );
  const windowText =
    dateText(date) +
    " · " +
    clock(m) +
    (end > m ? " – " + clock(end) : "") +
    " CT";
  passText = [
    "Halsted Cycles · Drop-off pass",
    "2150 N Halsted St, Chicago, IL 60614",
    "Drop off " + windowText,
    ...items.map((i) => i.name + " " + money(i.price)),
    savings ? "Tune-up bundle −$10" : "",
    "Estimated total " + money(total),
    "Ready by " + ready + " CT",
    order.checked ? "Preview only · brake pads on order" : "",
    "Use the side-door counter. Tag your bike and bring your lock key if needed.",
    "Estimate only. No reservation.",
  ]
    .filter(Boolean)
    .join("\n");
  $("#pass-text").innerHTML =
    "<p>2150 N Halsted St, Chicago, IL 60614</p><p><b>Target drop-off</b><br>" +
    windowText +
    '</p><div class="receipt">' +
    $("#bill").innerHTML +
    '<div class="row"><b>Estimated total</b><b>' +
    money(total) +
    "</b></div></div><p><b>Ready by</b><br>" +
    ready +
    " CT</p>" +
    (order.checked ? "<b>Preview only · brake pads on order</b>" : "") +
    "<p>Use the side-door counter. Tag your bike and bring your lock key if needed.</p><small>Estimate only. No reservation.</small>";
}
day.onchange = () => refresh();
time.onchange = () => refresh();
order.onchange = render;
$("#reset").onclick = () => {
  selected.clear();
  $("#matched").textContent = "";
  if (!$("#symptoms").hidden) $("#help").click();
  refresh(true);
};
$("#pass").onclick = () => {
  tick();
  if (!selected.size) {
    $("#warning").textContent = "Select a repair to create your pass.";
    if ($("#symptoms").hidden) $("#help").click();
    $("#matched").textContent =
      "Choose a problem above or a repair below to start your pass.";
    $("#help").focus();
    return;
  }
  $("#copyStatus").textContent = "";
  dialog.showModal();
};
$("#close").onclick = () => dialog.close();
$("#copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(passText);
    $("#copyStatus").textContent = "Pass copied.";
  } catch {
    const range = document.createRange();
    range.selectNodeContents($("#pass-text"));
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(range);
    $("#copyStatus").textContent =
      "Copy the selected text or screenshot this pass.";
  }
};
all("[data-photo]").forEach(
  (button) =>
    (button.onclick = () => {
      all("[data-photo]").forEach((b) =>
        b.setAttribute("aria-pressed", b === button),
      );
      $("#photo").src = "halsted-" + button.dataset.photo + ".webp";
      $("#photo").alt = button.dataset.description;
    }),
);
function updateMini() {
  $(".mini").hidden =
    !selected.size ||
    $("#quote").getBoundingClientRect().top < innerHeight - 60;
}
function track() {
  updateMini();
  const index =
    $("#visit").getBoundingClientRect().top < innerHeight * 0.55 ? 1 : 0;
  all("nav a").forEach((a, i) =>
    i === index
      ? a.setAttribute("aria-current", "location")
      : a.removeAttribute("aria-current"),
  );
}
addEventListener("scroll", track, { passive: true });
addEventListener("resize", track);
function tick() {
  const current = nowCT();
  if (current.date !== now.date || current.minute !== now.minute) {
    if (
      day.value < current.date ||
      (day.value === current.date && +time.value < current.minute) ||
      current.date !== now.date
    ) {
      if (dialog.open) dialog.close();
      refresh();
    } else {
      now = current;
      updateClock();
      if (day.value === current.date) {
        while (time.options.length && +time.options[0].value < current.minute)
          time.remove(0);
      }
    }
  }
}
setInterval(tick, 10000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) tick();
});
refresh(true);
track();

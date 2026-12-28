import {
  repairs,
  estimate,
  price,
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
  dialog = $("#pass-dialog");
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
const menu = $("#menu-toggle");
const bar = $(".bar");
function closeMenu() {
  menu.setAttribute("aria-expanded", "false");
}
menu.onclick = () => {
  menu.setAttribute(
    "aria-expanded",
    menu.getAttribute("aria-expanded") !== "true",
  );
};
bar.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
    closeMenu();
    menu.focus();
  }
});
document.addEventListener("click", (e) => {
  if (!bar.contains(e.target) || e.target.closest("a")) closeMenu();
});
document.addEventListener("focusin", (e) => {
  if (!bar.contains(e.target)) closeMenu();
});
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
  all('nav a[href="#estimator"], nav a[href="#visit"]').forEach((a, i) =>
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

// Each example uses the same catalog, discount and time rules as a manual estimate.
function loadRepairs(ids) {
  selected.clear();
  ids.forEach((id) => selected.add(id));
  order.checked = false;
  $("#matched").textContent = "";
  if (!$("#symptoms").hidden) $("#help").click();
  refresh();
  $("#quote").focus({ preventScroll: true });
  $("#quote").scrollIntoView({ block: "start" });
}
const examples = [
  [
    "Flat on the way to work",
    "Your tire went flat overnight. Allow about two hours for the repair.",
    ["flat"],
  ],
  [
    "Spring tune-up & brakes",
    "Your bike is due for a tune-up and the brake pads are worn. The bundle saves $10.",
    ["tune", "brakes"],
  ],
  [
    "Worn chain & dirty gears",
    "The chain needs replacing and the gears are caked with grime. Allow one business day.",
    ["chain", "clean"],
  ],
];
for (const [title, description, ids] of examples) {
  const { items, total, savings } = price(new Set(ids));
  const card = document.createElement("article");
  card.innerHTML =
    art(ids[0]) +
    "<h3>" +
    title +
    "</h3><p>" +
    description +
    "</p><dl>" +
    items
      .map(
        (r) =>
          '<div class="row"><dt>' +
          r.name +
          "</dt><dd>" +
          money(r.price) +
          "</dd></div>",
      )
      .join("") +
    (savings
      ? '<div class="row discount"><dt>Tune-up bundle</dt><dd>−' +
        money(savings) +
        "</dd></div>"
      : "") +
    '<div class="row subtotal"><dt>Estimated total</dt><dd>' +
    money(total) +
    "</dd></div></dl><button>Use this estimate</button>";
  const use = card.querySelector("button");
  use.setAttribute("aria-label", "Use this estimate for " + title);
  use.onclick = () => loadRepairs(ids);
  $("#examples").append(card);
}

// The estimator stays available even if the account service is offline.
const account = $("#account"),
  actions = $("#account-actions"),
  message = $("#account-message");
const hosted = location.hostname.endsWith(".chatgpt.site");
const endpoint = hosted ? "/api/rider" : "/.netlify/functions/rider";
let rider = null,
  pending = false;
function updateAccount(data) {
  rider = data?.signedIn ? data : null;
  $("#signin").hidden = $("#signup").hidden = !!rider;
  $("#profile").hidden = !rider;
}
async function api(action, body = {}) {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...body }),
    cache: "no-store",
  });
  if (res.status === 401) updateAccount(null);
  if (!res.ok) throw new Error("Request failed");
  return res.json();
}
async function perform(job) {
  if (pending) return;
  pending = true;
  message.textContent = "Please wait…";
  try {
    await job();
    if (message.textContent === "Please wait…") message.textContent = "";
  } catch (err) {
    message.textContent =
      err.name === "NotAllowedError"
        ? "Passkey request canceled. You can try again."
        : "Could not complete this request. Please try again or continue as a guest.";
    if (!rider && !$("#profile").hidden) updateAccount(null);
  } finally {
    pending = false;
  }
}
function actionButton(text, job, style = "primary") {
  const b = document.createElement("button");
  b.className = style;
  b.textContent = text;
  b.onclick = () => perform(job);
  actions.append(b);
}
function authLink(text, path, mode) {
  const a = document.createElement("a");
  a.textContent = text;
  a.className = mode === "logout" ? "secondary" : "primary";
  a.href =
    path +
    "?return_to=" +
    encodeURIComponent(mode === "logout" ? "/" : "/?rider=" + mode);
  a.target = "_top";
  a.onclick = () => {
    if (mode === "logout") return;
    try {
      sessionStorage.setItem(
        "rider-draft",
        JSON.stringify({
          ids: [...selected],
          date: day.value,
          time: time.value,
          ordered: order.checked,
        }),
      );
    } catch {}
  };
  actions.append(a);
}
async function passkey(mode) {
  const registering = mode === "create";
  if (
    !window.PublicKeyCredential?.parseCreationOptionsFromJSON ||
    !window.PublicKeyCredential?.parseRequestOptionsFromJSON ||
    !PublicKeyCredential.prototype.toJSON
  ) {
    message.textContent =
      "Use a current passkey-enabled browser and open this site in its own tab.";
    return;
  }
  const options = await api(mode);
  const credential = registering
    ? await navigator.credentials.create({
        publicKey: PublicKeyCredential.parseCreationOptionsFromJSON(options),
      })
    : await navigator.credentials.get({
        publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(options),
      });
  updateAccount(await api("verify", { credential: credential.toJSON() }));
  showAccount();
}
function showAccount(mode = "signin") {
  if (menu.getAttribute("aria-expanded") === "true") {
    menu.focus();
    closeMenu();
  }
  const create = mode === "create";
  $("#account-title").textContent = rider
    ? "My account"
    : create
      ? "Create account"
      : "Sign in";
  const info = $("#account-info");
  actions.replaceChildren();
  message.textContent = "";
  if (!rider) {
    info.textContent =
      "Save your repair list and reopen it on your next visit. You can always get an estimate as a guest.";
    if (hosted) {
      info.textContent += " Your first sign-in creates a rider profile.";
      authLink("Continue with ChatGPT", "/signin-with-chatgpt", mode);
    } else {
      info.textContent += create
        ? " Create a passkey with your device or password manager. Keep it to sign in again."
        : " Use the passkey you created on this site.";
      actionButton(create ? "Create a passkey" : "Sign in with passkey", () =>
        passkey(mode),
      );
    }
    actionButton(
      create ? "Already have an account? Sign in" : "Create account",
      () => showAccount(create ? "signin" : "create"),
      "secondary",
    );
  } else {
    const saved = price(new Set(rider.ids));
    info.textContent = saved.items.length
      ? "Saved repairs · " +
        money(saved.total) +
        " — " +
        saved.items.map((r) => r.name).join(", ")
      : "Choose repairs, then save them here for your next visit.";
    if (saved.items.length)
      actionButton("Load saved repairs", () => {
        account.close();
        loadRepairs(rider.ids);
      });
    if (selected.size)
      actionButton(
        (saved.items.length ? "Replace saved list" : "Save current repairs") +
          " · " +
          money(price(selected).total),
        async () => {
          updateAccount(await api("save", { ids: [...selected] }));
          showAccount();
          message.textContent =
            "Repairs saved. Pickup times update when you reload the list.";
        },
        saved.items.length ? "secondary" : "primary",
      );
    if (saved.items.length)
      actionButton(
        "Clear saved list",
        async () => {
          updateAccount(await api("save", { ids: [] }));
          showAccount();
          message.textContent = "Saved list cleared.";
        },
        "secondary",
      );
    if (hosted) authLink("Sign out", "/signout-with-chatgpt", "logout");
    else
      actionButton(
        "Sign out",
        async () => {
          await api("logout");
          updateAccount(null);
          account.close();
        },
        "secondary",
      );
  }
  if (!account.open) account.showModal();
}
$("#signin").onclick = () => showAccount();
$("#signup").onclick = () => showAccount("create");
$("#profile").onclick = () => showAccount();
$("#close-account").onclick = () => account.close();
async function initAccount() {
  const returned = hosted && new URLSearchParams(location.search).has("rider");
  if (returned) {
    history.replaceState(null, "", "/");
    try {
      const draft = JSON.parse(sessionStorage.getItem("rider-draft"));
      sessionStorage.removeItem("rider-draft");
      if (draft) {
        repairs
          .filter((r) => draft.ids.includes(r.id))
          .forEach((r) => selected.add(r.id));
        day.value = draft.date;
        refresh();
        if (
          day.value === draft.date &&
          [...time.options].some((o) => o.value === draft.time)
        )
          time.value = draft.time;
        order.checked = selected.has("brakes") && draft.ordered;
        render();
      }
    } catch {}
  }
  try {
    const data = await api("me");
    if (!pending) updateAccount(data);
    if (returned && rider) showAccount();
  } catch {
    if (returned) {
      showAccount();
      message.textContent =
        "Your account could not be loaded. Please try again.";
    }
  }
}
initAccount();

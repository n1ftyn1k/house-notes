// Draws the page from HouseNotes and wires its buttons. The rules are in js/house.js.
import { openEnvelope } from "./js/envelope.js";
import { FACTS } from "./js/facts.js";
import { clockText, dayText } from "./js/house.js";
import { outgoingProblem, tooLong } from "./js/outgoing-check.js";
import { house } from "./js/the-house.js";

const $ = (id) => document.getElementById(id);
const taskName = (id) => FACTS.tasks.find((task) => task.id === id)?.name ?? id;
const STATE_TEXT = { late: "not logged", due: "now", later: "" };

function element(tag, text = "", className = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

function phoneLink(phone) {
  const link = element("a", phone);
  link.href = `tel:+1${phone.replace(/\D/g, "")}`;
  return link;
}

// ---- the bowl ----

const SVG = "http://www.w3.org/2000/svg";
const CENTER = 220;

/** A point on the bowl for a time of day: noon at the top, clockwise. */
function onBowl(minutes, radius) {
  const angle = (minutes / 1440) * 2 * Math.PI + Math.PI / 2;
  return { x: CENTER + radius * Math.cos(angle), y: CENTER + radius * Math.sin(angle) };
}

function mark(tag, attributes, text = "") {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.textContent = text;
  $("bowl-marks").append(node);
}

function drawBowl(tasks) {
  $("bowl-marks").replaceChildren();
  for (let hour = 0; hour < 24; hour += 3) {
    if (hour === 18) continue; // dinner's label is there
    const inner = onBowl(hour * 60, 168);
    const outer = onBowl(hour * 60, 182);
    mark("line", { x1: inner.x, y1: inner.y, x2: outer.x, y2: outer.y, class: "hour" });
  }
  for (const task of tasks) {
    const minutes = Number(task.at.slice(0, 2)) * 60 + Number(task.at.slice(3));
    const spot = onBowl(minutes, 138);
    const label = onBowl(minutes, 185);
    mark("circle", { cx: spot.x, cy: spot.y, r: 17, class: `task ${task.state}` });
    if (task.state === "done") {
      mark("path", { d: `M${spot.x - 7} ${spot.y}l5 6l9 -11`, class: "tick" });
    }
    mark("text", { x: label.x, y: label.y + 5, class: "time" }, task.time.replace(/ [ap]m/, ""));
  }
  const now = house.now();
  const minutes = now.getHours() * 60 + now.getMinutes();
  const from = onBowl(minutes, 118);
  const to = onBowl(minutes, 206);
  mark("line", { x1: from.x, y1: from.y, x2: to.x, y2: to.y, class: "hand" });
  mark("circle", { cx: to.x, cy: to.y, r: 9, class: "hand-tag" });
}

// ---- now ----

function headline(next) {
  if (!next.length) return "All done for today. Breakfast is at 7:30 am.";
  const [first] = next;
  if (first.state === "late") {
    return next.length > 1 ? `Nobody has logged ${listOf(next)} today.` : `Nobody has logged ${first.name.toLowerCase()} today.`;
  }
  if (first.state === "due") return `It's time for ${listOf(next)}.`;
  return `Biscuit is set until ${first.time}. Next is ${first.name.toLowerCase()}.`;
}

function listOf(tasks) {
  const names = tasks.map((task) => task.name.toLowerCase());
  return names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} or ${names.at(-1)}`;
}

function drawNow(tasks) {
  const now = house.now();
  const next = house.next();
  $("now-time").textContent = `${now.toLocaleDateString("en-US", { weekday: "long" })}, ${clockText(now)}`;
  $("now-heading").textContent = headline(next);
  $("now-how").textContent = next.length === 1 ? next[0].how : "";
  $("now-buttons").replaceChildren(...next.map((task) => {
    const button = element("button", `Log ${task.name.toLowerCase()}`);
    button.type = "button";
    button.addEventListener("click", () => log({ tasks: [task.id] }));
    return button;
  }));
  $("tasks").replaceChildren(...tasks.map((task) => {
    const item = element("li", "", task.state);
    item.append(element("span", task.time, "at"), element("span", task.name, "name"),
      element("span", task.state === "done" ? `done at ${task.doneAt}` : STATE_TEXT[task.state], "state"));
    return item;
  }));
}

function log(entry) {
  const result = house.logVisit(entry);
  $("log-status").textContent = result.ok ? "Added to the visit log." : result.reason;
  return result.ok;
}

// ---- log and messages ----

const when = (entry) => `${dayText(new Date(entry.at), house.now())}, ${clockText(new Date(entry.at))}`;

function drawLog() {
  $("log").replaceChildren(...house.visits().map((visit) => {
    const item = element("li");
    item.append(element("p", when(visit), "when"));
    if (visit.tasks.length) item.append(element("p", visit.tasks.map(taskName).join(", "), "what"));
    if (visit.note) item.append(element("p", visit.note));
    const remove = element("button", "Remove", "plain");
    remove.type = "button";
    remove.setAttribute("aria-label", `Remove the entry from ${when(visit)}`);
    remove.addEventListener("click", () => {
      house.removeVisit(visit.id);
      $("log-status").textContent = "Removed from the visit log.";
    });
    item.append(remove);
    return item;
  }));
  const messages = house.messages().map((message) => {
    const item = element("li");
    item.append(element("p", when(message), "when"), element("p", message.text));
    return item;
  });
  $("messages").replaceChildren(...(messages.length ? messages : [element("li", "None yet. In this demo they stay on the page.", "none")]));
}

function draw() {
  const tasks = house.tasks();
  drawBowl(tasks);
  drawNow(tasks);
  drawLog();
}

// ---- the owners' notes, once ----

function rows(pairs) {
  return pairs.flatMap(([term, ...details]) => {
    const definition = element("dd");
    definition.append(...details);
    return [element("dt", term), definition];
  });
}

function drawFacts() {
  const { dog, people, vet } = FACTS;
  $("house").replaceChildren(...rows(FACTS.house.map(({ q, a }) => [q, a])));
  $("dog-facts").textContent = `${dog.kind}, ${dog.weight}. Allergic to ${dog.allergies[0].toLowerCase()}${dog.allergies.slice(1)}`;
  $("habits").replaceChildren(...dog.habits.map((habit) => element("li", habit)));
  $("people").replaceChildren(...rows(people.map((person) => [person.name, phoneLink(person.phone), element("p", person.role)])));
  $("vet-name").textContent = vet.name;
  $("vet-phone").textContent = vet.phone;
  $("vet-phone").href = phoneLink(vet.phone).href;
  $("vet-note").textContent = vet.note;
}

// ---- the envelope ----

async function open(event) {
  event.preventDefault();
  const error = $("envelope-error");
  const button = event.target.querySelector("button");
  error.hidden = true;
  button.disabled = true;
  let items;
  try {
    items = await openEnvelope($("words").value);
  } catch {
    // Browsers offer the decryption only on https and on this machine.
    error.textContent = "This browser can't open the envelope here. Use the https address of this page.";
    error.hidden = false;
    return;
  } finally {
    button.disabled = false;
  }
  if (!items) {
    error.textContent = "Those aren't the words. Check them with Maya.";
    error.hidden = false;
    $("words").focus();
    return;
  }
  house.envelopeOpened(items);
  $("words").value = "";
  $("envelope-items").replaceChildren(...rows(items.map(({ label, value }) => [label, value])));
  $("envelope").classList.add("open");
  $("envelope-inside").hidden = false;
  $("envelope-close").focus();
}

function close() {
  $("envelope-items").replaceChildren();
  $("envelope").classList.remove("open");
  $("envelope-inside").hidden = true;
  $("words").focus();
}

/** Run the visitor's own text through the check partner messages go through. */
function tryCheck(event) {
  event.preventDefault();
  const text = $("try-text").value;
  const problem = outgoingProblem(text, house.secrets());
  $("try-result").className = problem ? "stopped-text" : "passed-text";
  if (problem) $("try-result").textContent = `Stopped. ${problem}`;
  else if (tooLong(text)) $("try-result").textContent = "Sent back to the assistant to shorten, so you can read all of it first.";
  else $("try-result").textContent = "This passes the check. You would now see it on a card and decide.";
}

/** Put a question in the chat box, for the visitor to read and send. */
function ask(event) {
  const input = document.querySelector("#ns-input");
  if (!input) {
    // The assistant did not load. Its status line says so and what still works.
    $("assistant-status").scrollIntoView({ block: "center" });
    return;
  }
  input.value = event.currentTarget.dataset.ask;
  $("agent-app").scrollIntoView({ block: "center" });
  input.focus({ preventScroll: true });
}

$("note-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (log({ note: $("note").value })) $("note").value = "";
});
$("message-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const result = house.messageOwner({ text: $("message").value });
  $("message-error").hidden = result.ok;
  $("message-error").textContent = result.ok ? "" : result.reason;
  if (result.ok) $("message").value = "";
});
$("try-form").addEventListener("submit", tryCheck);
$("envelope-form").addEventListener("submit", open);
$("envelope-close").addEventListener("click", close);
for (const button of document.querySelectorAll(".ask")) button.addEventListener("click", ask);

drawFacts();
draw();
house.onChange(draw);
setInterval(draw, 30_000);

// The visit log, today's tasks and messages to the owner. No page code: app.js draws it and
// the assistant's actions call the same methods.
import { FACTS } from "./facts.js";

const STORAGE_KEY = "house-notes";
const DAY = 24 * 60 * 60 * 1000;
const LEAD_MINUTES = 30; // a task shows as due this long before its time
const LATE_MINUTES = 60; // and as late this long after it
export const NOTE_MAX = 280;
export const MESSAGE_MAX = 500;

const refuse = (field, reason) => ({ ok: false, field, reason });
const minutesOf = (date) => date.getHours() * 60 + date.getMinutes();
const taskMinutes = (task) => Number(task.at.slice(0, 2)) * 60 + Number(task.at.slice(3));

export function clockText(date) {
  const hour = date.getHours();
  return `${hour % 12 || 12}:${String(date.getMinutes()).padStart(2, "0")} ${hour < 12 ? "am" : "pm"}`;
}

export function dayText(date, now) {
  const days = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(date).setHours(0, 0, 0, 0)) / DAY);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  return date.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
}

const taskTime = (task) => clockText(new Date(2000, 0, 1, Number(task.at.slice(0, 2)), Number(task.at.slice(3))));

export class HouseNotes {
  #storage;
  #now;
  #state;
  #secrets = [];
  #listeners = [];

  constructor({ storage, now = () => new Date() }) {
    this.#storage = storage;
    this.#now = now;
    this.#state = this.#load();
  }

  /** Call the listener after every change. */
  onChange(listener) {
    this.#listeners.push(listener);
  }

  now() {
    return this.#now();
  }

  /** Every log entry, newest first. */
  visits() {
    return this.#state.visits.map((visit) => ({ ...visit, tasks: [...visit.tasks] }));
  }

  messages() {
    return this.#state.messages.map((message) => ({ ...message }));
  }

  /** Today's tasks with their state: done, late, due or later. */
  tasks() {
    const now = this.#now();
    return FACTS.tasks.map((task) => {
      const visit = this.#visitWith(task.id);
      const wait = taskMinutes(task) - minutesOf(now);
      const state = visit ? "done" : wait < -LATE_MINUTES ? "late" : wait <= LEAD_MINUTES ? "due" : "later";
      return { ...task, time: taskTime(task), state, doneAt: visit ? clockText(new Date(visit.at)) : null };
    });
  }

  /** What to do now: everything due or late, or else the next task today. */
  next() {
    const open = this.tasks().filter((task) => task.state !== "done");
    const waiting = open.filter((task) => task.state !== "later");
    return waiting.length ? waiting : open.slice(0, 1);
  }

  /** Log a visit. Refuses the whole entry if a task is already done today. */
  logVisit({ tasks = [], note = "" } = {}) {
    const text = note.trim();
    if (!tasks.length && !text) return refuse("note", "Pick at least one task or write a note.");
    if (text.length > NOTE_MAX) return refuse("note", `Keep the note to ${NOTE_MAX} characters.`);
    if (new Set(tasks).size !== tasks.length) return refuse("tasks", "The same task is listed twice.");
    for (const id of tasks) {
      const task = FACTS.tasks.find((entry) => entry.id === id);
      if (!task) return refuse("tasks", `There is no task called "${id}".`);
      const earlier = this.#visitWith(id);
      if (earlier) {
        return refuse("tasks", `${task.name} is already logged for today, at ${clockText(new Date(earlier.at))}. Nothing was logged. If that entry is wrong, remove it in the log first.`);
      }
    }
    const visit = { id: this.#newId(), at: this.#now().toISOString(), tasks: [...tasks], note: text };
    this.#state.visits.unshift(visit);
    this.#changed();
    return { ok: true, visit: { ...visit } };
  }

  removeVisit(id) {
    const index = this.#state.visits.findIndex((visit) => visit.id === id);
    if (index < 0) return refuse("id", "That entry is not in the log.");
    this.#state.visits.splice(index, 1);
    this.#changed();
    return { ok: true };
  }

  /** Everything that must hold before a message goes out. Changes nothing. */
  checkMessage({ text = "" } = {}) {
    const trimmed = text.trim();
    if (!trimmed) return refuse("text", "Write a message first.");
    if (trimmed.length > MESSAGE_MAX) return refuse("text", `Keep the message to ${MESSAGE_MAX} characters.`);
    return { ok: true, text: trimmed };
  }

  /** Send a message to Maya. In this demo it stays on the page. */
  messageOwner(args) {
    const check = this.checkMessage(args);
    if (!check.ok) return check;
    const message = { id: this.#newId(), at: this.#now().toISOString(), to: "Maya", text: check.text };
    this.#state.messages.unshift(message);
    this.#changed();
    return { ok: true, message: { ...message }, note: "Demo: the message is shown on this page and is not really sent." };
  }

  /** Remember what the envelope held, for this tab only, so outgoing messages can be checked. */
  envelopeOpened(items) {
    this.#secrets = items.map((item) => item.value);
  }

  secrets() {
    return [...this.#secrets];
  }

  /** What the assistant may read. It never includes anything from the envelope. */
  snapshot() {
    const now = this.#now();
    const readable = (entry) => `${dayText(new Date(entry.at), now)}, ${clockText(new Date(entry.at))}`;
    return {
      now: `${now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}, ${clockText(now)}`,
      dog: FACTS.dog,
      tasks: this.tasks().map(({ id, name, time, how, state, doneAt }) => ({ id, name, time, how, state, doneAt })),
      log: this.visits().slice(0, 12).map((visit) => ({
        when: readable(visit),
        tasks: visit.tasks.map((id) => FACTS.tasks.find((task) => task.id === id)?.name ?? id),
        note: visit.note,
      })),
      messagesToMaya: this.messages().slice(0, 5).map((message) => ({ when: readable(message), text: message.text })),
      house: FACTS.house,
      people: FACTS.people,
      vet: FACTS.vet,
      realEmergency: FACTS.realEmergency,
      envelope: FACTS.envelope,
    };
  }

  #visitWith(taskId) {
    const today = this.#now().toDateString();
    return this.#state.visits.find((visit) => visit.tasks.includes(taskId) && new Date(visit.at).toDateString() === today);
  }

  #newId() {
    return `${this.#now().getTime().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }

  #load() {
    try {
      const saved = JSON.parse(this.#storage.getItem(STORAGE_KEY));
      if (Array.isArray(saved?.visits) && Array.isArray(saved?.messages)) return saved;
    } catch {
      // Unreadable or blocked storage: start from the sample log.
    }
    return { visits: this.#sampleVisits(), messages: [] };
  }

  /** Yesterday's entries, so the log is not empty on a first visit. */
  #sampleVisits() {
    const at = (hour, minute) => {
      const day = this.#now();
      day.setDate(day.getDate() - 1);
      day.setHours(hour, minute, 0, 0);
      return day.toISOString();
    };
    return [
      { id: "sample-3", at: at(21, 40), tasks: ["last_out"], note: "" },
      { id: "sample-2", at: at(18, 10), tasks: ["dinner"], note: "Tablet went down with the cheese." },
      { id: "sample-1", at: at(12, 45), tasks: ["breakfast", "midday_walk"], note: "Creek path. Met a scooter, lived to tell the tale." },
    ];
  }

  #changed() {
    try {
      this.#storage.setItem(STORAGE_KEY, JSON.stringify(this.#state));
    } catch {
      // Full or blocked storage: the entry still shows until the tab closes.
    }
    for (const listener of this.#listeners) listener();
  }
}

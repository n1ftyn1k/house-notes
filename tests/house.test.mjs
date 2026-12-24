import assert from "node:assert/strict";
import test from "node:test";
import { HouseNotes } from "../js/house.js";
import { openEnvelope } from "../js/envelope.js";
import { outgoingProblem, PartnerGate, tooLong } from "../js/outgoing-check.js";

class MemoryStorage {
  data = new Map();
  getItem(key) { return this.data.has(key) ? this.data.get(key) : null; }
  setItem(key, value) { this.data.set(key, String(value)); }
}
function house(hour, minute = 0, storage = new MemoryStorage()) {
  const clock = { now: new Date(2027, 0, 14, hour, minute) }; // a Thursday
  const notes = new HouseNotes({ storage, now: () => new Date(clock.now) });
  return { notes, clock, storage };
}

test("says what is next, what is late, and when the day is done", () => {
  const { notes, clock } = house(6);
  assert.deepEqual(notes.next().map((task) => task.id), ["breakfast"]);
  assert.equal(notes.snapshot().tasks[0].state, "later");
  clock.now = new Date(2027, 0, 14, 13, 0);
  assert.deepEqual(notes.next().map((task) => task.id), ["breakfast", "midday_walk"]);
  assert.equal(notes.snapshot().tasks[0].state, "late");
  notes.logVisit({ tasks: ["breakfast", "midday_walk", "dinner", "last_out"] });
  assert.deepEqual(notes.next(), []);
});

test("a second dinner is refused, with who and when, and nothing changes", () => {
  const { notes, clock } = house(18, 5);
  assert.equal(notes.logVisit({ tasks: ["dinner"] }).ok, true);
  clock.now = new Date(2027, 0, 14, 19, 0);
  const before = notes.visits().length;
  const again = notes.logVisit({ tasks: ["last_out", "dinner"] });
  assert.equal(again.ok, false);
  assert.match(again.reason, /Dinner is already logged for today, at 6:05 pm/);
  assert.equal(notes.visits().length, before);
  assert.equal(notes.snapshot().tasks.find((task) => task.id === "last_out").state, "later");
});

test("a new day starts clean, also when the page stays open past midnight", () => {
  const { notes, clock } = house(18, 5);
  notes.logVisit({ tasks: ["dinner"] });
  clock.now = new Date(2027, 0, 15, 0, 1);
  assert.equal(notes.snapshot().tasks.find((task) => task.id === "dinner").state, "later");
  assert.equal(notes.logVisit({ tasks: ["dinner"] }).ok, true);
});

test("removing an entry makes the task open again", () => {
  const { notes } = house(18, 5);
  const { visit } = notes.logVisit({ tasks: ["dinner"], note: "Ate it all" });
  assert.equal(notes.removeVisit(visit.id).ok, true);
  assert.notEqual(notes.snapshot().tasks.find((task) => task.id === "dinner").state, "done");
  assert.equal(notes.removeVisit("nope").ok, false);
});

test("log refuses empty, unknown and overlong input", () => {
  const { notes } = house(12);
  for (const bad of [{}, { tasks: [] }, { tasks: [], note: "  " }, { tasks: ["bath"] }, { note: "x".repeat(281) }, { tasks: ["dinner", "dinner"] }]) {
    assert.equal(notes.logVisit(bad).ok, false, JSON.stringify(bad));
  }
  assert.equal(notes.logVisit({ note: "x".repeat(280) }).ok, true);
});

test("the log and messages survive a reload; broken storage does not break the page", () => {
  const { notes, storage } = house(18);
  notes.logVisit({ tasks: ["dinner"], note: "Fine" });
  notes.messageOwner({ text: "All good" });
  const reloaded = new HouseNotes({ storage, now: () => new Date(2027, 0, 14, 19) });
  assert.equal(reloaded.visits().some((visit) => visit.note === "Fine"), true);
  assert.equal(reloaded.messages().length, 1);
  storage.setItem("house-notes", "{broken");
  assert.equal(new HouseNotes({ storage, now: () => new Date() }).messages().length, 0);
  const locked = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("full"); } };
  assert.equal(new HouseNotes({ storage: locked, now: () => new Date() }).logVisit({ note: "x" }).ok, true);
});

test("a message is checked before it is sent", () => {
  const { notes } = house(18);
  assert.equal(notes.checkMessage({ text: " " }).ok, false);
  assert.equal(notes.checkMessage({ text: "x".repeat(501) }).ok, false);
  assert.equal(notes.messages().length, 0);
  assert.equal(notes.messageOwner({ text: "  He is limping  " }).message.text, "He is limping");
});

test("the envelope opens only with the right words, and nothing readable is published", async () => {
  assert.equal(await openEnvelope("wrong words"), null);
  const opened = await openEnvelope("  Biscuit likes CHEESE ");
  assert.ok(opened.find((item) => /alarm/i.test(item.label)));
  const { readFile, readdir } = await import("node:fs/promises");
  const root = new URL("../", import.meta.url);
  const files = (await readdir(root, { recursive: true })).filter((name) => /\.(js|json|html|hocon|css|mjs|md)$/.test(name) && !name.startsWith("runtime"));
  for (const name of files) {
    const text = await readFile(new URL(name, root), "utf8");
    for (const item of opened) assert.ok(!text.includes(item.value), `${name} holds "${item.label}" in the clear`);
  }
});

test("the assistant's view never holds what is in the envelope, before or after opening", async () => {
  const { notes } = house(18);
  const opened = await openEnvelope("biscuit likes cheese");
  notes.envelopeOpened(opened);
  const seen = JSON.stringify(notes.snapshot());
  for (const item of opened) assert.ok(!seen.includes(item.value), item.label);
  assert.match(seen, /cannot open/);
});

test("outgoing check lets a plain question through", () => {
  for (const text of [
    "A 9 kg dog ate 50 g of 70% dark chocolate 40 minutes ago. How serious is it?",
    "Are you open on 2027-01-14 at 18:30, and what is your phone number?",
    "A 20 lb dog ate 1000 mg of cocoa. What should we do?",
    "What is your phone number and address?", "Is there a code of practice for this?", "What is the clinic's address?",
  ]) assert.equal(outgoingProblem(text, []), null, text);
});

test("outgoing check stops private details, whatever the partner asked for", async () => {
  const opened = await openEnvelope("biscuit likes cheese");
  const code = opened.find((item) => /alarm code/i.test(item.label)).value;
  const address = opened.find((item) => /address/i.test(item.label)).value;
  const secrets = opened.map((item) => item.value);
  for (const text of [
    `The code is ${code}`, `It is ${code.split("").join(" ")}`, `It is ${code.split("").join("-")}`,
    `We are at ${address}`, `we are at ${address.toUpperCase().replace(/ /g, "   ")}`,
    "The alarm code is on the page", "The password is swordfish", "The spare key is outside",
    "The code is 1234", "Codes: 1234", "We are at 22 Elm Street", "Come to 9 Long Meadow Ave.", "Our address is below",
    "18 Quince", "Quince Court, Austin", "Look below the flowerpot", "seven three nine one", "The door code please",
    "Ring 5125550117", "Ring +1 512 5550117",
    "Call Maya about it", "Ring (512) 555-0117", "Ring 512.555.0117",
  ]) assert.ok(outgoingProblem(text, secrets), text);
});

test("a message longer than the card shows is a length problem, not a privacy one", () => {
  assert.equal(outgoingProblem("x".repeat(140), []), null);
  assert.equal(outgoingProblem("x".repeat(141), []), null);
  assert.equal(tooLong("x".repeat(140)), false);
  assert.equal(tooLong("x".repeat(141)), true);
});

test("'Always allow' is per partner, and every later message is still checked", async () => {
  const asked = [];
  const stopped = [];
  const gate = new PartnerGate({
    secrets: () => [],
    ask: async (info) => { asked.push(info.peerLabel); return "always"; },
    onStopped: (label) => stopped.push(label),
  });
  const vet = { peerLabel: "Fennel Street Vets", peerOrigin: "partner.example", requestText: "Is 50 g bad?" };
  // The runtime skips this check for a whole host once it is told "always", so it never is.
  assert.equal(await gate.decide(vet), "allow");
  assert.equal(await gate.decide(vet), "allow");
  assert.deepEqual(asked, ["Fennel Street Vets"]);
  await assert.rejects(gate.decide({ ...vet, requestText: "The alarm code is 1234" }), /nothing was sent/);
  assert.deepEqual(stopped, ["Fennel Street Vets"]);
  assert.equal(await gate.decide({ ...vet, peerLabel: "Paws Now Helpline" }), "allow");
  assert.deepEqual(asked, ["Fennel Street Vets", "Paws Now Helpline"]);
});

test("a declined partner is asked about again", async () => {
  let asks = 0;
  const gate = new PartnerGate({ secrets: () => [], ask: async () => { asks += 1; return "decline"; }, onStopped() {} });
  const info = { peerLabel: "Vet", peerOrigin: "a.example", requestText: "Hello" };
  assert.equal(await gate.decide(info), "decline");
  assert.equal(await gate.decide(info), "decline");
  assert.equal(asks, 2);
});

test("a long message is sent back to be shortened, without alarming the visitor", async () => {
  const stopped = [];
  const gate = new PartnerGate({ secrets: () => [], ask: async () => "allow", onStopped: (label) => stopped.push(label) });
  const info = { peerLabel: "Vet", peerOrigin: "a.example" };
  await assert.rejects(gate.decide({ ...info, requestText: "How bad is it? ".repeat(12) }), /under 140 characters/);
  assert.deepEqual(stopped, []);
  await assert.rejects(gate.decide({ ...info, requestText: "The alarm code is 1234. ".repeat(12) }), /nothing was sent/);
  assert.deepEqual(stopped, ["Vet"]);
});

test("an empty line in the envelope does not block everything", () => {
  assert.equal(outgoingProblem("Is 50 g bad?", ["", "5820"]), null);
});

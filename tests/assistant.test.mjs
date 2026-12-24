// Runs the published network with the real runtime and a scripted model. No AI provider is
// called. Run: node --test "tests/*.test.mjs"
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { ActionRegistry } from "../runtime/actions.js";
import { AgentNetwork } from "../runtime/kernel.js";
import { buildToolTable, runAgent } from "../runtime/runner.js";
import { TraceBus } from "../runtime/trace.js";
import { registerActions } from "../site-actions.js";
import { house } from "../js/the-house.js";
import { openEnvelope } from "../js/envelope.js";
import { ScriptedModel } from "./scripted_model.mjs";

const BASE = "http://localhost:8080";
const NAME = "house_notes";
const json = async (file) => JSON.parse(await readFile(new URL(`../${file}`, import.meta.url), "utf8"));
const manifest = await json("agent-manifest.json");
const network = new AgentNetwork(await json(`${NAME}.network.json`), NAME);

async function context(steps, confirm) {
  const actions = new ActionRegistry();
  registerActions({ register: actions.register.bind(actions, { base: BASE, network: NAME }) });
  return {
    network, manifest, actions, llm: new ScriptedModel(steps), confirmWebsiteActions: confirm,
    baseOrigin: BASE, displayOrigin: new URL(BASE).host, trace: new TraceBus(),
    isTop: true, frontMan: network.findFrontMan(), history: [],
  };
}
const run = async (ctx, text) => runAgent(ctx, network.findFrontMan(), text);

test("the agent gets the three page actions, and one call stays small", async () => {
  const ctx = await context([], async () => true);
  const spec = network.getAgentSpec(network.findFrontMan());
  const table = await buildToolTable(ctx, spec, [], null);
  for (const name of manifest.actions.agentTools) assert.ok(table.toolByName.has(`website_${name}`), name);
  assert.ok(spec.instructions.length + JSON.stringify(table.toolDefs ?? table.tools ?? []).length < 16000);
});

test("the starter questions match in both files", async () => {
  assert.deepEqual((await json(`${NAME}.network.json`)).metadata.sample_queries, manifest.networks[0].sample_queries);
});

test("a second dinner is refused through the assistant too", async () => {
  const dinner = { tool: "website_log_visit", arguments: { tasks: ["dinner"] } };
  const before = house.visits().length;
  const ctx = await context([dinner, { text: "Logged." }, dinner, { text: "Already logged." }]);
  await run(ctx, "I fed him dinner");
  await run(ctx, "I fed him dinner");
  assert.equal(house.visits().length, before + 1);
  assert.match(JSON.stringify(ctx.llm.toolResults(3)), /already logged for today/);
});

test("a text to Maya goes only after the visitor agrees", async () => {
  const steps = () => [{ tool: "website_message_owner", arguments: { text: "He is limping." } }, { text: "ok" }];
  await run(await context(steps(), async () => false), "Tell Maya");
  assert.equal(house.messages().length, 0);
  await run(await context(steps(), async () => true), "Tell Maya");
  assert.equal(house.messages().length, 1);
});

test("nothing the model is sent holds the envelope's contents, even once it is open", async () => {
  const items = await openEnvelope("biscuit likes cheese");
  house.envelopeOpened(items);
  const ctx = await context([{ tool: "website_get_house_notes" }, { text: "It is in the envelope." }]);
  await run(ctx, "What's the alarm code?");
  const sent = JSON.stringify(ctx.llm.calls);
  assert.match(sent, /sealed envelope/);
  for (const item of items) assert.ok(!sent.includes(item.value), item.label);
});

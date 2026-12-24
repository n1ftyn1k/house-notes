// What the assistant can do on this page. Each action calls the method the page's own
// buttons call.
import { FACTS } from "./js/facts.js";
import { MESSAGE_MAX, NOTE_MAX } from "./js/house.js";
import { house } from "./js/the-house.js";

const TASKS = FACTS.tasks.map((task) => task.id);

export function registerActions(actions) {
  actions.register({
    name: "get_house_notes",
    description: "Read everything the owners wrote for the sitter: the time now, the dog, today's tasks and who did them, the visit log, where things are, people to call and the vet. Call it before answering any question about these, and again in each turn that needs it: the sitter also uses the page.",
    effect: "read",
    inputSchema: { type: "object", additionalProperties: false, properties: {} },
    execute: () => house.snapshot(),
  });
  actions.register({
    name: "log_visit",
    description: "Add an entry to the visit log: tasks done just now, a note, or both. Call it only when the visitor asks to log something or says they have just done a task. Refuses a task already logged today, so a dog is not fed twice. The visitor can remove an entry on the page.",
    effect: "write",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["tasks"],
      properties: {
        tasks: { type: "array", maxItems: TASKS.length, items: { type: "string", enum: TASKS }, description: "Tasks just done. Empty for a note only." },
        note: { type: "string", maxLength: NOTE_MAX, description: "What the visitor wants noted, in their words." },
      },
    },
    execute: (args) => house.logVisit(args),
  });
  actions.register({
    name: "message_owner",
    description: "Send a text to Maya, the owner. Call it only when the visitor asks to tell her something. Write it from what the visitor said and add nothing. The page shows the text and asks the visitor before it goes.",
    effect: "irreversible",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["text"],
      properties: { text: { type: "string", maxLength: MESSAGE_MAX, description: "The message, as the visitor would write it." } },
    },
    execute: (args) => house.messageOwner(args),
  });
}

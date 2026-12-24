// The one HouseNotes the page, the assistant's actions and its dialogs share.
import { HouseNotes } from "./house.js";

const blocked = { getItem: () => null, setItem: () => {} };

function browserStorage() {
  try {
    return globalThis.localStorage ?? blocked;
  } catch {
    return blocked; // some privacy settings throw on the first read
  }
}

export const house = new HouseNotes({ storage: browserStorage() });

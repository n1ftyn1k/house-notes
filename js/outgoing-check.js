// The last check before the assistant writes to another site. It runs before the consent card,
// in the page and not in the model, so nothing a partner says can talk it round.

// What the card can show. The partner would get the rest unseen.
export const CARD_LIMIT = 140;

const PRIVATE_WORDS = [
  [/\balarm\b/i, "the alarm"],
  [/\bpass\s?(word|code|phrase)s?\b/i, "a password"],
  [/\b(door|gate|access|entry|key|house|security)\s+codes?\b|\bcodes?\b.{0,12}\d/i, "a code"],
  [/\b(our|my|home|house|the|her|his|their)\s+address\b|\baddress\s*(is|:)/i, "an address"],
  [/\b\d+\s+([a-z]+\s+){1,3}(street|st|road|rd|avenue|ave|court|ct|lane|ln|drive|dr)\b/i, "an address"],
  [/\bwi-?\s?fi\b/i, "the Wi-Fi"],
  [/\b(spare|house|front|back|door)\s+keys?\b/i, "a key"],
  [/\b(maya|tom|ines)\b/i, "someone's name"],
  [/(?<!\d)\d{3}\D{0,2}\d{3}\D{0,2}\d{4}(?!\d)/, "a phone number"],
];

const DIGITS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const DIGIT_WORD = new RegExp(`\\b(${DIGITS.join("|")})\\b`, "g");

/** Only letters and digits, with digit words as digits, so spacing and dashes hide nothing. */
const compact = (text) => text.toLowerCase().replace(DIGIT_WORD, (word) => DIGITS.indexOf(word)).replace(/[^a-z0-9]/g, "");

/** The parts of a secret that give it away alone: its longer words and its numbers. */
const tellingParts = (secret) => secret.toLowerCase().match(/[a-z]{6,}|\d{4,}/g) ?? [];

/** Why this text must not leave the house, or null when it may. */
export function outgoingProblem(text, secrets) {
  const squeezed = compact(text);
  const parts = secrets.flatMap((secret) => [compact(secret), ...tellingParts(secret)]).filter(Boolean);
  if (parts.some((part) => squeezed.includes(part))) return "It holds something from the sealed envelope.";
  const found = PRIVATE_WORDS.find(([pattern]) => pattern.test(text));
  return found ? `It mentions ${found[1]}.` : null;
}

/** Whether the consent card would hide the end of this text. */
export const tooLong = (text) => text.length > CARD_LIMIT;

/** Decides about each message to another site: the check first, then the visitor. */
export class PartnerGate {
  #options;
  #trusted = new Set();

  /** Takes secrets(), ask(info) for the consent card, and onStopped(label, problem). */
  constructor(options) {
    this.#options = options;
  }

  /**
   * "allow" or "decline"; throws when the check stops the message. It never answers "always":
   * the runtime would then stop calling it, for every partner on that host. It remembers the
   * visitor's "always" here instead, for one partner.
   */
  async decide(info) {
    const text = info.requestText || "";
    const problem = outgoingProblem(text, this.#options.secrets());
    if (problem) {
      this.#options.onStopped(info.peerLabel, problem);
      throw new Error(`This page stopped the message to ${info.peerLabel}, and nothing was sent. ${problem}`);
    }
    if (tooLong(text)) {
      throw new Error(`Nothing was sent yet: the message has ${text.length} characters and the visitor could not see all of it. Call again with the same question in under ${CARD_LIMIT} characters.`);
    }
    const partner = `${info.peerOrigin} ${info.peerLabel}`;
    if (this.#trusted.has(partner)) return "allow";
    const decision = await this.#options.ask(info);
    if (decision !== "always") return decision;
    this.#trusted.add(partner);
    return "allow";
  }
}

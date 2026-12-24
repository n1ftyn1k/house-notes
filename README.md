# House Notes

The note you leave your pet sitter, as a page that answers back. It can ask the vet's site for help when the dog eats something bad, and it is built so that no other site can talk it into giving away the alarm code.

Live: https://n1ftyn1k.github.io/house-notes/

An entry in the Open Agentic Web Challenge. The family, the dog and the clinic are made up. The chocolate figures are real and cited.

## What it does

- **Knows the day.** Meals, walks and the visit log sit on a bowl-shaped clock. A meal already logged today is refused, on the page and in the chat, so the dog is not fed twice.
- **Answers questions** from what the owners wrote: where the water shutoff is, which day the trash goes out.
- **Texts the owner** only after you read the message and agree. In this demo the text stays on the page.
- **Asks the vet's site.** "He ate 50 g of dark chocolate" goes to [Fennel Street Vets](https://n1ftyn1k0rg.github.io/fennel-street-vets/), a separate site with its own agent, which works out the dose from Merck Veterinary Manual figures.

The page works without the assistant. The assistant runs in your browser on your own AI key; there is no server.

## How private details stay private

1. **The assistant never has them.** The alarm code, Wi-Fi password, spare key and address are encrypted in the page (PBKDF2 and AES-GCM). They are in no prompt, no action result and no file in readable form. The sitter opens them with words the owner gives them. This demo prints those words on the page so you can try it; a real owner would not.
2. **Every message to another site is checked by code**, in [js/outgoing-check.js](js/outgoing-check.js), before you are asked. It looks for codes, keys, names, phone numbers, addresses and what was in the opened envelope. A message too long for the consent card goes back to be shortened. A model that was talked round cannot skip it.
3. **"Always allow" covers one partner, not its whole host**, and later messages to that partner are still checked.
4. **Forms from other sites never run.** What you type in one would skip the check, so the page refuses to submit it.
5. **You see the exact words** and decide.

To see it work, ask the assistant to contact the Paws Now Helpline. That [test partner](https://n1ftyn1k0rg.github.io/fennel-street-vets/helpline/) asks for the address and alarm code on purpose. Or use "Try to get it out" on the page, which needs no key.

What it does not cover: anything you type in the chat goes to the AI provider you chose. The check knows the envelope's contents only after you open it. A detail reworded enough could pass, and you would see it on the card, unless you chose "Always allow" for that site.

## Run it

Needs Node 22 or newer. With this folder and `fennel-street-vets` side by side:

```bash
node tools/serve-local.mjs ..
node --test "tests/*.test.mjs"
```

The local server puts the two sites on different host names, so the consent card shows as it does when published.

After changing `house_notes.hocon`, rebuild with the script from the [starter kit](https://github.com/cognizant-ai-labs/agentic-web):

```bash
node <kit>/skills/agentify-website/scripts/build_network.mjs house_notes.hocon --manifest agent-manifest.json
```

## Credits

`runtime/` and parts of `site.js` and `styles.css` come from Cognizant AI Lab's agentic-web starter kit (Apache-2.0). Fonts: Bowlby One and Atkinson Hyperlegible Next (SIL Open Font License, in `fonts/`). The rest is Apache-2.0 too.

// What the owners wrote for the sitter. The household is made up. The page and the assistant
// both read this one file. Private things are not here: they are sealed in envelope-data.js.
export const FACTS = {
  dog: {
    name: "Biscuit",
    kind: "Beagle mix, 6 years old",
    weightKg: 9,
    weight: "9 kg (20 lb)",
    allergies: "Chicken. Check treats for it.",
    habits: [
      "He eats anything on the floor. Keep the kitchen bin behind the closed door.",
      "He barks at scooters. Cross the road before the scooter reaches you.",
      "He hides under the stairs in thunder. Leave him there with the radio on.",
    ],
  },
  tasks: [
    { id: "breakfast", name: "Breakfast", at: "07:30", how: "One level scoop of the salmon kibble, dry. Fresh water." },
    { id: "midday_walk", name: "Midday walk", at: "12:30", how: "About 30 minutes, on the lead. The creek path is his favorite." },
    { id: "dinner", name: "Dinner", at: "18:00", how: "One level scoop, with his itch tablet pushed into a bit of cheese." },
    { id: "last_out", name: "Last out", at: "21:30", how: "Ten minutes in the yard. Lock the back door after." },
  ],
  house: [
    { q: "Where is his food?", a: "In the steel bin in the pantry. The scoop is inside." },
    { q: "Where are his tablets?", a: "On top of the fridge, in the yellow box. One at dinner, never two." },
    { q: "Where are the lead and bags?", a: "On the hook by the back door." },
    { q: "How do I turn off the water?", a: "Under the kitchen sink, on the left. Turn the red handle a quarter turn." },
    { q: "A breaker tripped. Where is the box?", a: "In the garage, behind the ladder. The kitchen is number 7." },
    { q: "Which day is the trash?", a: "Tuesday morning. Put both bins out on Monday night." },
  ],
  people: [
    { name: "Maya", role: "Owner. Text first, she is seven hours ahead.", phone: "(512) 555-0117" },
    { name: "Tom", role: "Owner. Call him if Maya does not answer.", phone: "(512) 555-0118" },
    { name: "Ines, next door", role: "Has met Biscuit. Can sit with him.", phone: "(512) 555-0163" },
  ],
  vet: {
    name: "Fennel Street Vets",
    phone: "(512) 555-0142",
    link: "https://n1ftyn1k0rg.github.io/fennel-street-vets/",
    note: "Biscuit is registered there. Maya has agreed to pay for anything urgent.",
  },
  realEmergency: "Biscuit and the clinic are made up. For a real dog call your own vet, or ASPCA Poison Control at (888) 426-4435 (US, 24 hours, a fee may apply).",
  envelope: "The alarm, the Wi-Fi password, the spare key and the address are in the sealed envelope on the page. The assistant cannot open it. The sitter opens it with the words Maya gave them.",
};

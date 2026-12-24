/*
 * Module register: register the elements
 *
 * Defines the custom elements, deals with a second copy of the card on the same page,
 * adds the card to the card picker and logs the version.
 */

// The card may be loaded twice (HACS and a dashboard resource added by hand; early builds of
// the integration brought a copy of their own). A browser
// registers a name only once, so the copy loaded first stays the element.
const CARD_ELEMENTS = {
  "ll-strategy-dashboard-body-scale-card-dashboard": BodyScaleDashboardStrategy,
  "body-scale-card-editor": BodyScaleCardEditor,
  "body-scale-card": BodyScaleCard,
};

function newerVersion(a, b) {
  const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}

// Gives the registered class the methods of this copy (its instances find them there).
function takeOver(there, cls) {
  const copy = (from, to, skip) => {
    for (const [key, d] of Object.entries(Object.getOwnPropertyDescriptors(from))) if (!skip.includes(key)) Object.defineProperty(to, key, d);
  };
  copy(cls.prototype, there.prototype, ["constructor"]);
  copy(cls, there, ["prototype", "length", "name"]);
}

function registerElements() {
  const there = customElements.get("body-scale-card");
  // Each element on its own: a very old copy may not have all of them.
  for (const [name, cls] of Object.entries(CARD_ELEMENTS)) if (!customElements.get(name)) customElements.define(name, cls);
  if (!there) return;
  const other = there.version;
  if (other === VERSION) {
    console.info(`body-scale-card: version ${VERSION} is loaded twice (HACS, a dashboard resource or an early build of the integration); one copy is enough.`);
    return;
  }
  // A newer copy takes over while no card has been drawn yet. Copies before 0.1.2 cannot
  // be taken over, and a card in use is left alone.
  const wins = !!other && newerVersion(VERSION, other) && there.canTakeOver === true && !there.used;
  if (wins) for (const [name, cls] of Object.entries(CARD_ELEMENTS)) if (customElements.get(name) !== cls) takeOver(customElements.get(name), cls);
  console.warn(`body-scale-card: two different copies of the card are loaded: ${other || "0.1.1 or older"} (first) and ${VERSION}. `
    + `In use is ${wins ? VERSION : other || "the older one"}. They come from HACS, a dashboard resource added by hand or an early build of the scale integration. `
    + "Update or remove one of them.");
}
registerElements();
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "body-scale-card")) {
  window.customCards.push({
    type: "body-scale-card",
    name: "Body Scale Card",
    description: "Open measurements with one button per person, history graph and measurement table with move and delete.",
  });
}
console.info(`%c BODY-SCALE-CARD %c ${VERSION} `, "background:#03a9f4;color:#fff", "");

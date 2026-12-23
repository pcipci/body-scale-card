/*
 * Module global-options: settings shared by all cards of a user
 *
 * Reference, compare, baby age, blink tolerance and the consent to load the growth data are kept in Home Assistant user data
 * (frontend/set_user_data) and written by the editor. The card's own YAML wins over them.
 */

// Options that hold for every card of a user: kept in Home Assistant's user data
// (frontend/set_user_data, key "body_scale_card"), written by the editor. A card's
// own YAML wins over it.
const GLOBAL_KEYS = ["reference", "compare_references", "baby_max_months", "blink_tolerance_kg", "growth_who", "growth_kh"];
const GLOBAL_STORE_KEY = "body_scale_card";
// Key of the settings before the card was renamed; taken over once.
const OLD_STORE_KEY = "renpho_scale_card";
const globalOptions = { values: {}, loaded: false, loading: false, retryAt: 0, saving: Promise.resolve(), cards: new Set() };
// A translation arrived (loaded from its file): draw the open cards again.
i18nListeners.add(() => globalOptions.cards.forEach((c) => { if (c._config && c._hass) c._render(); }));

// What is stored now; throws when Home Assistant does not answer.
async function readGlobalOptions(hass) {
  const get = async (key) => (await hass.callWS({ type: "frontend/get_user_data", key }))?.value;
  const values = await get(GLOBAL_STORE_KEY);
  // Saved once, even if everything was set back to its default: that counts.
  if (values) return values;
  // Never saved under the new key: take over the old settings once.
  const old = await get(OLD_STORE_KEY);
  if (!old || !Object.keys(old).length) return {};
  hass.callWS({ type: "frontend/set_user_data", key: GLOBAL_STORE_KEY, value: old }).catch(() => {});
  return old;
}

const drawGlobalOptions = () => globalOptions.cards.forEach((c) => c._render?.());

function loadGlobalOptions(hass) {
  if (globalOptions.loaded || globalOptions.loading || !hass?.callWS || Date.now() < globalOptions.retryAt) return;
  globalOptions.loading = true;
  readGlobalOptions(hass)
    .then((values) => {
      // A change made meanwhile has already read (and written) the newer ones.
      if (!globalOptions.loaded) globalOptions.values = values;
      globalOptions.loaded = true;
    })
    // Not loaded: asked again with one of the next updates.
    .catch(() => { globalOptions.retryAt = Date.now() + RETRY_MS; })
    .finally(() => {
      globalOptions.loading = false;
      drawGlobalOptions();
    });
}

// Changes only the options named (undefined = back to the default). The stored ones are
// read first, so a failed load or another device's change is never overwritten.
function saveGlobalOptions(hass, changes) {
  const apply = (values) => Object.fromEntries(Object.entries({ ...values, ...changes }).filter(([, v]) => v !== undefined));
  const run = async () => {
    const before = globalOptions.values;
    globalOptions.values = apply(before);
    drawGlobalOptions();
    try {
      const values = apply(await readGlobalOptions(hass));
      await hass.callWS({ type: "frontend/set_user_data", key: GLOBAL_STORE_KEY, value: values });
      globalOptions.values = values;
      globalOptions.loaded = true;
    } catch (err) {
      globalOptions.values = before;
      throw err;
    } finally {
      drawGlobalOptions();
    }
  };
  // One after the other.
  const job = globalOptions.saving.then(run);
  globalOptions.saving = job.catch(() => {});
  return job;
}

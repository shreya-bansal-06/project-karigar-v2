// Turns a spoken locality into coordinates using the Google Maps Geocoding API (key stays on the server).
// Without a key, or if Google cannot answer, only the demo localities in matching.js are recognised.
const { geo } = require("./matching");

const MAX_AGE = 30 * 24 * 60 * 60 * 1000; // Google allows caching coordinates for 30 days at most
const BROAD = /^(country|administrative_area_level_\d)$/;
const cache = new Map();
const isFresh = (point) => !!point && Date.now() - point.at < MAX_AGE;

async function google(text) {
  const city = process.env.SERVICE_CITY || "Ludhiana, Punjab, India";
  const query = new URLSearchParams({
    address: `${text}, ${city}`,
    region: "in",
    language: "en",
    key: process.env.GOOGLE_MAPS_API_KEY,
  });
  const res = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?${query}`, {
    signal: AbortSignal.timeout(5000),
  });
  const body = await res.json();
  if (body.status === "ZERO_RESULTS") return null;
  if (body.status !== "OK") throw new Error(`${body.status} ${body.error_message || ""}`);
  const r = body.results[0],
    name = r.address_components[0].long_name;
  // When Google does not know the area it returns the whole city or state: that is not a location
  if (r.types.some((t) => BROAD.test(t)) || name.toLowerCase() === city.split(",")[0].toLowerCase())
    return null;
  const { lat, lng } = r.geometry.location;
  return { n: name, la: lat, ln: lng };
}

async function locate(text) {
  const key = String(text || "")
    .trim()
    .toLowerCase();
  if (!key) return null;
  if (isFresh(cache.get(key))) return cache.get(key);
  let found = null;
  if (process.env.GOOGLE_MAPS_API_KEY) {
    try {
      found = await google(key);
    } catch (e) {
      console.error("Google geocoding failed:", e.message);
    }
  }
  const demo = !found && geo(key);
  if (demo) found = { n: demo.n, la: demo.la, ln: demo.ln };
  if (!found) return null;
  const point = { ...found, at: Date.now() };
  cache.set(key, point);
  return point;
}

module.exports = { locate, isFresh };

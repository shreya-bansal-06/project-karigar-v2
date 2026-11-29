// Location gazetteer + provider ranking. Coordinates are approximate demo values for Ludhiana localities.
const LOCS = [
  ["Model Town", 30.8973, 75.8372, "model town|मॉडल टाउन|ਮਾਡਲ ਟਾਊਨ"],
  ["Sarabha Nagar", 30.8872, 75.8222, "sarabha|सराभा|ਸਰਾਭਾ"],
  ["BRS Nagar", 30.8837, 75.8419, "brs nagar|बीआरएस|ਬੀਆਰਐਸ"],
  ["Civil Lines", 30.91, 75.863, "civil lines|सिविल लाइन|ਸਿਵਲ ਲਾਈਨ"],
  ["Pakhowal Road", 30.867, 75.81, "pakhowal|पखोवाल|ਪੱਖੋਵਾਲ"],
  ["Dugri", 30.88, 75.804, "dugri|दुगरी|ਦੁੱਗਰੀ"],
  ["Haibowal", 30.905, 75.828, "haibowal|हैबोवाल|ਹੈਬੋਵਾਲ"],
  ["Chaura Bazaar", 30.912, 75.857, "chaura|चौड़ा|ਚੌੜਾ"],
].map(([n, la, ln, a]) => ({ n, la, ln, a: a.split("|") }));

const geo = (t) => {
  t = String(t || "").toLowerCase();
  return LOCS.find((l) => l.a.some((a) => t.includes(a))) || null;
};
const haversineKm = (a, b) => {
  const r = Math.PI / 180,
    x =
      Math.sin(((b.la - a.la) * r) / 2) ** 2 +
      Math.cos(a.la * r) * Math.cos(b.la * r) * Math.sin(((b.ln - a.ln) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
};

// Filter: same trade, not busy, available. Score: 100 - 8*km + 1.5*min(years,15). Unknown locations get an estimated distance.
function rank(req, providers) {
  const g = geo(req.loc);
  return providers
    .filter((p) => p.service === req.service && !p.busy && p.avail !== "Not today")
    .map((p) => {
      const pg = geo(p.loc),
        known = !!(g && pg);
      const km = known
        ? haversineKm(g, pg)
        : String(p.loc).toLowerCase() === String(req.loc).toLowerCase()
          ? 0.5
          : 6;
      return {
        p,
        d: +km.toFixed(1),
        s: Math.round(100 - km * 8 + Math.min(p.years || 0, 15) * 1.5),
        known,
      };
    })
    .sort((a, b) => b.s - a.s);
}
module.exports = { LOCS, geo, rank };

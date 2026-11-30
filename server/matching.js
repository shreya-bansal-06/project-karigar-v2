// Location gazetteer + provider ranking. The list below is a fallback used when Google Maps is unavailable.
const LOCS = [
  ["Model Town", 30.8973, 75.8372, "model town|मॉडल टाउन|ਮਾਡਲ ਟਾਊਨ"],
  ["Sarabha Nagar", 30.8872, 75.8222, "sarabha|सराभा|ਸਰਾਭਾ"],
  ["BRS Nagar", 30.8837, 75.8419, "brs nagar|bhai randhir singh|बीआरएस|ਬੀਆਰਐਸ"],
  ["Civil Lines", 30.91, 75.863, "civil lines|सिविल लाइन|ਸਿਵਲ ਲਾਈਨ"],
  ["Pakhowal Road", 30.867, 75.81, "pakhowal|पखोवाल|ਪੱਖੋਵਾਲ"],
  ["Dugri", 30.88, 75.804, "dugri|दुगरी|ਦੁੱਗਰੀ"],
  ["Haibowal", 30.905, 75.828, "haibowal|हैबोवाल|ਹੈਬੋਵਾਲ"],
  ["Chaura Bazaar", 30.912, 75.857, "chaura|चौड़ा|ਚੌੜਾ"],
  ["Ghumar Mandi", 30.9015, 75.834, "ghumar|घुमार|ਘੁਮਾਰ"],
  ["Aggar Nagar", 30.887, 75.799, "aggar|अग्र|ਅਗਰ"],
  ["Ferozepur Road", 30.894, 75.808, "ferozepur|फिरोजपुर|ਫਿਰੋਜ਼ਪੁਰ"],
  ["PAU", 30.901, 75.815, "pau|agricultural|कृषि|ਯੂਨੀਵਰਸਿਟੀ"],
  ["Ludhiana Junction", 30.913, 75.852, "railway|station|junction|स्टेशन|ਸਟੇਸ਼ਨ"],
  ["Clock Tower", 30.911, 75.855, "clock tower|ghanta ghar|घंटा घर|ਘੰਟਾ ਘਰ"],
  ["Kitchlu Nagar", 30.916, 75.827, "kitchlu|किचलू|ਕਿਚਲੂ"],
  ["Tagore Nagar", 30.908, 75.838, "tagore|टैगोर|ਟੈਗੋਰ"],
  ["Focal Point", 30.883, 75.908, "focal point|फोकल|ਫੋਕਲ"],
  ["Gill Road", 30.876, 75.861, "gill|गिल|ਗਿੱਲ"],
  ["Shimlapuri", 30.868, 75.865, "shimlapuri|शिमलापुरी|ਸ਼ਿਮਲਾਪੁਰੀ"],
  ["Dhandari Kalan", 30.865, 75.925, "dhandari|ढंडारी|ਢੰਡਾਰੀ"],
  ["Sector 32", 30.902, 75.903, "sector 32|chandigarh road|चंडीगढ़|ਚੰਡੀਗੜ੍ਹ"],
  ["Samrala Chowk", 30.91, 75.882, "samrala|समराला|ਸਮਰਾਲਾ"],
  ["Jalandhar Bypass", 30.938, 75.845, "jalandhar bypass|bypass|जालंधर|ਜਲੰਧਰ"],
  ["South City", 30.915, 75.775, "south city|साउथ सिटी|ਸਾਊਥ ਸਿਟੀ"],
  ["Kochar Market", 30.896, 75.829, "kochar|maya nagar|कोचर|ਕੋਚਰ"],
  ["Gurdev Nagar", 30.893, 75.833, "gurdev|गुरुदेव|ਗੁਰਦੇਵ"],
  ["Central Ludhiana", 30.905, 75.853, "central ludhiana|central city|city center"],
].map(([n, la, ln, a]) => ({ n, la, ln, a: a.split("|") }));

const geo = (t) => {
  if (!t) return null;
  if (typeof t === "object" && typeof t.la === "number" && typeof t.ln === "number") {
    return { n: t.n || `(${t.la.toFixed(3)}, ${t.ln.toFixed(3)})`, la: t.la, ln: t.ln };
  }
  const s = String(t).trim();
  const coordMatch = s.match(/^(-?\d+(\.\d+)?)[,\s]+(-?\d+(\.\d+)?)$/);
  if (coordMatch) {
    const la = parseFloat(coordMatch[1]),
      ln = parseFloat(coordMatch[3]);
    let closest = null,
      minD = Infinity;
    for (const l of LOCS) {
      const d = haversineKm({ la, ln }, l);
      if (d < minD) {
        minD = d;
        closest = l;
      }
    }
    return {
      n: closest && minD < 2.5 ? `${closest.n} (area)` : `Coord (${la.toFixed(3)}, ${ln.toFixed(3)})`,
      la,
      ln,
    };
  }
  const tLow = s.toLowerCase();
  return LOCS.find((l) => l.a.some((a) => tLow.includes(a))) || null;
};
const haversineKm = (a, b) => {
  const r = Math.PI / 180,
    x =
      Math.sin(((b.la - a.la) * r) / 2) ** 2 +
      Math.cos(a.la * r) * Math.cos(b.la * r) * Math.sin(((b.ln - a.ln) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
};

// Filter: same trade, not busy, available AND within MAX_KM (straight line). Score: 100 - 8*km + 1.5*min(years,15).
// A location that cannot be placed on the map is never matched.
const MAX_KM = 8;
function rank(req, providers) {
  const g = req.point || geo(req.loc);
  if (!g) return [];
  return providers
    .filter((p) => p.service === req.service && !p.busy && p.avail !== "Not today")
    .flatMap((p) => {
      const pg = p.point || geo(p.loc);
      const km = pg ? haversineKm(g, pg) : Infinity;
      if (km > MAX_KM) return [];
      const s = Math.round(100 - km * 8 + Math.min(p.years || 0, 15) * 1.5);
      return [{ p, d: +km.toFixed(1), s }];
    })
    .sort((a, b) => b.s - a.s);
}
module.exports = { LOCS, MAX_KM, geo, rank };

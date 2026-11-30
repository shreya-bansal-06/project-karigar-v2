const express = require("express"),
  fs = require("fs"),
  path = require("path");

// Load local environment variables; .env.example is documentation, not configuration.
function loadEnv() {
  for (const file of [".env", ".env.local"]) {
    const fullPath = path.join(__dirname, "..", file);
    if (fs.existsSync(fullPath)) {
      try {
        const text = fs.readFileSync(fullPath, "utf8");
        for (const line of text.split(/\r?\n/)) {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith("#")) continue;
          const idx = trimmed.indexOf("=");
          if (idx !== -1) {
            const k = trimmed.slice(0, idx).trim();
            const v = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
            if (k && !(k in process.env)) process.env[k] = v;
          }
        }
      } catch (e) {}
    }
  }
}
loadEnv();

const store = require("./store"),
  { rank, geo, LOCS, MAX_KM } = require("./matching"),
  { locate, isFresh, getGoogleStatus } = require("./geocode");

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "public")));

// ---- Server-sent events: phones and the dashboard subscribe here
const clients = new Set();
const emit = (type, data = {}) => {
  const m = `data: ${JSON.stringify({ type, ...data })}\n\n`;
  clients.forEach((r) => r.write(m));
};
const log = (msg) => {
  store.db.log.push({ t: new Date().toISOString(), msg });
  store.db.log = store.db.log.slice(-200);
  store.save();
  emit("state");
};
// A phone number leaves the server only if its owner agreed. Stored coordinates never leave it.
const pub = ({ phone, point, ...o }) => (o.sharePhone ? { ...o, phone } : o);
const view = () => {
  const { providers, requests, log } = store.db,
    forDashboard = ({ phone, ...o }) => ({ ...o, geo: o.point || geo(o.loc) });
  return {
    providers: providers.map(forDashboard),
    requests: requests.map(forDashboard),
    log: log.slice(-60),
    locations: LOCS,
  };
};
const findProvider = (id) => store.db.providers.find((p) => p.id === id);
const findRequest = (id) => store.db.requests.find((r) => r.id === id);
const str = (v) =>
  String(v ?? "")
    .trim()
    .slice(0, 200);

// Optional cloud speech-to-text key. The app works without it (browser speech is used) and reports "key not set".
const config = () => ({
  cloudStt: process.env.WISPR_API_KEY && process.env.WISPR_API_KEY !== "your_key_here" ? "configured" : "key not set",
  sttInUse: "browser (Web Speech API)",
  googleMaps: !!(process.env.GOOGLE_MAPS_API_KEY && process.env.GOOGLE_MAPS_API_KEY !== "your_key_here"),
  googleMapsStatus: typeof getGoogleStatus === "function" ? getGoogleStatus() : undefined,
});
const mobile = (v) => {
  const m = str(v).match(/^(?:\+91)?([6-9]\d{9})$/);
  return m ? "+91" + m[1] : null;
};
app.get("/api/config", (_, res) => res.json(config()));
app.get("/api/health", (_, res) => res.json({ ok: true }));
app.get("/api/state", (_, res) => res.json(view()));
app.get("/api/geocode", async (req, res) =>
  res.json({
    found: !!(await locate(str(req.query.q))),
    googleMapsStatus: getGoogleStatus(),
  }),
);
app.get("/api/events", (req, res) => {
  res.set({
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });
  res.flushHeaders();
  clients.add(res);
  req.on("close", () => clients.delete(res));
});

// ---- Provider registration (created by the voice agent)
async function addProvider(b) {
  const p = {
    id: store.id("P"),
    name: str(b.name),
    service: str(b.service).toLowerCase(),
    years: Number(b.years) || 0,
    loc: str(b.loc),
    avail: str(b.avail) || "Today",
    lang: ["en", "hi", "pa"].includes(b.lang) ? b.lang : "en",
    phone: mobile(b.phone),
    sharePhone: b.sharePhone === true,
    busy: false,
  };
  p.point = await locate(p.loc);
  store.db.providers.push(p);
  log(
    `Provider registered by voice: ${p.name}, ${p.service}, ${p.years}y, "${p.loc}" → ${p.point ? "mapped to " + p.point.n : "unmapped, will not be matched"}`,
  );
  return p;
}
app.post("/api/providers", async (req, res) => {
  const b = req.body || {};
  if (!str(b.name) || !str(b.service) || !str(b.loc) || !mobile(b.phone))
    return res.status(400).json({ error: "name, service, loc and a 10 digit phone are required" });
  res.status(201).json(pub(await addProvider(b)));
});
app.post("/api/providers/seed", async (_, res) => {
  const samples = [
    ["Ramesh", "plumber", 8, "Model Town", "hi"],
    ["Gurpreet", "plumber", 12, "Sarabha Nagar", "pa"],
    ["Sunil", "plumber", 5, "BRS Nagar", "hi"],
    ["Manjeet", "electrician", 10, "Civil Lines", "pa"],
  ];
  for (const [name, service, years, loc, lang] of samples)
    await addProvider({
      name,
      service,
      years,
      loc,
      lang,
      phone: "+919" + Math.floor(100000000 + Math.random() * 899999999),
      sharePhone: true,
    });
  res.json({ ok: true });
});

// ---- Customer requests + matching state machine: Searching → Calling <provider> → Confirmed | Unmatched
function callNext(r) {
  const c = r.candidates[r.cursor];
  if (!c || !Number.isFinite(c.km) || c.km > MAX_KM) {
    r.status = "Unmatched";
    log(`No provider within ${MAX_KM} km accepted ${r.id}`);
    return emit("unmatched", { request: pub(r) });
  }
  r.status = "Calling " + c.name;
  log(`Calling ${c.name} · ${c.km} km · score ${c.score}`);
  emit("incoming", { providerId: c.providerId, request: pub(r) });
}
app.post("/api/requests", async (req, res) => {
  const b = req.body || {};
  if (!["service", "loc", "name", "problem", "when"].every((k) => str(b[k])) || !mobile(b.phone))
    return res
      .status(400)
      .json({ error: "service, loc, name, problem, when and a 10 digit phone are required" });
  const r = {
    id: store.id("KR-"),
    service: str(b.service).toLowerCase(),
    problem: str(b.problem),
    loc: str(b.loc),
    when: str(b.when),
    name: str(b.name),
    phone: mobile(b.phone),
    sharePhone: b.sharePhone === true,
    lang: ["en", "hi", "pa"].includes(b.lang) ? b.lang : "en",
    status: "Searching",
    cursor: 0,
  };
  const point = await locate(r.loc);
  r.point = point;
  // Look up providers again if their saved coordinates are missing or older than 30 days
  for (const p of store.db.providers)
    if (p.service === r.service && !isFresh(p.point)) p.point = await locate(p.loc);
  r.candidates = (point ? rank({ ...r, point }, store.db.providers) : []).map((c) => ({
    providerId: c.p.id,
    name: c.p.name,
    km: c.d,
    score: c.s,
    result: null,
  }));
  store.db.requests.push(r);
  log(
    `Request ${r.id} created by voice: ${r.service} at "${r.loc}", ${r.when}. ${r.candidates.length} eligible provider(s) within ${MAX_KM} km.`,
  );
  res.status(201).json(pub(r));
  setTimeout(() => callNext(r), 1500);
});
app.post("/api/requests/:id/respond", (req, res) => {
  const r = findRequest(req.params.id),
    { providerId, accepted, reason } = req.body || {};
  const c = r && r.candidates[r.cursor];
  if (!c || c.providerId !== providerId)
    return res.status(409).json({ error: "not the active candidate" });
  if (accepted && (!Number.isFinite(c.km) || c.km > MAX_KM))
    return res.status(400).json({ error: `Cannot accept job: distance of ${c.km} km exceeds maximum limit of ${MAX_KM} km` });
  const p = findProvider(providerId);
  if (accepted) {
    c.result = "Accepted";
    p.busy = true;
    r.status = "Confirmed";
    r.providerId = p.id;
    r.provider = p.name;
    log(`${p.name} accepted ${r.id}. Calling customer ${r.name}.`);
    emit("confirmed", { request: pub(r), provider: pub(p) });
  } else {
    c.result = reason || "Declined";
    log(`${p.name}: ${c.result}`);
    r.cursor++;
    callNext(r);
  }
  store.save();
  res.json({ ok: true });
});
app.post("/api/reset", (_, res) => {
  store.reset();
  emit("state");
  res.json({ ok: true });
});

const PORT = process.env.PORT || 3000;
if (require.main === module)
  app.listen(PORT, () => console.log(`Karigar running at http://localhost:${PORT}`));
module.exports = app;

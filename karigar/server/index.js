const express = require("express"),
  path = require("path");
const store = require("./store"),
  { rank, geo, LOCS } = require("./matching");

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
const view = () => {
  const { providers, requests, log } = store.db,
    withGeo = (o) => ({ ...o, geo: geo(o.loc) });
  return {
    providers: providers.map(withGeo),
    requests: requests.map(withGeo),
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
  cloudStt: process.env.WISPR_API_KEY ? "configured" : "key not set",
  sttInUse: "browser (Web Speech API)",
});
app.get("/api/config", (_, res) => res.json(config()));
app.get("/api/health", (_, res) => res.json({ ok: true }));
app.get("/api/state", (_, res) => res.json(view()));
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
function addProvider(b) {
  const p = {
    id: store.id("P"),
    name: str(b.name),
    service: str(b.service).toLowerCase(),
    years: Number(b.years) || 0,
    loc: str(b.loc),
    avail: str(b.avail) || "Today",
    lang: ["en", "hi", "pa"].includes(b.lang) ? b.lang : "en",
    phone: str(b.phone),
    busy: false,
  };
  store.db.providers.push(p);
  log(
    `Provider registered by voice: ${p.name}, ${p.service}, ${p.years}y, "${p.loc}" → ${geo(p.loc) ? "mapped to " + geo(p.loc).n : "unmapped"}`,
  );
  return p;
}
app.post("/api/providers", (req, res) => {
  const b = req.body || {};
  if (!str(b.name) || !str(b.service) || !str(b.loc))
    return res.status(400).json({ error: "name, service and loc are required" });
  res.status(201).json(addProvider(b));
});
app.post("/api/providers/seed", (_, res) => {
  [
    ["Ramesh", "plumber", 8, "Model Town", "hi"],
    ["Gurpreet", "plumber", 12, "Sarabha Nagar", "pa"],
    ["Sunil", "plumber", 5, "BRS Nagar", "hi"],
    ["Manjeet", "electrician", 10, "Civil Lines", "pa"],
  ].forEach(([name, service, years, loc, lang]) =>
    addProvider({
      name,
      service,
      years,
      loc,
      lang,
      phone:
        "+91 9" + ((1000 + Math.random() * 8999) | 0) + " " + ((10000 + Math.random() * 89999) | 0),
    }),
  );
  res.json({ ok: true });
});

// ---- Customer requests + matching state machine: Searching → Calling <provider> → Confirmed | Unmatched
function callNext(r) {
  const c = r.candidates[r.cursor];
  if (!c) {
    r.status = "Unmatched";
    log(`No provider accepted ${r.id}`);
    return emit("unmatched", { request: r });
  }
  r.status = "Calling " + c.name;
  log(`Calling ${c.name} · ${c.km} km · score ${c.score}`);
  emit("incoming", { providerId: c.providerId, request: r });
}
app.post("/api/requests", (req, res) => {
  const b = req.body || {};
  if (!["service", "loc", "name", "problem", "when"].every((k) => str(b[k])))
    return res.status(400).json({ error: "service, loc, name, problem and when are required" });
  const r = {
    id: store.id("KR-"),
    service: str(b.service).toLowerCase(),
    problem: str(b.problem),
    loc: str(b.loc),
    when: str(b.when),
    name: str(b.name),
    phone: str(b.phone),
    lang: ["en", "hi", "pa"].includes(b.lang) ? b.lang : "en",
    status: "Searching",
    cursor: 0,
  };
  r.candidates = rank(r, store.db.providers).map((c) => ({
    providerId: c.p.id,
    name: c.p.name,
    km: c.d,
    score: c.s,
    known: c.known,
    result: null,
  }));
  store.db.requests.push(r);
  log(
    `Request ${r.id} created by voice: ${r.service} at "${r.loc}", ${r.when}. ${r.candidates.length} eligible provider(s).`,
  );
  res.status(201).json(r);
  setTimeout(() => callNext(r), 1500);
});
app.post("/api/requests/:id/respond", (req, res) => {
  const r = findRequest(req.params.id),
    { providerId, accepted, reason } = req.body || {};
  const c = r && r.candidates[r.cursor];
  if (!c || c.providerId !== providerId)
    return res.status(409).json({ error: "not the active candidate" });
  const p = findProvider(providerId);
  if (accepted) {
    c.result = "Accepted";
    p.busy = true;
    r.status = "Confirmed";
    r.providerId = p.id;
    r.provider = p.name;
    log(`${p.name} accepted ${r.id}. Calling customer ${r.name}.`);
    emit("confirmed", { request: r, provider: p });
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

// App wiring: dialogue flows (client) + REST/SSE (server). The server owns data, matching and the request state machine.
const PP = new Phone("p", $("#pp")),
  CP = new Phone("c", $("#cp"));
let S = { providers: [], requests: [], log: [], locations: [] };
const api = (url, body) =>
  fetch(url, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).then((r) => r.json());
const refresh = async () => {
  S = await api("/api/state");
  render();
};
async function run(ph, fn) {
  try {
    await fn(ph);
  } catch (e) {
    if (e.message != "end") console.error(e);
  }
}
async function slot(ph, d, k, q, f) {
  for (let i = 0; d[k] == null && i < 2; i++) {
    const a = await ph.ask(i ? P[ph.lang].again : q);
    d[k] = f(a);
    if (d[k] == null && i) d[k] = a.trim() || "?";
  }
}

// End the call politely when a required answer cannot be understood
async function giveUp(ph, message) {
  await ph.say(message);
  ph.end();
  throw Error("end");
}

// The trade must be one we support, so never save the raw sentence as the service
async function askTrade(ph, d, q) {
  for (let i = 0; d.service == null && i < 3; i++) d.service = detect(await ph.ask(q));
  if (!d.service) await giveUp(ph, P[ph.lang].noService);
}

// Accept an area only if the server can place it on the map
async function askLoc(ph, d, q) {
  for (let i = 0; i < 3; i++) {
    const loc = cleanLoc(await ph.ask(i ? P[ph.lang].badLoc : q));
    if (loc && (await api("/api/geocode?q=" + encodeURIComponent(loc))).found) return (d.loc = loc);
  }
  await giveUp(ph, P[ph.lang].noLoc);
}

// Phone number first, then a separate permission question: anything but a clear yes means no
async function askPhone(ph, d, shareQuestion) {
  const T = P[ph.lang];
  for (let i = 0; !d.phone && i < 3; i++)
    d.phone = parsePhone(await ph.ask(i ? T.badPhone : T.askPhone));
  if (!d.phone) await giveUp(ph, T.noPhone);
  let a = await ph.ask(shareQuestion);
  if (!isYes(a) && !isNo(a)) a = await ph.ask(`${T.again} ${shareQuestion}`);
  d.sharePhone = isYes(a) && !isNo(a);
}

// ---- Side 1: provider registers by phone call
async function provFlow(ph) {
  const T = P[ph.lang],
    d = {};
  let a = await ph.ask(T.pGreet);
  d.service = detect(a);
  if (/year|yrs|saal|साल|ਸਾਲ|experience|अनुभव|ਤਜਰਬਾ/i.test(a)) d.years = num(a);
  d.avail = availOf(a);
  await askTrade(ph, d, T.askService);
  await slot(ph, d, "name", T.askName, cleanName);
  await slot(ph, d, "years", T.askYears, num);
  await askLoc(ph, d, T.askLoc);
  await askPhone(ph, d, T.pShare);
  await slot(
    ph,
    d,
    "avail",
    T.askAvail,
    (a) => availOf(a) || (isNo(a) ? "Not today" : isYes(a) ? "Today" : null),
  );
  const c = await ph.ask(`${T.pPhone(d)} ${T.pConfirm(localize(ph.lang, d))}`);
  if (isNo(c) && !isYes(c)) {
    await ph.say(T.pRetry);
    return provFlow(ph);
  }
  await api("/api/providers", { ...d, lang: ph.lang });
  await ph.say(T.pSaved);
  await sleep(900);
  ph.end();
}

// ---- Side 3: consumer registers a need by phone call
async function consFlow(ph) {
  const T = P[ph.lang],
    d = {};
  let a = await ph.ask(T.cGreet);
  d.service = detect(a);
  d.when = availOf(a);
  d.problem = a.length > 28 ? a : null;
  await askTrade(ph, d, T.askServiceC);
  await slot(ph, d, "problem", T.askProblem, (a) => a.trim() || null);
  await askLoc(ph, d, T.askLocC);
  await slot(ph, d, "when", T.askWhen, availOf);
  await slot(ph, d, "name", T.askNameC, cleanName);
  await askPhone(ph, d, T.cShare);
  const c = await ph.ask(`${T.cPhone(d)} ${T.cConfirm(localize(ph.lang, d))}`);
  if (isNo(c) && !isYes(c)) {
    await ph.say(T.pRetry);
    return consFlow(ph);
  }
  try {
    await ph.say(T.cSaved(localize(ph.lang, d)));
    await sleep(900);
  } finally {
    ph.end();
    await api("/api/requests", { ...d, lang: ph.lang });
  }
}

// ---- Server events: the backend decides who to call next
async function onIncoming({ providerId, request: r }) {
  await refresh();
  const p = S.providers.find((x) => x.id == providerId);
  if (!p) return;
  while (PP.inCall) await sleep(500);
  PP.setLang(p.lang);
  let ok = false,
    reason = "Declined";
  if (!(await PP.incoming())) reason = "No answer";
  else {
    try {
      const T = P[p.lang],
        a = await PP.ask(T.ring(p, localize(p.lang, r)));
      ok = isYes(a) && !isNo(a);
      await PP.say(ok ? T.pThanks : T.pDecl);
    } catch (e) {
      reason = "Call dropped";
    }
    await sleep(700);
    PP.end();
  }
  if (ok)
    PP.sms(`Job ${r.id}: ${r.name}${r.phone ? ` (${r.phone})` : ""} at ${r.loc}. ${r.problem}`);
  await api(`/api/requests/${r.id}/respond`, { providerId: p.id, accepted: ok, reason });
}
async function notifyConsumer(r, textFn, smsText) {
  CP.setLang(r.lang);
  if (await CP.incoming()) {
    try {
      await CP.say(textFn());
    } catch (e) {}
    await sleep(700);
    CP.end();
  }
  if (smsText) CP.sms(smsText);
}
const onConfirmed = ({ request: r, provider: p }) =>
  notifyConsumer(
    r,
    () => P[r.lang].cCall(p, localize(r.lang, r)),
    `Confirmed! ${r.service} ${p.name}${p.phone ? ` (${p.phone})` : ""} will reach ${r.loc} ${r.when}. Ref ${r.id}.`,
  );
const onUnmatched = ({ request: r }) =>
  notifyConsumer(r, () => P[r.lang].noProv(localize(r.lang, r)));
const es = new EventSource("/api/events");
es.onmessage = (e) => {
  const m = JSON.parse(e.data);
  ({ state: refresh, incoming: onIncoming, confirmed: onConfirmed, unmatched: onUnmatched })[
    m.type
  ]?.(m);
};

// ---- Side 2: backend dashboard
const pt = (o) => {
  const g = o && o.geo;
  return g
    ? { x: ((g.ln - 75.79) / 0.09) * 400, y: ((30.92 - g.la) / 0.06) * 240 }
    : { x: 200, y: 120 };
};
function render() {
  $("#kp").textContent = S.providers.length;
  $("#kr").textContent = S.requests.length;
  $("#km").textContent = S.requests.filter((r) => r.status == "Confirmed").length;
  $("#tp").innerHTML =
    "<tr><th>Name</th><th>Work</th><th>Exp</th><th>Area</th><th>Status</th></tr>" +
    (S.providers
      .map(
        (p) =>
          `<tr><td>${esc(p.name)}</td><td>${esc(p.service)}</td><td>${p.years}y</td><td>${esc(p.loc)}</td><td>${esc(p.avail)}${p.busy ? " · busy" : ""}</td></tr>`,
      )
      .join("") ||
      '<tr><td colspan="5" class="mut">No providers yet. Call from the left phone.</td></tr>');
  $("#tr").innerHTML =
    "<tr><th>Ref</th><th>Work</th><th>Area</th><th>When</th><th>Status</th></tr>" +
    (S.requests
      .map(
        (r) =>
          `<tr><td>${r.id}</td><td>${esc(r.service)}</td><td>${esc(r.loc)}</td><td>${esc(r.when)}</td><td><span class="chip">${esc(r.status)}</span></td></tr>`,
      )
      .join("") ||
      '<tr><td colspan="5" class="mut">No requests yet. Call from the right phone.</td></tr>');
  const cur = [...S.requests].reverse().find((r) => r.candidates.length);
  $("#tc").innerHTML =
    "<tr><th>Provider</th><th>Km</th><th>Score</th><th>Result</th></tr>" +
    (cur
      ? cur.candidates
          .map(
            (c, i) =>
              `<tr class="${c.result == "Accepted" ? "win" : ""}"><td>${esc(c.name)}</td><td>${c.km}</td><td>${c.score}</td><td>${c.result || (i == cur.cursor ? "Calling now" : "Queued")}</td></tr>`,
          )
          .join("")
      : '<tr><td colspan="4" class="mut">Waiting for a request</td></tr>');
  $("#log").innerHTML = S.log
    .slice()
    .reverse()
    .map((l) => `<div><b>${l.t.slice(11, 19)}</b> ${esc(l.msg)}</div>`)
    .join("");
  let s =
    '<svg viewBox="0 0 400 240" role="img" aria-label="Map of providers and requests"><rect width="400" height="240" rx="8" fill="none" stroke="currentColor" opacity=".15"/>';
  S.locations.forEach((l) => {
    const p = pt({ geo: l });
    s += `<circle cx="${p.x}" cy="${p.y}" r="2.5" fill="currentColor" opacity=".35"/><text x="${p.x + 5}" y="${p.y + 3}" font-size="9" fill="currentColor" opacity=".55">${l.n}</text>`;
  });
  if (cur) {
    const c = cur.candidates[Math.min(cur.cursor, cur.candidates.length - 1)],
      pr = S.providers.find((p) => p.id == (cur.providerId || (c && c.providerId)));
    if (pr) {
      const a = pt(cur),
        b = pt(pr);
      s += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#ff9933" stroke-width="2" stroke-dasharray="5 4"/>`;
    }
  }
  S.providers.forEach((p) => {
    const q = pt(p);
    s += `<circle cx="${q.x}" cy="${q.y}" r="6" fill="#0f9d8a"/><text x="${q.x + 8}" y="${q.y - 6}" font-size="10" font-weight="700" fill="#0f9d8a">${esc(p.name)}</text>`;
  });
  S.requests.forEach((r) => {
    const q = pt(r);
    s += `<rect x="${q.x - 6}" y="${q.y - 6}" width="12" height="12" fill="#ff9933"/><text x="${q.x + 8}" y="${q.y + 16}" font-size="10" font-weight="700" fill="#ff9933">${esc(r.name)}</text>`;
  });
  $("#map").innerHTML =
    s +
    '</svg><div class="mut" style="font-size:12px"><span style="color:#0f9d8a">●</span> provider &nbsp; <span style="color:#ff9933">■</span> customer &nbsp; dashed = current match</div>';
}
$("#seed").onclick = () => api("/api/providers/seed", {});
$("#rst").onclick = () => api("/api/reset", {}).then(() => location.reload());
refresh();
api("/api/config").then((c) => {
  const maps = c.googleMaps ? "Google Maps" : "key not set, demo areas only";
  $("#cfg").textContent = `Cloud STT: ${c.cloudStt} · using ${c.sttInUse} · Maps: ${maps}`;
  $("#gm").textContent = c.googleMaps ? "Google Maps" : "";
});

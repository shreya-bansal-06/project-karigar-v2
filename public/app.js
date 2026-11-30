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
    const raw = await ph.ask(i ? P[ph.lang].badLoc : q);
    const loc = cleanLoc(raw) || (raw ? raw.trim() : null);
    if (loc) {
      const result = await api("/api/geocode?q=" + encodeURIComponent(loc));
      if (result.found) return (d.loc = loc);
      if (result.googleMapsStatus && !["configured", "not configured", "ZERO_RESULTS"].includes(result.googleMapsStatus))
        console.warn(`[Location] Google Maps geocoding status: ${result.googleMapsStatus}`);
    }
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
  const cand = r.candidates && r.candidates.find((c) => c.providerId === providerId);
  if (cand && cand.km > 8) {
    await api(`/api/requests/${r.id}/respond`, {
      providerId: p.id,
      accepted: false,
      reason: "Too far (> 8 km)",
    });
    return;
  }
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

// ---- Side 2: backend dashboard & simple real map
let map = null;
let markersLayer = null;
let routesLayer = null;

function initMap() {
  if (map || typeof L === "undefined") return;
  const el = $("#map");
  if (!el) return;
  el.innerHTML = "";

  map = L.map("map", {
    zoomControl: false,
    attributionControl: false,
  }).setView([30.897, 75.837], 13);

  L.control.zoom({ position: "topright" }).addTo(map);

  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
  }).addTo(map);

  markersLayer = L.layerGroup().addTo(map);
  routesLayer = L.layerGroup().addTo(map);

  window.addEventListener("resize", () => {
    if (map) map.invalidateSize();
  });
}

function updateMap(cur) {
  if (!map) {
    initMap();
    if (!map) return;
  }

  markersLayer.clearLayers();
  routesLayer.clearLayers();

  // Find active candidate or confirmed provider
  const c = cur && cur.candidates && cur.candidates[Math.min(cur.cursor, cur.candidates.length - 1)];
  const activeProvId = cur && (cur.providerId || (c && c.providerId));
  const isConfirmed = cur && cur.status === "Confirmed";
  const isCalling = cur && cur.status && cur.status.startsWith("Calling");

  // Show / hide legend matched indicator
  const leg = $("#matchLegend");
  if (leg) leg.style.display = (isConfirmed || isCalling) ? "inline-flex" : "none";

  // Gather items to place
  const items = [];
  S.providers.forEach((p) => {
    if (p.geo && typeof p.geo.la === "number" && typeof p.geo.ln === "number") {
      items.push({ type: "prov", data: p, la: p.geo.la, ln: p.geo.ln, isMatched: p.id === activeProvId && (isConfirmed || isCalling) });
    }
  });
  S.requests.forEach((r) => {
    if (r.geo && typeof r.geo.la === "number" && typeof r.geo.ln === "number") {
      items.push({ type: "cust", data: r, la: r.geo.la, ln: r.geo.ln, isMatched: cur && cur.id === r.id && (isConfirmed || isCalling) });
    }
  });

  // Anti-collision offset: if items share the same or very close coordinates, nudge them apart so names NEVER overlap
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const dLat = items[i].la - items[j].la;
      const dLng = items[i].ln - items[j].ln;
      const dist = Math.sqrt(dLat * dLat + dLng * dLng);
      if (dist < 0.0022) { // within ~200 meters
        // Gently offset along opposite directions
        const offset = 0.0012;
        if (items[i].type === "prov") {
          items[i].la += offset;
          items[i].ln -= offset;
          items[j].la -= offset;
          items[j].ln += offset;
        } else {
          items[i].la -= offset;
          items[i].ln += offset;
          items[j].la += offset;
          items[j].ln -= offset;
        }
      }
    }
  }

  // Draw connection route when matching or confirmed
  let activeProvPos = null;
  let activeCustPos = null;

  items.forEach((item) => {
    const isProv = item.type === "prov";
    const d = item.data;
    const isMatched = item.isMatched;

    if (isProv && item.data.id === activeProvId) activeProvPos = [item.la, item.ln];
    if (!isProv && cur && item.data.id === cur.id) activeCustPos = [item.la, item.ln];

    // Marker pin
    const pin = L.divIcon({
      className: `map-pin ${isProv ? "prov" : "cust"} ${isMatched ? "matched" : ""}`,
      iconSize: isMatched ? [16, 16] : [14, 14],
      iconAnchor: isMatched ? [8, 8] : [7, 7],
    });

    const m = L.marker([item.la, item.ln], { icon: pin }).addTo(markersLayer);

    // Anti-overlapping labels: Providers label goes TOP, Customer label goes BOTTOM
    m.bindTooltip(
      `<span class="map-label ${isProv ? "prov" : "cust"} ${isMatched ? "matched" : ""}">${esc(d.name)}</span>`,
      {
        permanent: true,
        direction: isProv ? "top" : "bottom",
        offset: isProv ? [0, -9] : [0, 9],
        className: "custom-tooltip-wrapper",
      },
    );

    // Click for details
    m.bindPopup(`
      <div style="font-size:12px;line-height:1.4">
        <b>${esc(d.name)}</b> (${isProv ? "Provider" : "Customer"})<br/>
        <b>Work:</b> ${esc(d.service)}<br/>
        <b>Area:</b> ${esc(d.loc)}<br/>
        ${isProv ? `<b>Exp:</b> ${d.years}y · <b>Status:</b> ${d.busy ? "Busy" : "Available"}` : `<b>Status:</b> ${d.status}`}
      </div>
    `);
  });

  // Draw line between provider and customer
  if (activeProvPos && activeCustPos) {
    const isSolid = isConfirmed;
    L.polyline([activeProvPos, activeCustPos], {
      color: isSolid ? "#0f9d8a" : "#ff9933",
      weight: isSolid ? 3.5 : 2.5,
      dashArray: isSolid ? null : "6 6",
      opacity: 0.9,
    }).addTo(routesLayer);

    // Midline badge
    const midLat = (activeProvPos[0] + activeCustPos[0]) / 2;
    const midLng = (activeProvPos[1] + activeCustPos[1]) / 2;
    const distText = c ? `${c.km} km` : "";
    const badgeText = isConfirmed ? `✓ Matched · ${distText}` : `Calling · ${distText}`;

    L.popup({
      closeButton: false,
      autoClose: false,
      closeOnClick: false,
      className: "midline-popup",
    })
      .setLatLng([midLat, midLng])
      .setContent(`<span class="mid-badge">${badgeText}</span>`)
      .addTo(routesLayer);
  }

  // Auto-fit bounds if we have points
  if (items.length > 0) {
    const bounds = items.map((it) => [it.la, it.ln]);
    map.fitBounds(bounds, { padding: [35, 35], maxZoom: 15 });
  }
}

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

  updateMap(cur);
}
$("#seed").onclick = () => api("/api/providers/seed", {});
$("#rst").onclick = () => api("/api/reset", {}).then(() => location.reload());
initMap();
refresh();
api("/api/config").then((c) => {
  const maps = c.googleMaps ? "Google Maps" : "key not set, demo areas only";
  $("#cfg").textContent = `Cloud STT: ${c.cloudStt} · using ${c.sttInUse} · Maps: ${maps}`;
  $("#gm").textContent = c.googleMaps ? "Google Maps" : "";
});

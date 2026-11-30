const test = require("node:test"),
  assert = require("node:assert");
const { rank, geo } = require("../server/matching");
const P = (id, loc, years, extra = {}) => ({
  id,
  name: id,
  service: "plumber",
  years,
  loc,
  avail: "Today",
  ...extra,
});

test("geo resolves English, Hindi and Punjabi aliases", () => {
  assert.equal(geo("mera ghar model town mein hai").n, "Model Town");
  assert.equal(geo("मॉडल टाउन").n, "Model Town");
  assert.equal(geo("ਸਰਾਭਾ ਨਗਰ").n, "Sarabha Nagar");
});
test("nearer provider ranks above a farther one", () => {
  const r = rank({ service: "plumber", loc: "Model Town" }, [
    P("far", "Dugri", 8),
    P("near", "Model Town", 8),
  ]);
  assert.equal(r[0].p.id, "near");
});
test("experience breaks ties between equally near providers", () => {
  const r = rank({ service: "plumber", loc: "Civil Lines" }, [
    P("junior", "Civil Lines", 2),
    P("senior", "Civil Lines", 12),
  ]);
  assert.equal(r[0].p.id, "senior");
});
test("busy, unavailable and wrong-trade providers are excluded", () => {
  const ps = [
    P("busy", "Dugri", 5, { busy: true }),
    P("off", "Dugri", 5, { avail: "Not today" }),
    P("elec", "Dugri", 5, { service: "electrician" }),
  ];
  assert.equal(rank({ service: "plumber", loc: "Dugri" }, ps).length, 0);
});
test("providers farther than 8 km or at unknown places are never matched", () => {
  const at = (la) => ({ point: { la, ln: 75.8 } });
  const r = rank({ service: "plumber", loc: "x", ...at(30.9) }, [
    P("inside", "a", 1, at(30.97)), // about 7.8 km
    P("outside", "b", 15, at(30.974)), // about 8.2 km
    P("unknown", "x", 15),
  ]);
  assert.deepEqual(
    r.map((c) => c.p.id),
    ["inside"],
  );
});
test("the 8 km limit is enforced at the boundary", () => {
  const origin = { la: 30.9, ln: 75.8 },
    atDistance = (km) => ({
      point: { la: origin.la + (km / 6371) * (180 / Math.PI), ln: origin.ln },
    });
  const r = rank({ service: "plumber", point: origin }, [
    P("inside", "unknown", 1, atDistance(7.99)),
    P("outside", "unknown", 1, atDistance(8.01)),
  ]);
  assert.deepEqual(
    r.map((c) => c.p.id),
    ["inside"],
  );
});

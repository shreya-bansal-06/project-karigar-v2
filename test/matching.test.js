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

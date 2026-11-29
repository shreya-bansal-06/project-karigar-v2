// Helpers + lightweight multilingual NLU (English, Hinglish, Hindi, Punjabi)
const $ = (s) => document.querySelector(s),
  esc = (s) =>
    String(s).replace(
      /[&<>"]/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
    ),
  sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SV = {
  plumber: "plumb|प्लंब|प्लम्ब|ਪਲੰਬ|नलसाज|pipe|leak|नल|ਨਲਕਾ",
  electrician: "electric|इलेक्ट|बिजली|ਇਲੈਕਟ|ਬਿਜਲੀ|bijli|wiring|switch",
  carpenter: "carpent|बढ़ई|बढ़ाई|बढई|ਤਰਖਾਣ|furniture",
  mechanic: "mechanic|मैकेनिक|ਮਕੈਨਿਕ|garage|bike|scooter",
  painter: "paint|पेंट|ਪੇਂਟ",
};
const detect = (t) => {
  t = t.toLowerCase();
  for (const k in SV) if (SV[k].split("|").some((w) => t.includes(w))) return k;
  return null;
};
const tok = (t) => t.toLowerCase().split(/[\s,.!?।]+/),
  wordSet = (s) => new Set(s.split(" "));
const NOS = wordSet("no nope nahi nahin nai na wrong नहीं नही ना ਨਹੀਂ ਨਹੀ ਨਾ"),
  YES = wordSet(
    "yes yeah yep ok okay sure correct right haan han haa ha theek thik ji confirm हाँ हां हा जी ठीक सही ਹਾਂ ਹਾ ਜੀ ਠੀਕ ਸਹੀ",
  ),
  NOW = wordSet("now abhi urgent jaldi asap अभी जल्दी ਹੁਣ ਹੁਣੇ"),
  TOM = wordSet("tomorrow kal कल ਕੱਲ ਕੱਲ੍ਹ"),
  TOD = wordSet("today aaj आज ਅੱਜ");
const isNo = (t) => tok(t).some((w) => NOS.has(w)),
  isYes = (t) => tok(t).some((w) => YES.has(w));
const availOf = (t) => {
  const k = tok(t);
  return k.some((w) => NOW.has(w))
    ? "Now"
    : k.some((w) => TOM.has(w))
      ? "Tomorrow"
      : k.some((w) => TOD.has(w))
        ? "Today"
        : null;
};
const NW = {};
"one ek एक ਇੱਕ|two do दो ਦੋ|three teen तीन ਤਿੰਨ|four char chaar चार ਚਾਰ|five paanch panch पांच पाँच ਪੰਜ|six chhe che छह छः ਛੇ|seven saat सात ਸੱਤ|eight aath आठ ਅੱਠ|nine nau नौ ਨੌਂ|ten das दस ਦਸ"
  .split("|")
  .forEach((g, i) => g.split(" ").forEach((w) => (NW[w] = i + 1)));
Object.assign(NW, { fifteen: 15, pandrah: 15, पंद्रह: 15, twenty: 20, bees: 20, बीस: 20 });
const num = (t) => {
  const m = t
    .replace(/[०-९]/g, (c) => c.charCodeAt(0) - 2406)
    .replace(/[੦-੯]/g, (c) => c.charCodeAt(0) - 2662)
    .match(/\d+/);
  if (m) return +m[0];
  for (const w of tok(t)) if (NW[w]) return NW[w];
  return /zero|शून्य|ਜ਼ੀਰੋ|fresh/i.test(t) ? 0 : null;
};
const cap = (s) => s.replace(/\b\p{L}/gu, (c) => c.toUpperCase());
const cleanName = (t) => {
  const s = t
    .replace(
      /my name is|i am|i'm|this is|mera naam|मेरा नाम|मेरा नाम|ਮੇਰਾ ਨਾਮ|ਮੇਰਾ ਨਾਂ|\bhai\b|\bmain\b|है|मैं|ਹੈ|ਮੈਂ/gi,
      " ",
    )
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .join(" ");
  return s ? cap(s) : null;
};
const cleanLoc = (t) =>
  t
    .replace(
      /\b(i|work|live|in|at|near|mein|me|hoon|hun|ke|paas|the|area|is|my|location|locality)\b|में|मैं|हूँ|हूं|काम|करता|ਵਿੱਚ|ਮੈਂ|ਕੰਮ/gi,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim() || null;
const fakePhone = () =>
  "+91 9" + ((1000 + Math.random() * 8999) | 0) + " " + ((10000 + Math.random() * 89999) | 0);

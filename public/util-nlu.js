// Helpers + lightweight multilingual NLU (English, Hinglish, Hindi, Punjabi)
const $ = (s) => document.querySelector(s),
  esc = (s) =>
    String(s).replace(
      /[&<>"]/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
    ),
  sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Speech-to-text spells the same word in different ways, so normalise before matching
const norm = (t) =>
  t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u093c\u0a3c\u200c\u200d]/g, "") // nukta, zero-width joiners
    .replace(/\u0901/g, "\u0902") // Hindi chandrabindu -> bindi
    .replace(/\u0a70/g, "\u0a02"); // Punjabi tippi -> bindi
// Order matters: carpenter must come before painter, because "कारपेंटर" contains "पेंट"
const TRADES = {
  plumber: "plumb|प्लंब|प्लम्ब|ਪਲੰਬ|नलसाज",
  electrician: "electric|इलेक्ट|ਇਲੈਕਟ",
  carpenter:
    "carpent|carpant|carpaint|karpent|car penter|barhai|badhai|tarkhan|कारपेंट|कार्पेंट|कारपेन्ट|कार्पेन्ट|कारपैंट|कार्पैंट|बढ़ई|बढ़ाई|ਕਾਰਪੇਂਟ|ਕਾਰਪੈਂਟ|ਕਾਰਪੇਨ੍ਟ|ਤਰਖਾਣ|ਤਰਖਾਨ|ਬਢ਼ਈ",
  mechanic: "mechanic|mekanik|मैकेनिक|मकैनिक|मेकैनिक|मेकेनिक|ਮਕੈਨਿਕ|ਮਕੈਨਕ",
  painter: "paint|पेंट|पेन्ट|ਪੇਂਟ",
};
// Used only when no trade name was spoken
const PROBLEMS = {
  plumber: "pipe|leak|नल|ਨਲਕਾ",
  electrician: "बिजली|ਬਿਜਲੀ|bijli|wiring|switch",
  carpenter: "furniture|wood work|lakdi|lakkad|फर्नीचर|लकड़ी|ਫਰਨੀਚਰ|ਲੱਕੜ",
  mechanic: "garage|bike|scooter",
};
const detect = (t) => {
  const s = norm(t);
  for (const list of [TRADES, PROBLEMS])
    for (const k in list) if (list[k].split("|").some((w) => s.includes(norm(w)))) return k;
  return null;
};
const tok = (t) => t.toLowerCase().split(/[\s,.!?।]+/),
  wordSet = (s) => new Set(s.split(" "));
const NOS = wordSet("no nope nahi nahin nai na wrong mat dont don't मत नहीं नही ना ਨਹੀਂ ਨਹੀ ਨਾ"),
  YES = wordSet(
    "yes yeah yep ok okay sure correct right haan han haa ha theek thik ji confirm हाँ हां हा जी ठीक सही बिल्कुल हांजी हाँजी haanji hanji bilkul ਹਾਂਜੀ ਬਿਲਕੁਲ ਹਾਂ ਹਾ ਜੀ ਠੀਕ ਸਹੀ",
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
      /\b(i|work|live|stay|in|at|near|mein|me|hoon|hun|ke|paas|the|area|is|my|location|locality|house|ghar|mera|meri|mere|place|address)\b|रहता|रहती|रहते|ਰਹਿੰਦਾ|ਰਹਿੰਦੀ|में|मैं|हूँ|हूं|काम|करता|ਵਿੱਚ|ਮੈਂ|ਕੰਮ|ਘਰ|ਮੇਰਾ|ਮੇਰੀ|ਮੇਰੇ|ਪਾਸ|ਨੇੜੇ|पास/gi,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim() || null;
// Phone numbers arrive as digits, as words ("nine eight...") or mixed, e.g. "double five"
const DIGITS = {};
"zero oh शून्य जीरो ਸਿਫਰ ਜੀਰੋ|one ek एक ਇੱਕ ਇਕ|two do दो ਦੋ|three teen तीन ਤਿੰਨ|four char chaar चार ਚਾਰ|five paanch panch पांच पाँच ਪੰਜ|six chhe chhah छह छः छे ਛੇ|seven saat सात ਸੱਤ|eight aath आठ ਅੱਠ|nine nau नौ ਨੌਂ ਨੌ"
  .split("|")
  .forEach((g, i) => g.split(" ").forEach((w) => (DIGITS[norm(w)] = String(i))));
const REPEAT = {};
"double डबल ਡਬਲ".split(" ").forEach((w) => (REPEAT[norm(w)] = 2));
"triple ट्रिपल ਟ੍ਰਿਪਲ".split(" ").forEach((w) => (REPEAT[norm(w)] = 3));
const parsePhone = (t) => {
  const s = norm(t)
    .replace(/[०-९]/g, (c) => c.charCodeAt(0) - 2406)
    .replace(/[੦-੯]/g, (c) => c.charCodeAt(0) - 2662);
  let n = "",
    times = 1;
  for (const w of s.split(/[\s,.!?।()+-]+/)) {
    const d = /^\d+$/.test(w) ? w : DIGITS[w];
    if (d) {
      n += d[0].repeat(times) + d.slice(1);
      times = 1;
    } else if (REPEAT[w]) times = REPEAT[w];
  }
  if (n.length === 12 && n.startsWith("91")) n = n.slice(2);
  if (n.length === 11 && n.startsWith("0")) n = n.slice(1);
  return /^[6-9]\d{9}$/.test(n) ? "+91" + n : null;
};
// Read a number digit by digit, otherwise speech synthesis says it as one huge figure
const spokenPhone = (p) => p.slice(-10).split("").join(" ");

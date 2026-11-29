// Phone UI + voice I/O (Web Speech API for listening and speaking)
// ---- speech
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let AC;
const beep = () => {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(),
      g = AC.createGain();
    o.frequency.value = 480;
    g.gain.value = 0.08;
    o.connect(g);
    g.connect(AC.destination);
    o.start();
    o.stop(AC.currentTime + 0.4);
  } catch (e) {}
};
function speak(t, l) {
  return new Promise((res) => {
    const s = window.speechSynthesis;
    if (!s) {
      setTimeout(res, 900);
      return;
    }
    s.cancel();
    const u = new SpeechSynthesisUtterance(t),
      vs = s.getVoices();
    u.lang = LC[l];
    const v =
      vs.find((v) => v.lang.replace("_", "-") === LC[l]) || vs.find((v) => v.lang.startsWith(l));
    if (v) u.voice = v;
    u.rate = 0.95;
    let d = 0;
    const f = () => {
      if (!d) {
        d = 1;
        res();
      }
    };
    u.onend = f;
    u.onerror = f;
    setTimeout(f, t.length * 90 + 2500);
    s.speak(u);
  });
}
class Phone {
  constructor(role, box) {
    this.role = role;
    this.lang = "en";
    this.ended = true;
    const e = (this.el = document.createElement("div"));
    e.className = "phone";
    e.innerHTML = `<div class="scr idle"><div class="logo">कारीगर<small>Karigar</small></div><div class="num">${role == "p" ? "Provider line" : "Customer line"} · 1800-KARIGAR</div><div class="langs"><button data-l="en" class="on">English</button><button data-l="hi">हिन्दी</button><button data-l="pa">ਪੰਜਾਬੀ</button></div><button class="dial">✆</button><div class="msgs"></div></div>
  <div class="scr call hide"><div class="top"><div class="ava">K</div><div><b>Karigar AI</b><small class="st">00:00</small></div></div><div class="chat"></div><div class="wave"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div><div class="hint"></div><div class="inp"><input placeholder="Type or dictate your reply"><button>Send</button></div><button class="endb">End call</button></div>
  <div class="scr ring hide"><div class="ava">K</div><h3>Karigar</h3><div>Incoming call…</div><div class="row"><button style="background:#e5484d" data-a="0">✕</button><button style="background:#1fb86a" data-a="1">✆</button></div></div><div class="toast"></div>`;
    box.append(e);
    const q = (s) => e.querySelector(s);
    this.chat = q(".chat");
    this.st = q(".st");
    this.msgs = q(".msgs");
    this.wave = q(".wave");
    this.hintEl = q(".hint");
    this.inp = q("input");
    e.querySelectorAll(".langs button").forEach(
      (b) => (b.onclick = () => this.setLang(b.dataset.l)),
    );
    q(".dial").onclick = () => {
      if (this.inCall || this.ringRes) return;
      this.start();
      run(this, role == "p" ? provFlow : consFlow);
    };
    q(".endb").onclick = () => this.end();
    q(".inp button").onclick = () => this.sendTyped();
    this.inp.onkeydown = (k) => {
      if (k.key == "Enter") this.sendTyped();
    };
    e.querySelectorAll(".ring button").forEach(
      (b) => (b.onclick = () => this.answer(b.dataset.a == "1")),
    );
  }
  setLang(l) {
    this.lang = l;
    this.el
      .querySelectorAll(".langs button")
      .forEach((b) => b.classList.toggle("on", b.dataset.l == l));
  }
  show(v) {
    ["idle", "call", "ring"].forEach((k) =>
      this.el.querySelector(".scr." + k).classList.toggle("hide", k != v),
    );
  }
  bubble(w, t, c = "") {
    const b = document.createElement("div");
    b.className = "bub " + w + " " + c;
    b.textContent = t;
    this.chat.append(b);
    this.chat.scrollTop = 1e9;
    return b;
  }
  setMic(on) {
    this.wave.classList.toggle("on", on);
  }
  async say(t) {
    if (this.ended) throw Error("end");
    this.bubble("ai", t);
    await speak(t, this.lang);
    if (this.ended) throw Error("end");
  }
  // STT hook: to use Wispr Flow / Whisper / Deepgram, replace rec0() with a streaming client that calls this.submit(text)
  listen() {
    return new Promise((res) => {
      this.res = res;
      this.setMic(true);
      this.hintEl.textContent = "";
      this.rec0();
    });
  }
  rec0() {
    if (!SR) {
      this.hintEl.textContent = "Speech input not supported here: type your reply";
      return;
    }
    const r = new SR();
    r.lang = LC[this.lang];
    r.interimResults = true;
    this.rec = r;
    r.onresult = (e) => {
      let t = "",
        f = 0;
      for (const x of e.results) {
        t += x[0].transcript;
        f = x.isFinal;
      }
      if (this.int) this.int.textContent = t;
      else this.int = this.bubble("me", t, "int");
      if (f) this.submit(t.trim());
    };
    r.onerror = (e) => {
      if (/not-allowed|service-not/.test(e.error)) {
        this.hintEl.textContent = "Mic blocked: allow it in the browser or type below";
        this.rec = null;
      }
    };
    r.onend = () => {
      if (this.res && this.rec === r) {
        try {
          r.start();
        } catch (e) {}
      }
    };
    try {
      r.start();
    } catch (e) {}
  }
  sendTyped() {
    const t = this.inp.value.trim();
    if (t && this.res) {
      this.inp.value = "";
      this.submit(t);
    }
  }
  submit(t) {
    if (!this.res) return;
    try {
      this.rec && this.rec.abort();
    } catch (e) {}
    this.rec = null;
    if (this.int) this.int.remove();
    this.int = null;
    this.bubble("me", t);
    this.setMic(false);
    const r = this.res;
    this.res = null;
    r(t);
  }
  async ask(q) {
    await this.say(q);
    const a = await this.listen();
    if (this.ended) throw Error("end");
    return a;
  }
  start() {
    this.ended = false;
    this.inCall = true;
    this.chat.innerHTML = "";
    this.show("call");
    this.t0 = Date.now();
    this.st.textContent = "00:00";
    clearInterval(this.tm);
    this.tm = setInterval(() => {
      const s = ((Date.now() - this.t0) / 1000) | 0;
      this.st.textContent =
        String((s / 60) | 0).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
    }, 1000);
  }
  end() {
    this.ended = true;
    this.inCall = false;
    clearInterval(this.tm);
    try {
      this.rec && this.rec.abort();
    } catch (e) {}
    this.rec = null;
    window.speechSynthesis && speechSynthesis.cancel();
    const r = this.res;
    this.res = null;
    this.setMic(false);
    r && r("");
    this.show("idle");
  }
  incoming() {
    return new Promise((res) => {
      this.show("ring");
      this.ringRes = res;
      beep();
      this.iv = setInterval(beep, 1500);
      this.to = setTimeout(() => this.answer(false), 45000);
    });
  }
  answer(ok) {
    if (!this.ringRes) return;
    clearInterval(this.iv);
    clearTimeout(this.to);
    const r = this.ringRes;
    this.ringRes = null;
    if (ok) this.start();
    else this.show("idle");
    r(ok);
  }
  sms(t) {
    const d = document.createElement("div");
    d.className = "sms";
    d.innerHTML = "<b>Karigar</b><br>" + esc(t);
    this.msgs.prepend(d);
    const o = this.el.querySelector(".toast");
    o.textContent = "Karigar: " + t;
    o.classList.add("on");
    setTimeout(() => o.classList.remove("on"), 5000);
  }
}

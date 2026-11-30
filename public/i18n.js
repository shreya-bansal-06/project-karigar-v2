// Agent prompts per language. LC maps to BCP-47 codes used for speech recognition and synthesis.
const LC = { en: "en-IN", hi: "hi-IN", pa: "pa-IN" };
const P = {
  en: {
    pGreet:
      "Welcome to Karigar. I will register you for work. What kind of work do you do? For example plumber or electrician.",
    askService: "Sorry, which work do you do? Plumber, electrician, carpenter, mechanic or painter?",
    askServiceC:
      "Sorry, which service do you need? Plumber, electrician, carpenter, mechanic or painter?",
    noService: "Sorry, I could not understand the type of work. Please call again.",
    askPhone: "What is your 10 digit mobile number?",
    badPhone: "Sorry, please say all 10 digits of your mobile number again, slowly.",
    noPhone: "Sorry, I could not get your number. Please call again.",
    pShare: "May I share your number with the customer? Please say yes or no.",
    cShare: "May I share your number with the service person? Please say yes or no.",
    pPhone: (d) =>
      `Your number is ${spokenPhone(d.phone)}. I will ${d.sharePhone ? "" : "not "}share it with the customer.`,
    cPhone: (d) =>
      `Your number is ${spokenPhone(d.phone)}. I will ${d.sharePhone ? "" : "not "}share it with the service person.`,
    badLoc: "I could not find that area. Please tell me a nearby well known area or landmark.",
    noLoc: "Sorry, I could not find your location. Please call again.",
    again: "Sorry, I did not catch that. Please say it once more.",
    askName: "Nice. What is your name?",
    askYears: "How many years of experience do you have?",
    askLoc: "Which area or locality do you work in?",
    askAvail: "Are you available for work today?",
    pConfirm: (d) =>
      `Let me confirm. ${d.name}, ${d.service}, ${d.years} years experience, area ${d.loc}, available ${d.avail}. Is this correct?`,
    pRetry: "No problem, let us start again.",
    pSaved:
      "Thank you. Your profile is saved. We will call you when a customer nearby needs you. Goodbye.",
    cGreet: "Welcome to Karigar. What help do you need? For example a plumber or an electrician.",
    askProblem: "Please tell me briefly what the problem is.",
    askLocC: "In which area or locality do you need the service?",
    askWhen: "When do you need the service? Now, today or tomorrow?",
    askNameC: "May I know your name?",
    cConfirm: (d) =>
      `You need a ${d.service} for ${d.problem}, at ${d.loc}, ${d.when}. Name ${d.name}. Shall I book it?`,
    cSaved: (d) =>
      `Booked. We are finding the best ${d.service} near you. We will call you back shortly.`,
    ring: (p, r) =>
      `Hello ${p.name}, this is Karigar. A customer needs a ${r.service} at ${r.loc}. Work: ${r.problem}. Needed ${r.when}. Are you available? Please say yes or no.`,
    pThanks: "Thank you. Customer details will be sent to you by message. Goodbye.",
    pDecl: "Okay, no problem. Goodbye.",
    cCall: (p, r) =>
      `Hello ${r.name}, good news. ${p.name}, your ${r.service}, has confirmed and is coming to ${r.loc}. ${p.phone ? `Phone number ${spokenPhone(p.phone)}. ` : ""}A confirmation message is also on its way. Thank you for using Karigar.`,
    noProv: (r) =>
      `Sorry ${r.name}, no ${r.service} is available within 8 km right now. Please try again shortly.`,
  },
  hi: {
    pGreet: "कारीगर में आपका स्वागत है। आप कौन सा काम करते हैं? जैसे प्लंबर या इलेक्ट्रीशियन।",
    askService: "माफ़ कीजिए, आप कौन सा काम करते हैं? प्लंबर, इलेक्ट्रीशियन, कारपेंटर, मैकेनिक या पेंटर?",
    askServiceC:
      "माफ़ कीजिए, आपको किस कारीगर की ज़रूरत है? प्लंबर, इलेक्ट्रीशियन, कारपेंटर, मैकेनिक या पेंटर?",
    noService: "माफ़ कीजिए, काम का प्रकार समझ नहीं आया। कृपया दोबारा कॉल करें।",
    askPhone: "आपका 10 अंकों का मोबाइल नंबर क्या है?",
    badPhone: "माफ़ कीजिए, अपने मोबाइल नंबर के सभी 10 अंक धीरे-धीरे फिर से बोलिए।",
    noPhone: "माफ़ कीजिए, आपका नंबर समझ नहीं आया। कृपया दोबारा कॉल करें।",
    pShare: "क्या मैं आपका नंबर ग्राहक के साथ साझा कर सकता हूँ? हाँ या ना बोलिए।",
    cShare: "क्या मैं आपका नंबर कारीगर के साथ साझा कर सकता हूँ? हाँ या ना बोलिए।",
    pPhone: (d) =>
      `आपका नंबर ${spokenPhone(d.phone)} है। मैं इसे ग्राहक के साथ साझा ${d.sharePhone ? "करूँगा" : "नहीं करूँगा"}।`,
    cPhone: (d) =>
      `आपका नंबर ${spokenPhone(d.phone)} है। मैं इसे कारीगर के साथ साझा ${d.sharePhone ? "करूँगा" : "नहीं करूँगा"}।`,
    badLoc: "यह इलाका नहीं मिला। कृपया पास का कोई जाना-पहचाना इलाका या निशान बताइए।",
    noLoc: "माफ़ कीजिए, आपकी जगह नहीं मिल पाई। कृपया दोबारा कॉल करें।",
    again: "माफ़ कीजिए, समझ नहीं आया। कृपया एक बार फिर बोलिए।",
    askName: "आपका नाम क्या है?",
    askYears: "आपको कितने साल का अनुभव है?",
    askLoc: "आप किस इलाके में काम करते हैं?",
    askAvail: "क्या आप आज काम के लिए उपलब्ध हैं?",
    pConfirm: (d) =>
      `पक्का कर लेते हैं। नाम ${d.name}, काम ${d.service}, अनुभव ${d.years} साल, इलाका ${d.loc}, उपलब्धता ${d.avail}। क्या यह सही है?`,
    pRetry: "कोई बात नहीं, फिर से शुरू करते हैं।",
    pSaved: "धन्यवाद। आपकी प्रोफ़ाइल सेव हो गई। पास में किसी ग्राहक को ज़रूरत होने पर हम आपको फ़ोन करेंगे।",
    cGreet: "कारीगर में आपका स्वागत है। आपको किस तरह की मदद चाहिए? जैसे प्लंबर या इलेक्ट्रीशियन।",
    askProblem: "कृपया थोड़ा बताइए कि समस्या क्या है।",
    askLocC: "आपको किस इलाके में सेवा चाहिए?",
    askWhen: "सेवा कब चाहिए? अभी, आज या कल?",
    askNameC: "आपका नाम क्या है?",
    cConfirm: (d) =>
      `आपको ${d.service} चाहिए, समस्या ${d.problem}, जगह ${d.loc}, समय ${d.when}। नाम ${d.name}। क्या मैं बुक कर दूँ?`,
    cSaved: (d) => `बुक हो गया। हम आपके पास सबसे अच्छा ${d.service} ढूँढ रहे हैं। जल्द ही फ़ोन करेंगे।`,
    ring: (p, r) =>
      `नमस्ते ${p.name}, मैं कारीगर से बोल रहा हूँ। ${r.loc} में एक ग्राहक को ${r.service} चाहिए। काम: ${r.problem}। समय: ${r.when}। क्या आप उपलब्ध हैं? हाँ या ना बोलिए।`,
    pThanks: "धन्यवाद। ग्राहक की जानकारी आपको मैसेज से मिल जाएगी।",
    pDecl: "ठीक है, कोई बात नहीं। धन्यवाद।",
    cCall: (p, r) =>
      `नमस्ते ${r.name}, अच्छी खबर है। ${p.name} आपके ${r.service} के रूप में पक्के हो गए हैं और ${r.loc} आ रहे हैं। ${p.phone ? `उनका नंबर ${spokenPhone(p.phone)} है। ` : ""}पुष्टि का मैसेज भी भेजा जा रहा है। धन्यवाद।`,
    noProv: (r) =>
      `माफ़ कीजिए ${r.name}, अभी 8 किलोमीटर के अंदर कोई ${r.service} उपलब्ध नहीं है। कृपया थोड़ी देर में फिर कोशिश करें।`,
  },
  pa: {
    pGreet: "ਕਾਰੀਗਰ ਵਿੱਚ ਤੁਹਾਡਾ ਸੁਆਗਤ ਹੈ। ਤੁਸੀਂ ਕਿਹੜਾ ਕੰਮ ਕਰਦੇ ਹੋ? ਜਿਵੇਂ ਪਲੰਬਰ ਜਾਂ ਇਲੈਕਟ੍ਰੀਸ਼ਨ।",
    askService: "ਮਾਫ਼ ਕਰਨਾ, ਤੁਸੀਂ ਕਿਹੜਾ ਕੰਮ ਕਰਦੇ ਹੋ? ਪਲੰਬਰ, ਇਲੈਕਟ੍ਰੀਸ਼ਨ, ਤਰਖਾਣ, ਮਕੈਨਿਕ ਜਾਂ ਪੇਂਟਰ?",
    askServiceC:
      "ਮਾਫ਼ ਕਰਨਾ, ਤੁਹਾਨੂੰ ਕਿਹੜੇ ਕਾਰੀਗਰ ਦੀ ਲੋੜ ਹੈ? ਪਲੰਬਰ, ਇਲੈਕਟ੍ਰੀਸ਼ਨ, ਤਰਖਾਣ, ਮਕੈਨਿਕ ਜਾਂ ਪੇਂਟਰ?",
    noService: "ਮਾਫ਼ ਕਰਨਾ, ਕੰਮ ਦੀ ਕਿਸਮ ਸਮਝ ਨਹੀਂ ਆਈ। ਕਿਰਪਾ ਕਰਕੇ ਦੁਬਾਰਾ ਕਾਲ ਕਰੋ।",
    askPhone: "ਤੁਹਾਡਾ 10 ਅੰਕਾਂ ਵਾਲਾ ਮੋਬਾਈਲ ਨੰਬਰ ਕੀ ਹੈ?",
    badPhone: "ਮਾਫ਼ ਕਰਨਾ, ਆਪਣੇ ਮੋਬਾਈਲ ਨੰਬਰ ਦੇ ਸਾਰੇ 10 ਅੰਕ ਹੌਲੀ-ਹੌਲੀ ਦੁਬਾਰਾ ਦੱਸੋ।",
    noPhone: "ਮਾਫ਼ ਕਰਨਾ, ਤੁਹਾਡਾ ਨੰਬਰ ਸਮਝ ਨਹੀਂ ਆਇਆ। ਕਿਰਪਾ ਕਰਕੇ ਦੁਬਾਰਾ ਕਾਲ ਕਰੋ।",
    pShare: "ਕੀ ਮੈਂ ਤੁਹਾਡਾ ਨੰਬਰ ਗਾਹਕ ਨਾਲ ਸਾਂਝਾ ਕਰ ਸਕਦਾ ਹਾਂ? ਹਾਂ ਜਾਂ ਨਾ ਕਹੋ।",
    cShare: "ਕੀ ਮੈਂ ਤੁਹਾਡਾ ਨੰਬਰ ਕਾਰੀਗਰ ਨਾਲ ਸਾਂਝਾ ਕਰ ਸਕਦਾ ਹਾਂ? ਹਾਂ ਜਾਂ ਨਾ ਕਹੋ।",
    pPhone: (d) =>
      `ਤੁਹਾਡਾ ਨੰਬਰ ${spokenPhone(d.phone)} ਹੈ। ਮੈਂ ਇਸਨੂੰ ਗਾਹਕ ਨਾਲ ਸਾਂਝਾ ${d.sharePhone ? "ਕਰਾਂਗਾ" : "ਨਹੀਂ ਕਰਾਂਗਾ"}।`,
    cPhone: (d) =>
      `ਤੁਹਾਡਾ ਨੰਬਰ ${spokenPhone(d.phone)} ਹੈ। ਮੈਂ ਇਸਨੂੰ ਕਾਰੀਗਰ ਨਾਲ ਸਾਂਝਾ ${d.sharePhone ? "ਕਰਾਂਗਾ" : "ਨਹੀਂ ਕਰਾਂਗਾ"}।`,
    badLoc: "ਇਹ ਇਲਾਕਾ ਨਹੀਂ ਲੱਭਿਆ। ਕਿਰਪਾ ਕਰਕੇ ਨੇੜੇ ਦਾ ਕੋਈ ਮਸ਼ਹੂਰ ਇਲਾਕਾ ਜਾਂ ਨਿਸ਼ਾਨੀ ਦੱਸੋ।",
    noLoc: "ਮਾਫ਼ ਕਰਨਾ, ਤੁਹਾਡੀ ਥਾਂ ਨਹੀਂ ਲੱਭ ਸਕੀ। ਕਿਰਪਾ ਕਰਕੇ ਦੁਬਾਰਾ ਕਾਲ ਕਰੋ।",
    again: "ਮਾਫ਼ ਕਰਨਾ, ਸਮਝ ਨਹੀਂ ਆਇਆ। ਕਿਰਪਾ ਕਰਕੇ ਇੱਕ ਵਾਰ ਫਿਰ ਦੱਸੋ।",
    askName: "ਤੁਹਾਡਾ ਨਾਮ ਕੀ ਹੈ?",
    askYears: "ਤੁਹਾਨੂੰ ਕਿੰਨੇ ਸਾਲ ਦਾ ਤਜਰਬਾ ਹੈ?",
    askLoc: "ਤੁਸੀਂ ਕਿਸ ਇਲਾਕੇ ਵਿੱਚ ਕੰਮ ਕਰਦੇ ਹੋ?",
    askAvail: "ਕੀ ਤੁਸੀਂ ਅੱਜ ਕੰਮ ਲਈ ਉਪਲਬਧ ਹੋ?",
    pConfirm: (d) =>
      `ਪੱਕਾ ਕਰ ਲੈਂਦੇ ਹਾਂ। ਨਾਮ ${d.name}, ਕੰਮ ${d.service}, ਤਜਰਬਾ ${d.years} ਸਾਲ, ਇਲਾਕਾ ${d.loc}, ਉਪਲਬਧਤਾ ${d.avail}। ਕੀ ਇਹ ਸਹੀ ਹੈ?`,
    pRetry: "ਕੋਈ ਗੱਲ ਨਹੀਂ, ਦੁਬਾਰਾ ਸ਼ੁਰੂ ਕਰਦੇ ਹਾਂ।",
    pSaved: "ਧੰਨਵਾਦ। ਤੁਹਾਡੀ ਪ੍ਰੋਫ਼ਾਈਲ ਸੇਵ ਹੋ ਗਈ। ਨੇੜੇ ਕਿਸੇ ਗਾਹਕ ਨੂੰ ਲੋੜ ਪਈ ਤਾਂ ਅਸੀਂ ਫ਼ੋਨ ਕਰਾਂਗੇ।",
    cGreet: "ਕਾਰੀਗਰ ਵਿੱਚ ਤੁਹਾਡਾ ਸੁਆਗਤ ਹੈ। ਤੁਹਾਨੂੰ ਕਿਸ ਤਰ੍ਹਾਂ ਦੀ ਮਦਦ ਚਾਹੀਦੀ ਹੈ? ਜਿਵੇਂ ਪਲੰਬਰ ਜਾਂ ਇਲੈਕਟ੍ਰੀਸ਼ਨ।",
    askProblem: "ਕਿਰਪਾ ਕਰਕੇ ਥੋੜ੍ਹਾ ਦੱਸੋ ਕਿ ਸਮੱਸਿਆ ਕੀ ਹੈ।",
    askLocC: "ਤੁਹਾਨੂੰ ਕਿਸ ਇਲਾਕੇ ਵਿੱਚ ਸੇਵਾ ਚਾਹੀਦੀ ਹੈ?",
    askWhen: "ਸੇਵਾ ਕਦੋਂ ਚਾਹੀਦੀ ਹੈ? ਹੁਣੇ, ਅੱਜ ਜਾਂ ਕੱਲ੍ਹ?",
    askNameC: "ਤੁਹਾਡਾ ਨਾਮ ਕੀ ਹੈ?",
    cConfirm: (d) =>
      `ਤੁਹਾਨੂੰ ${d.service} ਚਾਹੀਦਾ ਹੈ, ਸਮੱਸਿਆ ${d.problem}, ਥਾਂ ${d.loc}, ਸਮਾਂ ${d.when}। ਨਾਮ ${d.name}। ਕੀ ਮੈਂ ਬੁੱਕ ਕਰ ਦੇਵਾਂ?`,
    cSaved: (d) => `ਬੁੱਕ ਹੋ ਗਿਆ। ਅਸੀਂ ਤੁਹਾਡੇ ਨੇੜੇ ਸਭ ਤੋਂ ਵਧੀਆ ${d.service} ਲੱਭ ਰਹੇ ਹਾਂ। ਜਲਦੀ ਫ਼ੋਨ ਕਰਾਂਗੇ।`,
    ring: (p, r) =>
      `ਸਤ ਸ੍ਰੀ ਅਕਾਲ ${p.name}, ਮੈਂ ਕਾਰੀਗਰ ਤੋਂ ਬੋਲ ਰਿਹਾ ਹਾਂ। ${r.loc} ਵਿੱਚ ਇੱਕ ਗਾਹਕ ਨੂੰ ${r.service} ਚਾਹੀਦਾ ਹੈ। ਕੰਮ: ${r.problem}। ਸਮਾਂ: ${r.when}। ਕੀ ਤੁਸੀਂ ਉਪਲਬਧ ਹੋ? ਹਾਂ ਜਾਂ ਨਾ ਕਹੋ।`,
    pThanks: "ਧੰਨਵਾਦ। ਗਾਹਕ ਦੀ ਜਾਣਕਾਰੀ ਤੁਹਾਨੂੰ ਮੈਸੇਜ ਰਾਹੀਂ ਮਿਲ ਜਾਵੇਗੀ।",
    pDecl: "ਠੀਕ ਹੈ, ਕੋਈ ਗੱਲ ਨਹੀਂ। ਧੰਨਵਾਦ।",
    cCall: (p, r) =>
      `ਸਤ ਸ੍ਰੀ ਅਕਾਲ ${r.name}, ਖ਼ੁਸ਼ਖ਼ਬਰੀ ਹੈ। ${p.name} ਤੁਹਾਡੇ ${r.service} ਵਜੋਂ ਪੱਕੇ ਹੋ ਗਏ ਹਨ ਅਤੇ ${r.loc} ਆ ਰਹੇ ਹਨ। ${p.phone ? `ਉਨ੍ਹਾਂ ਦਾ ਨੰਬਰ ${spokenPhone(p.phone)} ਹੈ। ` : ""}ਪੁਸ਼ਟੀ ਦਾ ਮੈਸੇਜ ਵੀ ਭੇਜਿਆ ਜਾ ਰਿਹਾ ਹੈ। ਧੰਨਵਾਦ।`,
    noProv: (r) =>
      `ਮਾਫ਼ ਕਰਨਾ ${r.name}, ਹੁਣ 8 ਕਿਲੋਮੀਟਰ ਦੇ ਅੰਦਰ ਕੋਈ ${r.service} ਉਪਲਬਧ ਨਹੀਂ ਹੈ। ਕਿਰਪਾ ਕਰਕੇ ਥੋੜ੍ਹੀ ਦੇਰ ਬਾਅਦ ਕੋਸ਼ਿਸ਼ ਕਰੋ।`,
  },
};

// Stored values stay in English (the server matches on them); translate only what the agent speaks
const WORDS = {
  hi: {
    plumber: "प्लंबर",
    electrician: "इलेक्ट्रीशियन",
    carpenter: "कारपेंटर",
    mechanic: "मैकेनिक",
    painter: "पेंटर",
    Now: "अभी",
    Today: "आज",
    Tomorrow: "कल",
    "Not today": "आज नहीं",
  },
  pa: {
    plumber: "ਪਲੰਬਰ",
    electrician: "ਇਲੈਕਟ੍ਰੀਸ਼ਨ",
    carpenter: "ਤਰਖਾਣ",
    mechanic: "ਮਕੈਨਿਕ",
    painter: "ਪੇਂਟਰ",
    Now: "ਹੁਣੇ",
    Today: "ਅੱਜ",
    Tomorrow: "ਕੱਲ੍ਹ",
    "Not today": "ਅੱਜ ਨਹੀਂ",
  },
};
const localize = (lang, d) => {
  const out = { ...d };
  for (const k of ["service", "avail", "when"]) out[k] = WORDS[lang]?.[d[k]] || d[k];
  return out;
};

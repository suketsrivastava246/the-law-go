// Multilingual detection, query normalization, and localized response formatting for THE LAW GO AI

export type DetectedLang =
  | "en"
  | "hi"
  | "hinglish"
  | "ta"
  | "te"
  | "bn"
  | "mr"
  | "gu"
  | "kn"
  | "ml"
  | "pa";

export interface LangInfo {
  lang: DetectedLang;
  speechLang: string;
  label: string;
}

export function detectUserLanguage(text: string): LangInfo {
  const t = text || "";

  if (/[\u0B80-\u0BFF]/.test(t)) return { lang: "ta", speechLang: "ta-IN", label: "Tamil (தமிழ்)" };
  if (/[\u0C00-\u0C7F]/.test(t)) return { lang: "te", speechLang: "te-IN", label: "Telugu (తెలుగు)" };
  if (/[\u0980-\u09FF]/.test(t)) return { lang: "bn", speechLang: "bn-IN", label: "Bengali (বাংলা)" };
  if (/[\u0A80-\u0AFF]/.test(t)) return { lang: "gu", speechLang: "gu-IN", label: "Gujarati (ગુજરાતી)" };
  if (/[\u0C80-\u0CFF]/.test(t)) return { lang: "kn", speechLang: "kn-IN", label: "Kannada (ಕನ್ನಡ)" };
  if (/[\u0D00-\u0D7F]/.test(t)) return { lang: "ml", speechLang: "ml-IN", label: "Malayalam (മലയാളം)" };
  if (/[\u0A00-\u0A7F]/.test(t)) return { lang: "pa", speechLang: "pa-IN", label: "Punjabi (ਪੰਜਾਬੀ)" };

  if (/[\u0900-\u097F]/.test(t)) {
    const marathiMarkers = /(आहे|नाही|मला|माझे|तुम्ही|पाहिजे|कसे|काय|घटस्फोट|मालमत्ता|बातम्या|सुचवा)/;
    if (marathiMarkers.test(t)) {
      return { lang: "mr", speechLang: "mr-IN", label: "Marathi (मराठी)" };
    }
    return { lang: "hi", speechLang: "hi-IN", label: "Hindi (हिंदी)" };
  }

  // Romanized Hinglish detection
  const lower = t.toLowerCase();
  const hinglishWords = [
    "kya", "kaise", "mujhe", "chahiye", "mera", "meri", "mere", "hum", "aap",
    "vakeel", "vakil", "kanoon", "kanuni", "kaha", "kahan", "kab", "kyu", "kyun",
    "hai", "hain", "nahi", "nhi", "karna", "karo", "batao", "bataye", "bataiye",
    "samjhao", "madad", "paisa", "paise", "kiraya", "kirayedar", "talaq",
    "zamanat", "thana", "sasta", "accha", "acha", "ke liye", "kaun", "konsa",
    "bhai", "ji", "namaste", "sujhav", "zameen", "makan", "giraftar", "lagta",
  ];
  let hits = 0;
  for (const w of hinglishWords) {
    const re = new RegExp(`\\b${w.replace(/\s+/g, "\\s+")}\\b`, "i");
    if (re.test(lower)) hits++;
  }
  if (hits >= 1) {
    return { lang: "hinglish", speechLang: "hi-IN", label: "Hinglish" };
  }

  return { lang: "en", speechLang: "en-IN", label: "English" };
}

const KEYWORD_BRIDGE: Array<[RegExp, string]> = [
  [/(वकील|अधिवक्ता|vakeel|vakil|வழக்கறிஞர்|న్యాయవాది|উকিল|আইনজীবী|વકીલ|ವಕೀಲ|അഭിഭാഷകൻ|ਵਕੀਲ)/i, "lawyer advocate"],
  [/(जमानत|गिरफ्तारी|पुलिस|एफआईआर|zamanat|thana|giraftar|ஜாமீன்|கைது|காவல்|బెయిల్|অপরাধ|জামিন|जामीन|અટકાયત|पोलीस)/i, "bail arrest police fir criminal"],
  [/(संपत्ति|किराया|किरायेदार|मकान|जमीन|kiraya|kirayedar|zameen|makan|சொத்து|வாடகை|ఆస్తి|সম্পত্তি|मालमत्ता|भाडे|મિલકત)/i, "property tenant rent eviction"],
  [/(तलाक|शादी|विवाह|गुजारा|talaq|shadi|vivah|விவாகரத்து|திருமணம்|విడాకులు|বিবাহবিচ্ছেদ|घटस्फोट|છૂટાછેડા)/i, "divorce marriage custody maintenance"],
  [/(अनुबंध|समझौता|व्यापार|कंपनी|samjhauta|vyapar|ஒப்பந்தம்|ఒప్పందం|চুক্তি|करार|કરાર)/i, "contract business company"],
  [/(बुक|अपॉइंटमेंट|फीस|भुगतान|पैसा|पैसे|kitna|paisa|paise|sasta|முன்பதிவு|கட்டணம்|బుకింగ్|বুকিং|બુકિંગ|फी)/i, "book appointment fee payment"],
  [/(संपर्क|मदद|हेल्पलाइन|madad|sampark|தொடர்பு|உதவி|సంప్రదించండి|যোগাযোগ)/i, "contact support help"],
  [/(कानून|संविधान|पीडीएफ|दस्तावेज|kanoon|samvidhan|சட்டம்|அரசியலமைப்பு|చట్టం|আইন|संविधान)/i, "resource pdf bare act constitution"],
  [/(समाचार|खबर|न्यूज़|khabar|செய்தி|వార్తలు|খবর|बातम्या)/i, "news update"],
  [/(सुझाव|बताओ|बताइए|चुनें|sujhav|batao|bataye|bataiye|konsa|kaun|பரிந்துரை|సూచించండి|পরামর্শ|सुचवा|સૂચવો)/i, "suggest recommend"],
  [/(सस्ता|कम खर्च|बजट|sasta|kam|budget|மலிவான|తక్కువ)/i, "affordable budget"],
  [/(साइबर|धोखाधड़ी|स्कैम|ठगी|thagi|dhoka|மோசடி|సైబర్)/i, "cyber scam online fraud"],
  [/(चेक|बाउंस|कर्ज|उधार|udhar|karz|காசோலை)/i, "cheque 138 recovery"],
];

export function normalizeMultilingualQuery(raw: string): string {
  const extra: string[] = [];
  for (const [pattern, tokens] of KEYWORD_BRIDGE) {
    if (pattern.test(raw)) extra.push(tokens);
  }
  return `${raw.toLowerCase()} ${extra.join(" ")}`.trim();
}

interface LocaleStrings {
  greeting: string;
  lawyerEscalationTitle: string;
  lawyerEscalationNote: string;
  recommendedLabel: string;
  tipNote: string;
  topicLabels: Record<string, string>;
}

const LOCALE_MAP: Record<Exclude<DetectedLang, "en">, LocaleStrings> = {
  hi: {
    greeting: "नमस्ते! आपके प्रश्न के आधार पर THE LAW GO की कानूनी एवं प्लेटफ़ॉर्म जानकारी नीचे दी गई है:",
    lawyerEscalationTitle: "⚖️ गहन कानूनी सलाह के लिए सत्यापित वकील से जुड़ें:",
    lawyerEscalationNote: "आपका मामला विस्तृत या केस-विशिष्ट है, इसलिए सटीक रणनीति और दस्तावेज़ जांच के लिए लाइसेंस प्राप्त वकील से 1-ऑन-1 परामर्श लेना सबसे सुरक्षित रहेगा।",
    recommendedLabel: "आपके लिए उपयुक्त सत्यापित वकील:",
    tipNote: "सुझाव: आप अपना बजट (जैसे ₹200 से कम), शहर या कानूनी विषय बताकर भी उपयुक्त वकील की सिफारिश पा सकते हैं।",
    topicLabels: {
      booking: "परामर्श बुकिंग और UPI/QR भुगतान",
      lawyers: "सत्यापित वकील और परामर्श शुल्क",
      criminal: "गिरफ्तारी, जमानत (Bail) और पुलिस प्रक्रिया (BNS/BNSS)",
      property: "संपत्ति, किरायेदारी और बेदखली कानून",
      family: "तलाक, विवाह, भरण-पोषण और कस्टडी कानून",
      contract: "अनुबंध, व्यवसाय और कंपनी कानून",
      cyber: "साइबर अपराध और ऑनलाइन धोखाधड़ी (हेल्पलाइन 1930)",
      support: "THE LAW GO सहायता एवं संपर्क विवरण",
    },
  },
  hinglish: {
    greeting: "Namaste! Aapke sawaal ke hisaab se THE LAW GO ki jaankari aur legal guidance neeche di gayi hai:",
    lawyerEscalationTitle: "⚖️ Gehri Legal Salah ke liye Verified Lawyer se Connect Karein:",
    lawyerEscalationNote: "Aapka maamla detailed ya case-specific hai — sahi strategy aur documents review ke liye verified advocate se 1-on-1 consultation lena best rahega.",
    recommendedLabel: "Aapki suvidha ke mutabik Recommended Advocates:",
    tipNote: "Tip: Aap apna budget (jaise 'under ₹200'), shehar ya case type bata kar bhi apne liye sabse convenient lawyer pooch sakte hain!",
    topicLabels: {
      booking: "Consultation Booking aur UPI/QR Payment",
      lawyers: "Verified Lawyers aur Hourly Fees",
      criminal: "Bail, Arrest aur FIR Rights (BNS/BNSS)",
      property: "Property, Rent aur Tenant Rules",
      family: "Divorce, Custody aur Family Law",
      contract: "Contract, NDA aur Business Law",
      cyber: "Cyber Fraud & Online Scam (Helpline 1930)",
      support: "THE LAW GO Support & Contact Details",
    },
  },
  ta: {
    greeting: "வணக்கம்! உங்கள் கேள்விக்கான THE LAW GO சட்ட மற்றும் தள தகவல்கள் கீழே கொடுக்கப்பட்டுள்ளன:",
    lawyerEscalationTitle: "⚖️ ஆழமான சட்ட ஆலோசனைக்கு சரிபார்க்கப்பட்ட வழக்கறிஞரைத் தொடர்பு கொள்ளவும்:",
    lawyerEscalationNote: "உங்கள் கேள்வி வழக்கு-சார்ந்த மற்றும் விரிவானதாக உள்ளதால், சரியான சட்ட ஆலோசனைக்காக சரிபார்க்கப்பட்ட வழக்கறிஞரிடம் 1-on-1 ஆலோசனை பெறுவது சிறந்தது.",
    recommendedLabel: "உங்களுக்கான பரிந்துரைக்கப்பட்ட வழக்கறிஞர்கள்:",
    tipNote: "குறிப்பு: உங்கள் பட்ஜெட், நகரம் அல்லது வழக்கு வகையைக் குறிப்பிட்டு உங்களுக்கு வசதியான வழக்கறிஞரைக் கேட்கலாம்.",
    topicLabels: {
      booking: "ஆலோசனை முன்பதிவு & UPI/QR கட்டணம்",
      lawyers: "சரிபார்க்கப்பட்ட வழக்கறிஞர்கள்",
      criminal: "ஜாமீன், கைது மற்றும் FIR உரிமைகள் (BNS/BNSS)",
      property: "சொத்து & வாடகை சட்டங்கள்",
      family: "விவாகரத்து & குடும்ப சட்டம்",
      contract: "ஒப்பந்தம் & வணிக சட்டம்",
      cyber: "சைபர் மோசடி உதவி (1930)",
      support: "THE LAW GO தொடர்பு & உதவி மையம்",
    },
  },
  te: {
    greeting: "నమస్కారం! మీ ప్రశ్నకు సంబంధించిన THE LAW GO న్యాయ సమాచారం క్రింద ఇవ్వబడింది:",
    lawyerEscalationTitle: "⚖️ లోతైన న్యాయ సలహా కోసం ధృవీకరించబడిన న్యాయవాదిని సంప్రదించండి:",
    lawyerEscalationNote: "మీ సమస్య కేసుకు సంబంధించినది కనుక, ఖచ్చితమైన సలహా కోసం న్యాయవాదితో 1-on-1 కన్సల్టేషన్ బుక్ చేసుకోవడం ఉత్తమం.",
    recommendedLabel: "మీ కోసం సిఫార్సు చేసిన న్యాయవాదులు:",
    tipNote: "సూచన: మీ బడ్జెట్, నగరం లేదా కేసు వివరాలను చెబితే మీకు అనువైన న్యాయవాదిని సూచిస్తాను.",
    topicLabels: {},
  },
  bn: {
    greeting: "নমস্কার! আপনার প্রশ্নের উপর ভিত্তি করে THE LAW GO-এর আইনি ও প্ল্যাটফর্ম তথ্য নিচে দেওয়া হলো:",
    lawyerEscalationTitle: "⚖️ বিস্তারিত আইনি পরামর্শের জন্য যাচাইকৃত আইনজীবীর সাথে যুক্ত হন:",
    lawyerEscalationNote: "আপনার বিষয়টি নির্দিষ্ট মামলার সাথে সম্পর্কিত হওয়ায় সঠিক পরামর্শের জন্য একজন আইনজীবীর সাথে ১-অন-১ পরামর্শ নেওয়া উচিত।",
    recommendedLabel: "আপনার জন্য উপযুক্ত আইনজীবী:",
    tipNote: "টিপস: আপনার বাজেট, শহর বা মামলার ধরন জানালে আমি আরও সঠিক আইনজীবী খুঁজে দিতে পারি।",
    topicLabels: {},
  },
  mr: {
    greeting: "नमस्कार! तुमच्या प्रश्नानुसार THE LAW GO ची कायदेशीर आणि प्लॅटफॉर्म माहिती खाली दिली आहे:",
    lawyerEscalationTitle: "⚖️ सखोल कायदेशीर सल्ल्यासाठी सत्यापित वकिलाशी संपर्क साधा:",
    lawyerEscalationNote: "तुमचा विषय सविस्तर व केस-आधारित असल्यामुळे अचूक मार्गदर्शनासाठी वकिलाशी १-ऑन-१ सल्लामसलत करणे उत्तम ठरेल.",
    recommendedLabel: "तुमच्यासाठी शिफारस केलेले वकील:",
    tipNote: "टीप: तुमचे बजेट, शहर किंवा केसचा प्रकार सांगून तुम्ही तुमच्या सोयीचे वकील विचारू शकता.",
    topicLabels: {},
  },
  gu: {
    greeting: "નમસ્તે! તમારા પ્રશ્ન મુજબ THE LAW GO ની કાયદાકીય અને પ્લેટફોર્મ માહિતી નીચે મુજબ છે:",
    lawyerEscalationTitle: "⚖️ ઊંડાણપૂર્વકની કાયદાકીય સલાહ માટે ચકાસાયેલ વકીલનો સંપર્ક કરો:",
    lawyerEscalationNote: "તમારો વિષય વિગતવાર હોવાથી યોગ્ય માર્ગદર્શન માટે વકીલ સાથે 1-on-1 કન્સલ્ટેશન બુક કરવું શ્રેષ્ઠ રહેશે.",
    recommendedLabel: "તમારા માટે ભલામણ કરેલ વકીલો:",
    tipNote: "ટિપ: તમે તમારું બજેટ, શહેર અથવા કેસનો પ્રકાર જણાવીને યોગ્ય વકીલ પૂછી શકો છો.",
    topicLabels: {},
  },
  kn: {
    greeting: "ನಮಸ್ಕಾರ! ನಿಮ್ಮ ಪ್ರಶ್ನೆಗೆ ಸಂಬಂಧಿಸಿದ THE LAW GO ಕಾನೂನು ಮಾಹಿತಿ ಕೆಳಗಿದೆ:",
    lawyerEscalationTitle: "⚖️ ಆಳವಾದ ಕಾನೂನು ಸಲಹೆಗಾಗಿ ಪರಿಶೀಲಿಸಿದ ವಕೀಲರನ್ನು ಸಂಪರ್ಕಿಸಿ:",
    lawyerEscalationNote: "ನಿಮ್ಮ ಪ್ರಕರಣವು ವಿವರವಾದದ್ದಾಗಿರುವುದರಿಂದ ಸರಿಯಾದ ಸಲಹೆಗಾಗಿ ವಕೀಲರೊಂದಿಗೆ 1-on-1 ಸಮಾಲೋಚನೆ ಪಡೆಯುವುದು ಉತ್ತಮ.",
    recommendedLabel: "ನಿಮಗಾಗಿ ಶಿಫಾರಸು ಮಾಡಲಾದ ವಕೀಲರು:",
    tipNote: "ಸಲಹೆ: ನಿಮ್ಮ ಬಜೆಟ್, ನಗರ ಅಥವಾ ಪ್ರಕರಣದ ವಿವರ ತಿಳಿಸಿದರೆ ಸೂಕ್ತ ವಕೀಲರನ್ನು ಸೂಚಿಸಬಹುದು.",
    topicLabels: {},
  },
  ml: {
    greeting: "നമസ്കാരം! നിങ്ങളുടെ ചോദ്യത്തിനുള്ള THE LAW GO നിയമ വിവരങ്ങൾ താഴെ നൽകുന്നു:",
    lawyerEscalationTitle: "⚖️ വിശദമായ നിയമോപദേശത്തിനായി വെരിഫൈഡ് അഭിഭാഷകനുമായി ബന്ധപ്പെടുക:",
    lawyerEscalationNote: "നിങ്ങളുടെ വിഷയം കേസ് സംബന്ധമായതിനാൽ കൃത്യമായ ഉപദേശത്തിനായി അഭിഭാഷകനുമായി 1-on-1 കൺസൾട്ടേഷൻ ബുക്ക് ചെയ്യുന്നതാണ് ഉചിതം.",
    recommendedLabel: "നിങ്ങൾക്കായി ശുപാർശ ചെയ്യുന്ന അഭിഭാഷകർ:",
    tipNote: "സൂചന: നിങ്ങളുടെ ബജറ്റ്, നഗരം, അല്ലെങ്കിൽ കേസ് വിവരങ്ങൾ പങ്കുവെച്ചാൽ അനുയോജ്യമായ അഭിഭാഷകനെ നിർദ്ദേശിക്കാം.",
    topicLabels: {},
  },
  pa: {
    greeting: "ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ! ਤੁਹਾਡੇ ਸਵਾਲ ਮੁਤਾਬਕ THE LAW GO ਦੀ ਕਾਨੂੰਨੀ ਜਾਣਕਾਰੀ ਹੇਠਾਂ ਦਿੱਤੀ ਗਈ ਹੈ:",
    lawyerEscalationTitle: "⚖️ ਡੂੰਘੀ ਕਾਨੂੰਨੀ ਸਲਾਹ ਲਈ ਵੈਰੀਫਾਈਡ ਵਕੀਲ ਨਾਲ ਜੁੜੋ:",
    lawyerEscalationNote: "ਤੁਹਾਡਾ ਮਾਮਲਾ ਕੇਸ-ਅਧਾਰਤ ਹੋਣ ਕਰਕੇ ਸਹੀ ਰਣਨੀਤੀ ਲਈ ਵਕੀਲ ਨਾਲ 1-on-1 ਸਲਾਹ ਲੈਣਾ ਸਭ ਤੋਂ ਵਧੀਆ ਹੈ।",
    recommendedLabel: "ਤੁਹਾਡੇ ਲਈ ਸਿਫਾਰਸ਼ ਕੀਤੇ ਵਕੀਲ:",
    tipNote: "ਸੁਝਾਅ: ਤੁਸੀਂ ਆਪਣਾ ਬਜਟ, ਸ਼ਹਿਰ ਜਾਂ ਕੇਸ ਦੀ ਕਿਸਮ ਦੱਸ ਕੇ ਵੀ ਆਪਣੇ ਲਈ ਢੁਕਵੇਂ ਵਕੀਲ ਬਾਰੇ ਪੁੱਛ ਸਕਦੇ ਹੋ।",
    topicLabels: {},
  },
};

export function localizeAIResponse(
  englishBody: string,
  lang: DetectedLang,
  topicKey?: string
): string {
  if (lang === "en") return englishBody;
  const locale = LOCALE_MAP[lang];
  const topicHeading = topicKey && locale.topicLabels[topicKey]
    ? `📌 ${locale.topicLabels[topicKey]}\n\n`
    : "";

  let translated = englishBody
    .replace(/Here are the most convenient verified lawyer recommendation\(s\) tailored to your preferences(\s*\([^)]*\))?:/g, `${locale.recommendedLabel}$1`)
    .replace("⚖️ Need Deeper Legal Strategy? Connect With a Verified Lawyer:", locale.lawyerEscalationTitle)
    .replace("⚖️ Connect With a Verified Lawyer:", locale.lawyerEscalationTitle)
    .replace(/Recommended Advocates? on THE LAW GO:/g, locale.recommendedLabel)
    .replace(/Tip: You can also tell me your exact budget[\s\S]*?for you!/g, locale.tipNote);

  return `${locale.greeting}\n\n${topicHeading}${translated}`;
}

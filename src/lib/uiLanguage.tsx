"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type UILanguageCode = "en" | "hi" | "ta" | "te" | "bn" | "mr";
export type ThemeMode = "light" | "dark";
export type TextSizeMode = "standard" | "large";

export interface UILanguageOption {
  code: UILanguageCode;
  label: string;
  nativeLabel: string;
}

export const UI_LANGUAGES: UILanguageOption[] = [
  { code: "en", label: "English", nativeLabel: "English" },
  { code: "hi", label: "Hindi", nativeLabel: "हिंदी" },
  { code: "ta", label: "Tamil", nativeLabel: "தமிழ்" },
  { code: "te", label: "Telugu", nativeLabel: "తెలుగు" },
  { code: "bn", label: "Bengali", nativeLabel: "বাংলা" },
  { code: "mr", label: "Marathi", nativeLabel: "मराठी" },
];

type TranslationDict = {
  nav: {
    home: string;
    findLawyer: string;
    legalResources: string;
    newsInsights: string;
    aiAssistant: string;
    login: string;
    getStarted: string;
    signOut: string;
    adminPanel: string;
  };
  dashboard: {
    welcomeBack: string;
    lawyerSubtitle: string;
    clientSubtitle: string;
    editProfileRates: string;
    bookClientSession: string;
    bookNewConsultation: string;
    overview: string;
    appointments: string;
    secureChat: string;
    legalResources: string;
    myPublicProfile: string;
    signOut: string;
    activeBarStanding: string;
    settings: string;
    languageLabel: string;
    themeLabel: string;
    lightMode: string;
    darkMode: string;
  };
  lawyers: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    filters: string;
    filterAttorneys: string;
    experience: string;
    consultationFee: string;
    consultation: string;
    profile: string;
    book: string;
    resetFilters: string;
  };
};

const TRANSLATIONS: Record<UILanguageCode, TranslationDict> = {
  en: {
    nav: {
      home: "Home",
      findLawyer: "Find a Lawyer",
      legalResources: "Legal Resources",
      newsInsights: "News & Insights",
      aiAssistant: "AI Assistant",
      login: "Login",
      getStarted: "Get Started",
      signOut: "Sign Out",
      adminPanel: "Admin Panel",
    },
    dashboard: {
      welcomeBack: "Welcome back",
      lawyerSubtitle:
        "Manage your attorney profile, consultation fees, scheduled clients, and privileged communications.",
      clientSubtitle:
        "Here is an overview of your active legal matters, consultations, and verified documents.",
      editProfileRates: "Edit My Profile & Rates",
      bookClientSession: "Book Client Session",
      bookNewConsultation: "Book New Consultation",
      overview: "Overview",
      appointments: "Appointments",
      secureChat: "WhatsApp Chat",
      legalResources: "Legal Resources",
      myPublicProfile: "My Public Profile",
      signOut: "Sign Out",
      activeBarStanding: "Active Bar Standing",
      settings: "Settings",
      languageLabel: "Language",
      themeLabel: "Appearance",
      lightMode: "Light",
      darkMode: "Dark",
    },
    lawyers: {
      title: "Find Verified Legal Counsel",
      subtitle:
        "Browse accredited attorneys across civil, criminal, corporate, and family law. Filter by specialization, jurisdiction, and hourly rates.",
      searchPlaceholder: "Search attorney name, city, or keyword...",
      filters: "Filters",
      filterAttorneys: "Filter Attorneys",
      experience: "Experience",
      consultationFee: "Consultation Fee",
      consultation: "Consultation",
      profile: "Profile",
      book: "Book",
      resetFilters: "Reset All Filters",
    },
  },
  hi: {
    nav: {
      home: "होम",
      findLawyer: "वकील खोजें",
      legalResources: "कानूनी संसाधन",
      newsInsights: "समाचार और विश्लेषण",
      aiAssistant: "AI सहायक",
      login: "लॉग इन",
      getStarted: "शुरू करें",
      signOut: "लॉग आउट",
      adminPanel: "एडमिन पैनल",
    },
    dashboard: {
      welcomeBack: "वापसी पर स्वागत है",
      lawyerSubtitle:
        "अपनी वकील प्रोफ़ाइल, परामर्श शुल्क, क्लाइंट सत्र और सुरक्षित संवाद प्रबंधित करें।",
      clientSubtitle:
        "यहाँ आपके सक्रिय कानूनी मामलों, परामर्श और सत्यापित दस्तावेजों का विवरण है।",
      editProfileRates: "प्रोफ़ाइल और शुल्क संपादित करें",
      bookClientSession: "क्लाइंट सत्र बुक करें",
      bookNewConsultation: "नया परामर्श बुक करें",
      overview: "सारांश",
      appointments: "अपॉइंटमेंट्स",
      secureChat: "सुरक्षित चैट और कॉल",
      legalResources: "कानूनी संसाधन",
      myPublicProfile: "मेरी सार्वजनिक प्रोफ़ाइल",
      signOut: "साइन आउट",
      activeBarStanding: "सक्रिय बार पंजीकरण",
      settings: "सेटिंग्स",
      languageLabel: "भाषा",
      themeLabel: "थीम",
      lightMode: "लाइट",
      darkMode: "डार्क",
    },
    lawyers: {
      title: "सत्यापित कानूनी सलाहकार खोजें",
      subtitle:
        "सिविल, क्रिमिनल, कॉर्पोरेट और पारिवारिक कानून के सत्यापित वकीलों को देखें और शुल्क के अनुसार चुनें।",
      searchPlaceholder: "वकील का नाम, शहर या विषय खोजें...",
      filters: "फ़िल्टर",
      filterAttorneys: "वकील फ़िल्टर करें",
      experience: "अनुभव",
      consultationFee: "परामर्श शुल्क",
      consultation: "परामर्श",
      profile: "प्रोफ़ाइल",
      book: "बुक करें",
      resetFilters: "सभी फ़िल्टर रीसेट करें",
    },
  },
  ta: {
    nav: {
      home: "முகப்பு",
      findLawyer: "வழக்கறிஞரைத் தேடு",
      legalResources: "சட்ட வளங்கள்",
      newsInsights: "செய்திகள்",
      aiAssistant: "AI உதவியாளர்",
      login: "உள்நுழைக",
      getStarted: "தொடங்குக",
      signOut: "வெளியேறு",
      adminPanel: "நிர்வாகப் பலகை",
    },
    dashboard: {
      welcomeBack: "மீண்டும் வருக",
      lawyerSubtitle:
        "உங்கள் வழக்கறிஞர் சுயவிவரம், கட்டணம், வாடிக்கையாளர் சந்திப்புகள் மற்றும் பாதுகாப்பான உரையாடல்களை நிர்வகிக்கவும்.",
      clientSubtitle:
        "உங்கள் சட்ட ஆலோசனைகள், சந்திப்புகள் மற்றும் சரிபார்க்கப்பட்ட ஆவணங்களின் சுருக்கம் இங்கே.",
      editProfileRates: "சுயவிவரம் & கட்டணத்தைத் திருத்து",
      bookClientSession: "வாடிக்கையாளர் அமர்வு பதிவு",
      bookNewConsultation: "புதிய ஆலோசனை பதிவு",
      overview: "மேலோட்டம்",
      appointments: "சந்திப்புகள்",
      secureChat: "பாதுகாப்பான அரட்டை",
      legalResources: "சட்ட வளங்கள்",
      myPublicProfile: "என் பொது சுயவிவரம்",
      signOut: "வெளியேறு",
      activeBarStanding: "செயலில் உள்ள பார் பதிவு",
      settings: "அமைப்புகள்",
      languageLabel: "மொழி",
      themeLabel: "தோற்றம்",
      lightMode: "லைட்",
      darkMode: "டார்க்",
    },
    lawyers: {
      title: "சரிபார்க்கப்பட்ட வழக்கறிஞர்களைக் கண்டறியவும்",
      subtitle:
        "சிவில், கிரிமினல், கார்ப்பரேட் மற்றும் குடும்பச் சட்ட வழக்கறிஞர்களைத் தேடி கட்டணத்துடன் பார்க்கவும்.",
      searchPlaceholder: "வழக்கறிஞர் பெயர், நகரம் அல்லது துறை தேடுக...",
      filters: "வடிகட்டிகள்",
      filterAttorneys: "வழக்கறிஞர் வடிகட்டி",
      experience: "அனுபவம்",
      consultationFee: "ஆலோசனைக் கட்டணம்",
      consultation: "ஆலோசனை",
      profile: "சுயவிவரம்",
      book: "பதிவு செய்க",
      resetFilters: "வடிகட்டிகளை மீட்டமை",
    },
  },
  te: {
    nav: {
      home: "హోమ్",
      findLawyer: "న్యాయవాదిని కనుగొనండి",
      legalResources: "చట్టపరమైన వనరులు",
      newsInsights: "వార్తలు & విశ్లేషణ",
      aiAssistant: "AI సహాయకుడు",
      login: "లాగిన్",
      getStarted: "ప్రారంభించండి",
      signOut: "సైన్ అవుట్",
      adminPanel: "అడ్మిన్ ప్యానెల్",
    },
    dashboard: {
      welcomeBack: "తిరిగి స్వాగతం",
      lawyerSubtitle:
        "మీ న్యాయవాది ప్రొఫైల్, ఫీజులు, క్లయింట్ సెషన్లు మరియు సురక్షిత చాట్‌లను నిర్వహించండి.",
      clientSubtitle:
        "మీ క్రియాశీల న్యాయ విషయాలు, కన్సల్టేషన్లు మరియు ధృవీకరించబడిన పత్రాల వివరాలు ఇక్కడ ఉన్నాయి.",
      editProfileRates: "ప్రొఫైల్ & ఫీజులు మార్చండి",
      bookClientSession: "క్లయింట్ సెషన్ బుక్ చేయండి",
      bookNewConsultation: "కొత్త కన్సల్టేషన్ బుక్ చేయండి",
      overview: "సారాంశం",
      appointments: "అపాయింట్‌మెంట్లు",
      secureChat: "సురక్షిత చాట్",
      legalResources: "చట్టపరమైన వనరులు",
      myPublicProfile: "నా పబ్లిక్ ప్రొఫైల్",
      signOut: "సైన్ అవుట్",
      activeBarStanding: "యాక్టివ్ బార్ రిజిస్ట్రేషన్",
      settings: "సెట్టింగులు",
      languageLabel: "భాష",
      themeLabel: "థీమ్",
      lightMode: "లైట్",
      darkMode: "డార్క్",
    },
    lawyers: {
      title: "ధృవీకరించబడిన న్యాయవాదులను కనుగొనండి",
      subtitle:
        "సివిల్, క్రిమినల్, కార్పొరేట్ మరియు కుటుంబ న్యాయవాదులను శోధించి ఫీజులను చూడండి.",
      searchPlaceholder: "న్యాయవాది పేరు, నగరం లేదా అంశం శోధించండి...",
      filters: "ఫిల్టర్లు",
      filterAttorneys: "న్యాయవాదులను ఫిల్టర్ చేయండి",
      experience: "అనుభవం",
      consultationFee: "కన్సల్టేషన్ ఫీజు",
      consultation: "కన్సల్టేషన్",
      profile: "ప్రొఫైల్",
      book: "బుక్ చేయండి",
      resetFilters: "ఫిల్టర్లు రీసెట్ చేయండి",
    },
  },
  bn: {
    nav: {
      home: "হোম",
      findLawyer: "আইনজীবী খুঁজুন",
      legalResources: "আইনি তথ্যভাণ্ডার",
      newsInsights: "সংবাদ ও বিশ্লেষণ",
      aiAssistant: "AI সহায়ক",
      login: "লগইন",
      getStarted: "শুরু করুন",
      signOut: "সাইন আউট",
      adminPanel: "অ্যাডমিন প্যানেল",
    },
    dashboard: {
      welcomeBack: "ফিরে আসার জন্য স্বাগতম",
      lawyerSubtitle:
        "আপনার আইনজীবী প্রোফাইল, পরামর্শ ফি, ক্লায়েন্ট সেশন এবং নিরাপদ যোগাযোগ পরিচালনা করুন।",
      clientSubtitle:
        "এখানে আপনার চলমান আইনি বিষয়, পরামর্শ এবং যাচাইকৃত নথির সারসংক্ষেপ রয়েছে।",
      editProfileRates: "প্রোফাইল ও ফি সম্পাদনা করুন",
      bookClientSession: "ক্লায়েন্ট সেশন বুক করুন",
      bookNewConsultation: "নতুন পরামর্শ বুক করুন",
      overview: "সারসংক্ষেপ",
      appointments: "অ্যাপয়েন্টমেন্ট",
      secureChat: "নিরাপদ চ্যাট",
      legalResources: "আইনি তথ্যভাণ্ডার",
      myPublicProfile: "আমার পাবলিক প্রোফাইল",
      signOut: "সাইন আউট",
      activeBarStanding: "সক্রিয় বার নিবন্ধন",
      settings: "সেটিংস",
      languageLabel: "ভাষা",
      themeLabel: "থিম",
      lightMode: "লাইট",
      darkMode: "ডার্ক",
    },
    lawyers: {
      title: "যাচাইকৃত আইনজীবী খুঁজুন",
      subtitle:
        "দেওয়ানি, ফৌজদারি, কর্পোরেট ও পারিবারিক আইনের যাচাইকৃত আইনজীবীদের দেখুন এবং ফি অনুযায়ী নির্বাচন করুন।",
      searchPlaceholder: "আইনজীবীর নাম, শহর বা বিষয় খুঁজুন...",
      filters: "ফিল্টার",
      filterAttorneys: "আইনজীবী ফিল্টার",
      experience: "অভিজ্ঞতা",
      consultationFee: "পরামর্শ ফি",
      consultation: "পরামর্শ",
      profile: "প্রোফাইল",
      book: "বুক করুন",
      resetFilters: "ফিল্টার রিসেট করুন",
    },
  },
  mr: {
    nav: {
      home: "मुख्यपृष्ठ",
      findLawyer: "वकील शोधा",
      legalResources: "कायदेशीर संसाधने",
      newsInsights: "बातम्या व विश्लेषण",
      aiAssistant: "AI सहाय्यक",
      login: "लॉगिन",
      getStarted: "सुरू करा",
      signOut: "साइन आउट",
      adminPanel: "अॅडमिन पॅनेल",
    },
    dashboard: {
      welcomeBack: "पुन्हा स्वागत आहे",
      lawyerSubtitle:
        "तुमची वकील प्रोफाइल, सल्लामसलत शुल्क, क्लायंट सत्रे आणि सुरक्षित संवाद व्यवस्थापित करा.",
      clientSubtitle:
        "येथे तुमच्या सक्रिय कायदेशीर बाबी, सल्लामसलत आणि सत्यापित कागदपत्रांचा आढावा आहे.",
      editProfileRates: "प्रोफाइल आणि शुल्क संपादित करा",
      bookClientSession: "क्लायंट सत्र बुक करा",
      bookNewConsultation: "नवीन सल्लामसलत बुक करा",
      overview: "आढावा",
      appointments: "अपॉइंटमेंट्स",
      secureChat: "सुरक्षित चॅट",
      legalResources: "कायदेशीर संसाधने",
      myPublicProfile: "माझी सार्वजनिक प्रोफाइल",
      signOut: "साइन आउट",
      activeBarStanding: "सक्रिय बार नोंदणी",
      settings: "सेटिंग्ज",
      languageLabel: "भाषा",
      themeLabel: "थीम",
      lightMode: "लाइट",
      darkMode: "डार्क",
    },
    lawyers: {
      title: "सत्यापित कायदेशीर सल्लागार शोधा",
      subtitle:
        "दिवाणी, फौजदारी, कॉर्पोरेट आणि कौटुंबिक कायद्यातील सत्यापित वकील आणि त्यांचे शुल्क पहा.",
      searchPlaceholder: "वकिलाचे नाव, शहर किंवा विषय शोधा...",
      filters: "फिल्टर्स",
      filterAttorneys: "वकील फिल्टर करा",
      experience: "अनुभव",
      consultationFee: "सल्लामसलत शुल्क",
      consultation: "सल्लामसलत",
      profile: "प्रोफाइल",
      book: "बुक करा",
      resetFilters: "फिल्टर्स रीसेट करा",
    },
  },
};

const STORAGE_KEY = "thelawgo_ui_lang";
const THEME_STORAGE_KEY = "thelawgo_theme";
const TEXT_SIZE_KEY = "thelawgo_text_size";
const VOICE_SPEED_KEY = "thelawgo_voice_speed";
const ALERTS_KEY = "thelawgo_email_alerts";

interface LanguageContextValue {
  lang: UILanguageCode;
  setLang: (code: UILanguageCode) => void;
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  textSize: TextSizeMode;
  setTextSize: (size: TextSizeMode) => void;
  voiceSpeed: number;
  setVoiceSpeed: (rate: number) => void;
  emailAlerts: boolean;
  setEmailAlerts: (enabled: boolean) => void;
  resetPreferences: () => void;
  t: TranslationDict;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: "en",
  setLang: () => {},
  theme: "light",
  setTheme: () => {},
  toggleTheme: () => {},
  textSize: "standard",
  setTextSize: () => {},
  voiceSpeed: 1.0,
  setVoiceSpeed: () => {},
  emailAlerts: true,
  setEmailAlerts: () => {},
  resetPreferences: () => {},
  t: TRANSLATIONS.en,
});

export function UILanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<UILanguageCode>("en");
  const [theme, setThemeState] = useState<ThemeMode>("light");
  const [textSize, setTextSizeState] = useState<TextSizeMode>("standard");
  const [voiceSpeed, setVoiceSpeedState] = useState<number>(1.0);
  const [emailAlerts, setEmailAlertsState] = useState<boolean>(true);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as UILanguageCode | null;
      if (saved && saved in TRANSLATIONS) setLangState(saved);

      const savedTheme = localStorage.getItem(THEME_STORAGE_KEY) as ThemeMode | null;
      if (savedTheme === "dark" || savedTheme === "light") {
        setThemeState(savedTheme);
        document.documentElement.classList.toggle("dark", savedTheme === "dark");
      }

      const savedSize = localStorage.getItem(TEXT_SIZE_KEY) as TextSizeMode | null;
      if (savedSize === "standard" || savedSize === "large") {
        setTextSizeState(savedSize);
        document.documentElement.classList.toggle("text-large", savedSize === "large");
      }

      const savedSpeed = parseFloat(localStorage.getItem(VOICE_SPEED_KEY) || "1.0");
      if ([0.85, 1.0, 1.2].includes(savedSpeed)) setVoiceSpeedState(savedSpeed);

      const savedAlerts = localStorage.getItem(ALERTS_KEY);
      if (savedAlerts === "false") setEmailAlertsState(false);
    } catch {
      // ignore storage errors
    }
  }, []);

  const setLang = (code: UILanguageCode) => {
    setLangState(code);
    try {
      localStorage.setItem(STORAGE_KEY, code);
      window.dispatchEvent(new CustomEvent("thelawgo-lang-change", { detail: code }));
    } catch {}
  };

  const setTheme = (mode: ThemeMode) => {
    setThemeState(mode);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, mode);
      document.documentElement.classList.toggle("dark", mode === "dark");
    } catch {}
  };

  const toggleTheme = () => setTheme(theme === "light" ? "dark" : "light");

  const setTextSize = (size: TextSizeMode) => {
    setTextSizeState(size);
    try {
      localStorage.setItem(TEXT_SIZE_KEY, size);
      document.documentElement.classList.toggle("text-large", size === "large");
    } catch {}
  };

  const setVoiceSpeed = (rate: number) => {
    setVoiceSpeedState(rate);
    try {
      localStorage.setItem(VOICE_SPEED_KEY, String(rate));
    } catch {}
  };

  const setEmailAlerts = (enabled: boolean) => {
    setEmailAlertsState(enabled);
    try {
      localStorage.setItem(ALERTS_KEY, String(enabled));
    } catch {}
  };

  const resetPreferences = () => {
    setLang("en");
    setTheme("light");
    setTextSize("standard");
    setVoiceSpeed(1.0);
    setEmailAlerts(true);
  };

  return (
    <LanguageContext.Provider
      value={{
        lang,
        setLang,
        theme,
        setTheme,
        toggleTheme,
        textSize,
        setTextSize,
        voiceSpeed,
        setVoiceSpeed,
        emailAlerts,
        setEmailAlerts,
        resetPreferences,
        t: TRANSLATIONS[lang] || TRANSLATIONS.en,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useUILanguage() {
  return useContext(LanguageContext);
}

import { NextResponse } from "next/server";
import { db, getUserFromRequest, syncFromSupabase } from "@/lib/dataStore";
import {
  detectUserLanguage,
  normalizeMultilingualQuery,
  localizeAIResponse,
} from "@/lib/multilingualAI";

export interface AIResourceLink {
  id: number;
  title: string;
  href: string;
}

export interface AIActionLink {
  label: string;
  href: string;
}

function findMatchingResources(query: string, limit = 3): AIResourceLink[] {
  const words = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3);

  const scored = db.resources
    .map((r) => {
      const hay = `${r.title} ${r.category} ${r.summary} ${r.jurisdiction || ""}`.toLowerCase();
      let score = 0;
      for (const w of words) {
        if (hay.includes(w)) score += 1;
      }
      if (r.title.toLowerCase().includes(query) && query.length >= 3) score += 4;
      return { r, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return scored.map(({ r }) => ({
    id: r.id,
    title: r.title,
    href: `/resources/${r.id}`,
  }));
}

interface LawyerSuggestion {
  id: number;
  full_name: string;
  specialization: string;
  experience_years: number;
  fee_per_hour: number;
  location: string;
  rating?: number;
}

interface ClientPreferences {
  maxFee: number | null;
  preferAffordable: boolean;
  preferSenior: boolean;
  minExp: number | null;
  specializationHint: string | null;
  locationHints: string[];
}

function extractClientPreferences(rawMessage: string, query: string): ClientPreferences {
  // Budget / max fee extraction (e.g. "under 200", "below ₹500", "budget 300", "within 250")
  let maxFee: number | null = null;
  const feeMatch = rawMessage.match(/(?:under|below|within|max|budget|upto|up to|less than)\s*(?:rs\.?|inr|₹)?\s*(\d{2,5})/i);
  if (feeMatch) {
    maxFee = parseInt(feeMatch[1], 10);
  }

  // Min experience extraction (e.g. "5+ years", "at least 3 years")
  let minExp: number | null = null;
  const expMatch = rawMessage.match(/(\d{1,2})\s*\+?\s*(?:yrs|years?)/i);
  if (expMatch) {
    minExp = parseInt(expMatch[1], 10);
  }

  const preferAffordable = /\b(cheap|cheapest|affordable|low fee|lowest|budget|economical|reasonable)\b/i.test(query);
  const preferSenior = /\b(senior|experienced|expert|top|best|veteran)\b/i.test(query);

  let specializationHint: string | null = null;
  if (/(criminal|bail|fir|police|arrest|bns|bnss)/i.test(query)) specializationHint = "Criminal";
  else if (/(family|divorce|custody|marriage|maintenance|alimony)/i.test(query)) specializationHint = "Family";
  else if (/(property|land|tenant|rent|evict|rera|real estate)/i.test(query)) specializationHint = "Property";
  else if (/(corporate|company|startup|contract|nda|business|trademark|ip)/i.test(query)) specializationHint = "Corporate";
  else if (/(tax|gst|income tax)/i.test(query)) specializationHint = "Tax";
  else if (/(cyber|scam|upi fraud|phishing|it act)/i.test(query)) specializationHint = "Cyber";
  else if (/(civil|cheque|recovery|consumer|defamation)/i.test(query)) specializationHint = "Civil";
  else if (/(constitutional|writ|fundamental right|high court|supreme court)/i.test(query)) specializationHint = "Constitutional";

  const stopWords = new Set([
    "suggest", "recommend", "lawyer", "lawyers", "advocate", "advocates", "attorney",
    "convenient", "convenience", "help", "choose", "pick", "find", "best", "good",
    "near", "from", "with", "under", "below", "within", "budget", "price", "fee",
    "cheap", "affordable", "experienced", "senior", "online", "remote", "please",
    "want", "need", "looking", "client", "case", "matter", "years", "year", "for",
    "the", "and", "that", "this", "which", "who", "can", "you", "are",
  ]);
  const locationHints = query
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !stopWords.has(w) && !/^\d+$/.test(w));

  return { maxFee, preferAffordable, preferSenior, minExp, specializationHint, locationHints };
}

function recommendLawyersForClient(
  lawyers: LawyerSuggestion[],
  rawMessage: string,
  query: string
): {
  prefs: ClientPreferences;
  recommendations: Array<{ lawyer: LawyerSuggestion; reasons: string[]; exactMatch: boolean }>;
} {
  const prefs = extractClientPreferences(rawMessage, query);
  if (lawyers.length === 0) return { prefs, recommendations: [] };

  const scored = lawyers.map((l) => {
    let score = 0;
    const reasons: string[] = [];
    let exactMatch = true;

    if (prefs.specializationHint) {
      if (l.specialization.toLowerCase().includes(prefs.specializationHint.toLowerCase())) {
        score += 10;
        reasons.push(`Matches ${l.specialization}`);
      } else {
        exactMatch = false;
      }
    }

    if (prefs.maxFee !== null) {
      if (l.fee_per_hour <= prefs.maxFee) {
        score += 8;
        reasons.push(`Within ₹${prefs.maxFee}/hr budget (₹${l.fee_per_hour}/hr)`);
      } else {
        score -= 5;
        exactMatch = false;
      }
    }

    if (prefs.minExp !== null) {
      if (l.experience_years >= prefs.minExp) {
        score += 6;
        reasons.push(`${l.experience_years} yrs experience`);
      } else {
        exactMatch = false;
      }
    }

    const locLower = (l.location || "").toLowerCase();
    const matchedLoc = prefs.locationHints.find((w) => locLower.includes(w));
    if (matchedLoc) {
      score += 6;
      reasons.push(`Location/Bar: ${l.location}`);
    }

    if (prefs.preferAffordable) {
      score += Math.max(0, 10 - Math.floor(l.fee_per_hour / 100));
      reasons.push(`Affordable rate ₹${l.fee_per_hour}/hr`);
    }

    if (prefs.preferSenior) {
      score += Math.min(10, l.experience_years);
      if (!reasons.some((r) => r.includes("experience"))) {
        reasons.push(`${l.experience_years} yrs experience`);
      }
    }

    if (reasons.length === 0) {
      reasons.push(`${l.specialization} • ${l.experience_years} yrs exp • ₹${l.fee_per_hour}/hr`);
    }

    score += (l.rating || 4.8);
    return { lawyer: l, score, reasons, exactMatch };
  });

  scored.sort((a, b) => b.score - a.score);
  return { prefs, recommendations: scored.slice(0, 3) };
}

function detectDeepOrComplicatedQuery(rawMessage: string, query: string): {
  isDeep: boolean;
  reason: string;
  suggestedSpec: string;
} {
  const highStakesPatterns: Array<[RegExp, string, string]> = [
    [/\b(writ|high court|supreme court|slp|appeal|revision|quash|quashing)\b/i, "Appellate or Constitutional litigation requires court-specific drafting and procedural strategy.", "Constitutional"],
    [/\b(chargesheet|charge sheet|non[- ]?bailable|nbw|warrant|summons|anticipatory bail|custody remand|ndps|pmla|cbi|ed\b|money laundering)\b/i, "Criminal charges, warrants, or bail proceedings carry immediate personal liberty risks.", "Criminal"],
    [/\b(draft|review my|review this|vetting|legal notice|reply to notice|received a notice|show cause)\b/i, "Drafting or replying to legal notices and contracts depends on exact clauses and facts.", "Corporate"],
    [/\b(partition|ancestral|title dispute|stay order|injunction|encroachment|rera|possession)\b/i, "Property title disputes and injunctions require reviewing registered deeds and revenue records.", "Property"],
    [/\b(contested|alimony|maintenance amount|child custody|domestic violence|498a|dowry|judicial separation)\b/i, "Contested family disputes involve sensitive evidence, interim orders, and mediation strategy.", "Family"],
    [/\b(nclt|insolvency|bankruptcy|arbitration|shareholder|merger|valuation|ip infringement)\b/i, "Commercial arbitration and corporate disputes require specialized transactional and tribunal counsel.", "Corporate"],
    [/\b(recovery suit|defamation suit|embezzlement|section 138 notice|bounced cheque notice|cheque dishonour case)\b/i, "Statutory deadlines (such as Section 138 notice periods) are strict and require prompt advocate review.", "Civil"],
    [/\b(my case|my situation|what should i do|how to win|help me win|file a case|sue |suing|court hearing|cross[- ]?exam|evidence against)\b/i, "Your question involves specific case facts and legal strategy rather than general information.", "General"],
  ];

  for (const [pattern, reason, spec] of highStakesPatterns) {
    if (pattern.test(rawMessage)) {
      return { isDeep: true, reason, suggestedSpec: spec };
    }
  }

  const wordCount = rawMessage.split(/\s+/).filter(Boolean).length;
  const questionMarks = (rawMessage.match(/\?/g) || []).length;
  if (rawMessage.length > 170 || wordCount >= 28 || questionMarks >= 2) {
    let spec = "General";
    if (/(bail|fir|police|arrest|criminal|crime|murder|theft|assault)/i.test(query)) spec = "Criminal";
    else if (/(divorce|custody|marriage|alimony|family)/i.test(query)) spec = "Family";
    else if (/(property|land|rent|tenant|evict|flat|house)/i.test(query)) spec = "Property";
    else if (/(contract|company|startup|business|tax|gst|trademark|cheque)/i.test(query)) spec = "Corporate";
    return {
      isDeep: true,
      reason: "Your query is detailed and multi-layered, which benefits from a one-on-one review of your facts and documents.",
      suggestedSpec: spec,
    };
  }

  return { isDeep: false, reason: "", suggestedSpec: "General" };
}

function findMatchingLawyers(
  lawyers: LawyerSuggestion[],
  query: string,
  preferredSpec: string
): LawyerSuggestion[] {
  if (lawyers.length === 0) return [];
  const words = query
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !["lawyer", "lawyers", "advocate", "please", "should", "what"].includes(w));

  const scored = lawyers.map((l) => {
    const hay = `${l.full_name} ${l.specialization} ${l.location}`.toLowerCase();
    let score = 0;
    if (preferredSpec !== "General" && l.specialization.toLowerCase().includes(preferredSpec.toLowerCase())) {
      score += 5;
    }
    for (const w of words) {
      if (hay.includes(w)) score += 2;
    }
    return { l, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 2).map((s) => s.l);
}

export async function POST(req: Request) {
  try {
    await syncFromSupabase();
    const user = getUserFromRequest(req.headers.get("authorization"));
    if (!user) {
      return NextResponse.json(
        { detail: "Please sign in to use the AI Legal Assistant." },
        { status: 401 }
      );
    }
    const { message = "" } = await req.json();
    const rawMessage = String(message || "").trim();
    const langInfo = detectUserLanguage(rawMessage);
    const query = normalizeMultilingualQuery(rawMessage);

    const verifiedLawyers = db.lawyers.filter((l) => l.is_verified);
    const settings = db.siteSettings;
    const isLawyerUser = user?.role === "lawyer";

    let response_text = "";
    let resources: AIResourceLink[] = findMatchingResources(query);
    let actions: AIActionLink[] = [];

    // 1. User's own appointments / dashboard query
    if (
      query.includes("my appointment") ||
      query.includes("my booking") ||
      query.includes("my consultation") ||
      query.includes("my dashboard")
    ) {
      if (!user) {
        response_text =
          "You are not signed in yet. Please sign in to view your booked consultations, upcoming timings, and secure chat room.";
        actions = [
          { label: "Sign In", href: "/auth/login" },
          { label: "Book Consultation", href: "/book" },
        ];
      } else {
        const myApps = db.appointments.filter((a) =>
          user.role === "lawyer" ? a.lawyer_id === user.id || db.lawyers.some((l) => l.user_id === user.id && l.id === a.lawyer_id) : a.client_id === user.id
        );
        response_text =
          `Hello ${user.full_name} (${user.role.toUpperCase()}). You currently have ${myApps.length} consultation record${myApps.length === 1 ? "" : "s"} on THE LAW GO.\n\n` +
          "You can manage your sessions, see remaining consultation time, enter encrypted chat/calls during your valid scheduled slot, or rebook ended sessions directly from your dashboard.";
        actions = [
          { label: "Open Dashboard", href: "/dashboard" },
          { label: "My Appointments", href: "/dashboard/appointments" },
          { label: "Secure Chat & Call", href: "/dashboard/secure-chat" },
        ];
      }
    }
    // 2. Contact / Support / Phone / Email / Office Address
    else if (
      query.includes("contact") ||
      query.includes("support") ||
      query.includes("help") ||
      query.includes("email") ||
      query.includes("phone") ||
      query.includes("helpline") ||
      query.includes("hotline") ||
      query.includes("address") ||
      query.includes("office")
    ) {
      response_text =
        "Here is the live official contact & support information for THE LAW GO:\n\n" +
        `• Support Email: ${settings.support_email}\n` +
        `• Contact Email: ${settings.contact_email}\n` +
        `• Phone: ${settings.phone}\n` +
        `• Emergency Hotline: ${settings.emergency_hotline}\n` +
        `• Office Address: ${settings.office_address}\n` +
        `• LinkedIn: ${settings.linkedin_url}`;
      actions = [
        { label: "Book Consultation", href: "/book" },
        { label: "Explore Legal Library", href: "/resources" },
      ];
    }
    // 3. Website overview / features / how it works
    else if (
      query.includes("website") ||
      query.includes("the law go") ||
      query.includes("about") ||
      query.includes("feature") ||
      query.includes("how does this") ||
      query.includes("what can you do") ||
      query.includes("services") ||
      query.includes("platform")
    ) {
      response_text =
        "Welcome to THE LAW GO — a complete digital legal consultancy and statutory library platform.\n\n" +
        "What you can do on this website:\n" +
        `1. Find Verified Lawyers (${verifiedLawyers.length} verified active advocate${verifiedLawyers.length === 1 ? "" : "s"}): Browse profiles, Bar Council numbers, experience, and hourly fees.\n` +
        "2. Book & Pay for Consultations (/book -> /payment): Pick your lawyer, date (today or future), custom manual time, duration (30/60/120 mins), and pay via UPI (GPay, PhonePe, Paytm, BHIM, Amazon Pay, CRED, WhatsApp Pay, Dynamic UPI QR), Card, or Net Banking.\n" +
        "3. Encrypted Chat & Audio/Video Calls (/dashboard/secure-chat): Private 1-on-1 room strictly between you and your paid lawyer. Opens only at your scheduled time and automatically stops when paid time ends.\n" +
        `4. Legal Resources Library (${db.resources.length} Official Bare Acts & PDFs): Read & download the Constitution of India, BNS, BNSS, BSA, Contract Act, GST, Companies Act, and more.\n` +
        "5. Live Legal News (/news): Auto-updated daily from Bar & Bench and national court feeds.\n" +
        "6. AI Legal Assistant (/ai): Preliminary legal guidance + live website navigation.";
      actions = [
        ...(isLawyerUser ? [] : [{ label: "Find a Lawyer", href: "/lawyers" }, { label: "Book Consultation", href: "/book" }]),
        { label: "Legal Resources PDFs", href: "/resources" },
        { label: "Live Legal News", href: "/news" },
      ];
    }
    // 3b. Smart Client-Convenience Lawyer Matchmaker
    else if (
      /\b(suggest|recommend|choose|pick|match|convenient|convenience|best lawyer|affordable lawyer|cheap lawyer|lawyer for me|advocate for me|which lawyer|who should i consult)\b/i.test(query) ||
      (/\b(lawyer|advocate|attorney)\b/i.test(query) &&
        /\b(under|below|budget|cheap|affordable|near|city|location|experience|years|criminal|family|divorce|property|corporate|civil|tax|cyber|fee|price)\b/i.test(query) &&
        !query.includes("register as") &&
        !query.includes("join"))
    ) {
      if (isLawyerUser) {
        response_text =
          "As a registered Advocate, client lawyer-matching is disabled for advocate accounts. Manage your own consultations from your Practice Dashboard.";
        actions = [{ label: "Practice Dashboard", href: "/dashboard" }];
      } else if (verifiedLawyers.length === 0) {
        response_text =
          "There are currently no verified advocates active in the directory yet. Please check back shortly or browse our Legal Resources library.";
        actions = [
          { label: "Browse Lawyers", href: "/lawyers" },
          { label: "Legal Resources", href: "/resources" },
        ];
      } else {
        const { prefs, recommendations } = recommendLawyersForClient(
          verifiedLawyers,
          rawMessage,
          query
        );
        const top = recommendations[0];
        const filterSummary: string[] = [];
        if (prefs.specializationHint) filterSummary.push(`Practice Area: ${prefs.specializationHint}`);
        if (prefs.maxFee !== null) filterSummary.push(`Max Budget: ₹${prefs.maxFee}/hr`);
        if (prefs.minExp !== null) filterSummary.push(`Min Experience: ${prefs.minExp}+ yrs`);
        if (prefs.preferAffordable) filterSummary.push("Preference: Affordable Fee");
        if (prefs.preferSenior) filterSummary.push("Preference: Senior / Experienced");

        const cardsText = recommendations
          .map(
            (rec, idx) =>
              `${idx + 1}. ${rec.lawyer.full_name} — ${rec.lawyer.specialization}\n` +
              `   • Fee: ₹${rec.lawyer.fee_per_hour}/hr | Exp: ${rec.lawyer.experience_years} yrs | Location: ${rec.lawyer.location || "Remote / India"}\n` +
              `   • Why convenient: ${rec.reasons.join(" • ")}`
          )
          .join("\n\n");

        const noteIfNoExactBudget =
          prefs.maxFee !== null && !top.exactMatch
            ? `\nNote: No verified advocate currently charges ₹${prefs.maxFee}/hr or less; showing the closest available verified match.\n`
            : "";

        response_text =
          "Here are the most convenient verified lawyer recommendation(s) tailored to your preferences" +
          (filterSummary.length > 0 ? ` (${filterSummary.join(" | ")})` : "") +
          ":\n\n" +
          cardsText +
          noteIfNoExactBudget +
          "\n\nTip: You can also tell me your exact budget (e.g. 'under ₹300'), city/Bar Council, legal issue (Criminal, Family, Property, Corporate), or preferred experience, and I will narrow it down for you!";

        actions = [
          {
            label: `Book ${top.lawyer.full_name} (₹${top.lawyer.fee_per_hour}/hr)`,
            href: `/book?lawyer=${top.lawyer.id}`,
          },
          {
            label: `View ${top.lawyer.full_name}'s Profile`,
            href: `/lawyers/${top.lawyer.id}`,
          },
          { label: "Compare All Lawyers", href: "/lawyers" },
        ];
      }
    }
    // 4. Booking & Payment / UPI / QR / Timing rules
    else if (
      query.includes("book") ||
      query.includes("payment") ||
      query.includes("pay") ||
      query.includes("upi") ||
      query.includes("qr") ||
      query.includes("fee") ||
      query.includes("price") ||
      query.includes("cost") ||
      query.includes("rebook")
    ) {
      response_text =
        "How Consultation Booking & Payment Works on THE LAW GO:\n\n" +
        "1. Select Professional (/book): Choose your specialization & verified advocate (you can also enter /book directly from any lawyer profile).\n" +
        "2. Choose Date, Custom Time & Duration: Select today or any future date (past dates are blocked), type your preferred time manually (e.g. 05:30 PM), and select 30, 60, or 120 minutes.\n" +
        "3. Complete Payment (/payment): Pay via any UPI app (Google Pay, PhonePe, Paytm, BHIM, Amazon Pay, CRED, WhatsApp Pay), generate a live UPI QR code, or use Debit/Credit Card or Net Banking.\n" +
        "4. Valid-Time Access: Your encrypted chat and audio/video call open strictly at your scheduled time and automatically disconnect when time ends (with a Rebook option afterward).";
      actions = isLawyerUser
        ? [{ label: "Practice Dashboard", href: "/dashboard" }]
        : [
            { label: "Book Consultation", href: "/book" },
            { label: "Browse Lawyers", href: "/lawyers" },
          ];
    }
    // 5. Video call / Audio call / Secure chat
    else if (
      query.includes("video") ||
      query.includes("audio") ||
      query.includes("voice call") ||
      query.includes("call") ||
      query.includes("secure chat") ||
      query.includes("chat")
    ) {
      response_text =
        "Encrypted Consultation Chat & Live Audio/Video Calls:\n\n" +
        "• Privacy Guaranteed: Your details and chat room are shared strictly with the specific lawyer you paid.\n" +
        "• Live WebRTC Calls: Inside /dashboard/secure-chat, click the Phone icon for Voice Call or Video icon for HD Video Call (supports Mute, Camera On/Off, and incoming call Accept/Decline).\n" +
        "• Strict Timer Lock: Access opens only at your booked date & time, warns you before ending, and disconnects calls & disables chat automatically when paid time ends.";
      actions = [
        { label: "Open Secure Chat & Calls", href: "/dashboard/secure-chat" },
        { label: "My Appointments", href: "/dashboard/appointments" },
      ];
    }
    // 6. Lawyers / Advocates / Join / Bar Number
    else if (
      query.includes("lawyer") ||
      query.includes("advocate") ||
      query.includes("attorney") ||
      /\bbar\b/.test(query) ||
      query.includes("register as") ||
      query.includes("join")
    ) {
      if (isLawyerUser) {
        response_text =
          "As a registered Advocate, browsing other lawyers' profiles is restricted. You can manage your own profile, rates, paid clients, and follow-up bookings from your Practice Dashboard.";
        actions = [
          { label: "Practice Dashboard", href: "/dashboard" },
          { label: "Client Chats", href: "/dashboard/secure-chat" },
        ];
      } else if (query.includes("join") || query.includes("bar") || query.includes("register as")) {
        response_text =
          "To join THE LAW GO as a Verified Advocate:\n\n" +
          "1. Open the Advocate Registration page (/auth/lawyer-registration) and verify your email via 6-digit Email OTP.\n" +
          "2. Enter your valid Indian Bar Council Enrollment Number (e.g., D/1234/2020 or MAH/5678/2019), specialization, experience, and hourly consultation fee.\n" +
          "3. Once an administrator reviews and approves your credentials, your profile appears in Find a Lawyer and clients can book paid consultations with you.";
        actions = [
          { label: "Advocate Registration", href: "/auth/lawyer-registration" },
          { label: "Browse Verified Lawyers", href: "/lawyers" },
        ];
      } else if (verifiedLawyers.length === 0) {
        response_text =
          "There are currently 0 verified advocates listed in the live directory (new advocate applications await admin approval). You can check the directory or apply as a verified advocate below.";
        actions = [
          { label: "Find a Lawyer", href: "/lawyers" },
          { label: "Join as Advocate", href: "/auth/lawyer-registration" },
        ];
      } else {
        const matched = verifiedLawyers.filter((l) => {
          const hay = `${l.full_name} ${l.specialization} ${l.location}`.toLowerCase();
          return query
            .split(/[^a-z0-9]+/)
            .filter((w) => w.length >= 3 && !["lawyer", "lawyers", "advocate", "find", "available"].includes(w))
            .some((w) => hay.includes(w));
        });
        const listToShow = (matched.length > 0 ? matched : verifiedLawyers).slice(0, 5);
        const summaryLines = listToShow
          .map(
            (l) =>
              `• ${l.full_name} — ${l.specialization} (${l.location || "India"}) • ${l.experience_years} yrs exp • ₹${l.fee_per_hour}/hr`
          )
          .join("\n");
        response_text =
          `We currently have ${verifiedLawyers.length} verified advocate${verifiedLawyers.length === 1 ? "" : "s"} available on THE LAW GO:\n\n` +
          `${summaryLines}\n\n` +
          "Click below to view full profiles or book a paid consultation directly.";
        actions = [
          { label: "Browse All Lawyers", href: "/lawyers" },
          ...(listToShow[0]
            ? [{ label: `Book ${listToShow[0].full_name}`, href: `/book?lawyer=${listToShow[0].id}` }]
            : []),
        ];
      }
    }
    // 7. Legal Resources / Bare Acts / PDFs
    else if (
      query.includes("resource") ||
      query.includes("pdf") ||
      query.includes("bare act") ||
      query.includes("library") ||
      query.includes("constitution") ||
      query.includes("bns") ||
      query.includes("bnss") ||
      query.includes("bsa") ||
      query.includes("gst") ||
      query.includes("traffic")
    ) {
      const matched = resources.length > 0 ? resources : db.resources.slice(0, 4).map((r) => ({ id: r.id, title: r.title, href: `/resources/${r.id}` }));
      resources = matched;
      response_text =
        `THE LAW GO Legal Resources Library hosts ${db.resources.length} official statutory Bare Acts & citizen legal PDFs (including the Constitution of India, BNS, BNSS, BSA, Contract Act, CPC, Companies Act, GST, and Motor Vehicles guides).\n\n` +
        "Click any resource below to view its statutory summary or read/download the official PDF directly.";
      actions = [{ label: "Open Full Legal Library", href: "/resources" }];
    }
    // 8. News & Insights
    else if (query.includes("news") || query.includes("update") || query.includes("insight") || query.includes("supreme court")) {
      response_text =
        "The News & Insights section (/news) is connected to live legal RSS feeds (Bar & Bench and Google News Legal India) and updates automatically every day with Supreme Court rulings, High Court judgments, and regulatory updates.";
      actions = [{ label: "Open Live Legal News", href: "/news" }];
    }
    // 9. Login / Register / OTP / Forgot Password
    else if (
      query.includes("login") ||
      query.includes("sign in") ||
      query.includes("register") ||
      query.includes("account") ||
      query.includes("otp") ||
      query.includes("password") ||
      query.includes("forgot")
    ) {
      response_text =
        "Account & Security Features on THE LAW GO:\n\n" +
        "• Client Registration (/auth/register): Sign up with your name, email (verified via 6-digit Email OTP), phone, and password.\n" +
        "• Sign In (/auth/login): Access your client dashboard, lawyer practice dashboard, or admin portal.\n" +
        "• Forgot Password (/auth/forgot-password): Request a 6-digit reset OTP to your registered email and set a new password immediately.";
      actions = [
        { label: "Sign In", href: "/auth/login" },
        { label: "Create Client Account", href: "/auth/register" },
        { label: "Forgot Password", href: "/auth/forgot-password" },
      ];
    }
    // 10. Substantive Legal Q&A (linked with real Bare Acts & Booking actions)
    else if (query.includes("tenant") || query.includes("rent") || query.includes("eviction") || query.includes("landlord") || query.includes("property")) {
      response_text =
        "Under Indian tenancy and property laws, landlords must provide formal written notice in accordance with the lease agreement and applicable state Rent Control Acts before initiating eviction proceedings. Self-help evictions (changing locks or cutting utilities without a court order) are unlawful.\n\n" +
        "Key Steps:\n" +
        "1. Review your registered lease/rent agreement clauses and notice period.\n" +
        "2. Preserve rent receipts, bank transfer records, and written communication.\n" +
        "3. Consult a verified Civil & Property Law advocate on THE LAW GO if you receive an eviction or legal notice.";
      if (resources.length === 0) {
        resources = findMatchingResources("registration contract civil");
      }
      actions = isLawyerUser ? [] : [{ label: "Book Property Consultation", href: "/book" }];
    } else if (query.includes("divorce") || query.includes("custody") || query.includes("marriage") || query.includes("maintenance")) {
      response_text =
        "Family law matters (marriage dissolution, maintenance, and child custody) are governed by personal laws (such as the Hindu Marriage Act, 1955, Special Marriage Act, or Muslim Personal Law). Courts evaluate child custody strictly under the 'Best Interests & Welfare of the Child' standard.\n\n" +
        "Recommended Steps:\n" +
        "1. Keep marriage certificates, address proof, and financial records ready.\n" +
        "2. Consider family mediation before contested litigation.\n" +
        "3. Book a private consultation with a verified Family Law specialist on THE LAW GO.";
      if (resources.length === 0) {
        resources = findMatchingResources("marriage hindu muslim");
      }
      actions = isLawyerUser ? [] : [{ label: "Book Family Law Consultation", href: "/book" }];
    } else if (query.includes("contract") || query.includes("business") || query.includes("nda") || query.includes("company") || query.includes("trademark") || query.includes("breach")) {
      response_text =
        "Under the Indian Contract Act, 1872, a valid agreement requires lawful offer, acceptance, free consent, lawful consideration, and competence to contract. For startups and commercial deals, clearly specify IP ownership, confidentiality (NDA), arbitration seat, and termination notice.\n\n" +
        "You can read the Indian Contract Act, 1872 and Companies Act, 2013 PDFs in our Legal Resources library or book a corporate lawyer directly.";
      if (resources.length === 0) {
        resources = findMatchingResources("contract companies");
      }
      actions = isLawyerUser
        ? [{ label: "Open Legal Library", href: "/resources" }]
        : [
            { label: "Book Corporate Consultation", href: "/book" },
            { label: "Open Legal Library", href: "/resources" },
          ];
    } else if (query.includes("bail") || query.includes("arrest") || query.includes("police") || query.includes("criminal") || query.includes("fir")) {
      response_text =
        "Under the Constitution of India (Articles 20–22) and the Bharatiya Nagarik Suraksha Sanhita, 2023 (BNSS):\n" +
        "1. Right to know grounds of arrest and right to consult a legal practitioner of your choice.\n" +
        "2. Mandatory production before a Magistrate within 24 hours of arrest.\n" +
        "3. Protection against self-incrimination and access to regular or anticipatory bail.\n\n" +
        "Check the BNS, BNSS, and BSA PDFs in Legal Resources or book a Criminal Law advocate immediately.";
      if (resources.length === 0) {
        resources = findMatchingResources("bharatiya nyaya sanhita bnss constitution");
      }
      actions = isLawyerUser
        ? [{ label: "Read Criminal Law PDFs", href: "/resources" }]
        : [
            { label: "Book Urgent Consultation", href: "/book" },
            { label: "Read Criminal Law PDFs", href: "/resources" },
          ];
    } else if (query.includes("consumer") || query.includes("refund") || query.includes("defective") || query.includes("e-daakhil") || query.includes("warranty")) {
      response_text =
        "Under the Consumer Protection Act, 2019, consumers have the right to seek replacement, refund, or compensation for defective goods or deficient services through District, State, or National Consumer Commissions (including e-Daakhil online filing).\n\n" +
        "Key Steps:\n" +
        "1. Preserve invoices, warranty cards, and written complaint emails.\n" +
        "2. Send a formal written grievance / legal notice to the seller or service provider.";
      actions = isLawyerUser ? [] : [{ label: "Consult a Lawyer", href: "/book" }];
    } else if (query.includes("cyber") || query.includes("scam") || query.includes("upi fraud") || query.includes("hack") || query.includes("phishing") || query.includes("online fraud")) {
      response_text =
        "For cyber fraud, UPI scams, or identity theft in India (Information Technology Act, 2000 & BNS Section 318):\n" +
        "1. Immediately call the National Cyber Crime Helpline 1930 and file a report at cybercrime.gov.in to freeze disputed funds.\n" +
        "2. Notify your bank in writing with transaction IDs, timestamps, and screenshots.\n" +
        "3. File a local police complaint / FIR if recovery or prosecution is required.";
      actions = isLawyerUser ? [] : [{ label: "Consult Cyber Law Advocate", href: "/book" }];
    } else if (query.includes("cheque") || query.includes("138") || query.includes("loan") || query.includes("debt") || query.includes("recovery")) {
      response_text =
        "Under Section 138 of the Negotiable Instruments Act, 1881, dishonour of a cheque for insufficient funds is a compoundable offence with strict statutory timelines:\n" +
        "1. Present the cheque within its validity (3 months).\n" +
        "2. Issue a written statutory demand notice within 30 days of receiving the bank return memo.\n" +
        "3. If unpaid within 15 days of notice receipt, a complaint must be filed before the Magistrate within the next 30 days.";
      actions = isLawyerUser ? [] : [{ label: "Consult Civil/Recovery Lawyer", href: "/book" }];
    } else if (query.includes("salary") || query.includes("termination") || query.includes("fired") || query.includes("employer") || query.includes("employee") || query.includes("posh") || query.includes("workplace")) {
      response_text =
        "Under Indian Labour & Employment laws (Payment of Wages Act, Industrial Relations Code, and POSH Act, 2013):\n" +
        "• Employees are entitled to agreed wages, notice pay/retrenchment compliance per their appointment letter, and safe working conditions.\n" +
        "• Wrongful termination or unpaid dues can be pursued via formal demand notice, Labour Commissioner conciliation, or Civil/Labour Court.";
      actions = isLawyerUser ? [] : [{ label: "Consult Employment Lawyer", href: "/book" }];
    } else if (query.includes("rti") || query.includes("fundamental right") || query.includes("article 21") || query.includes("article 32") || query.includes("constitution")) {
      response_text =
        "Under the Constitution of India (Part III, Articles 12–35) and the Right to Information Act, 2005:\n" +
        "• Citizens enjoy Fundamental Rights including Equality (Art. 14), Freedom of Speech (Art. 19), and Life & Personal Liberty (Art. 21).\n" +
        "• Enforcement remedies exist via Writ Petitions before High Courts (Art. 226) and the Supreme Court (Art. 32).\n" +
        "• You can also seek public records from government authorities using an RTI application.";
      if (resources.length === 0) {
        resources = findMatchingResources("constitution");
      }
      actions = isLawyerUser
        ? [{ label: "Read Constitution PDF", href: "/resources/1" }]
        : [
            { label: "Read Constitution PDF", href: "/resources/1" },
            { label: "Consult Constitutional Lawyer", href: "/book" },
          ];
    } else if (query.includes("challan") || query.includes("traffic") || query.includes("accident") || query.includes("driving") || query.includes("motor vehicle")) {
      response_text =
        "Under the Motor Vehicles Act, 1988 (as amended in 2019):\n" +
        "• Traffic challans can be verified and contested before Virtual/Lok Adalat or Magistrate courts with valid RC, DL, Insurance, and PUC.\n" +
        "• Road accident injury/fatality compensation claims are filed before the Motor Accidents Claims Tribunal (MACT).";
      if (resources.length === 0) {
        resources = findMatchingResources("motor vehicles traffic");
      }
      actions = isLawyerUser ? [{ label: "Open Legal Library", href: "/resources" }] : [{ label: "Consult a Lawyer", href: "/book" }];
    } else if (query.includes("tax") || query.includes("gst") || query.includes("income tax")) {
      response_text =
        "Under Indian Tax & GST statutes (CGST Act, 2017 & Income-tax Act, 1961):\n" +
        "• Maintain invoices, ITC reconciliations (GSTR-2B/3B), and timely replies to show-cause notices within statutory windows.\n" +
        "• Disputed tax demands can be appealed before Appellate Authorities and Tribunals.";
      if (resources.length === 0) {
        resources = findMatchingResources("gst tax");
      }
      actions = isLawyerUser ? [{ label: "Open Legal Library", href: "/resources" }] : [{ label: "Consult Tax Advocate", href: "/book" }];
    } else {
      response_text =
        `Thank you for asking about "${rawMessage}".\n\n` +
        "While I can provide general legal principles and platform guidance on Indian law (Criminal/BNS/BNSS, Constitutional Rights, Contracts, Family, Property, Consumer, Cyber Fraud, Employment, Cheque Bounce, and Tax/GST), your question appears specific or complex enough that an individualized legal review is recommended.";
      actions = [
        ...(isLawyerUser ? [] : [{ label: "Connect with a Lawyer", href: "/lawyers" }, { label: "Book Consultation", href: "/book" }]),
        { label: "Legal Resources", href: "/resources" },
      ];
    }

    // Deep / complicated question escalation: directly recommend connecting with a verified lawyer
    const escalation = detectDeepOrComplicatedQuery(rawMessage, query);
    const isFallbackHandled = response_text.includes("individualized legal review is recommended");
    if ((escalation.isDeep || isFallbackHandled) && !isLawyerUser) {
      const recommendedLawyers = findMatchingLawyers(
        verifiedLawyers,
        query,
        escalation.suggestedSpec
      );
      const reasonText =
        escalation.reason ||
        "Complex or fact-specific matters require tailored legal advice from a licensed advocate.";

      if (recommendedLawyers.length > 0) {
        const lawyerLines = recommendedLawyers
          .map(
            (l) =>
              `• ${l.full_name} — ${l.specialization} (${l.experience_years} yrs exp • ₹${l.fee_per_hour}/hr)`
          )
          .join("\n");
        response_text +=
          `\n\n⚖️ Need Deeper Legal Strategy? Connect With a Verified Lawyer:\n` +
          `${reasonText}\n\n` +
          `Recommended Advocate${recommendedLawyers.length > 1 ? "s" : ""} on THE LAW GO:\n${lawyerLines}`;
        actions = [
          {
            label: `Connect with ${recommendedLawyers[0].full_name}`,
            href: `/book?lawyer=${recommendedLawyers[0].id}`,
          },
          { label: "Browse All Lawyers", href: "/lawyers" },
          ...actions.filter((a) => !a.href.startsWith("/book") && a.href !== "/lawyers").slice(0, 1),
        ];
      } else {
        response_text +=
          `\n\n⚖️ Connect With a Verified Lawyer:\n` +
          `${reasonText} Please book a private 1-on-1 consultation with a verified advocate on THE LAW GO for exact case strategy and document drafting.`;
        actions = [
          { label: "Browse Verified Lawyers", href: "/lawyers" },
          { label: "Book Consultation", href: "/book" },
        ];
      }
    }

    let topicKey: string | undefined;
    if (query.includes("book") || query.includes("payment") || query.includes("upi")) topicKey = "booking";
    else if (query.includes("lawyer") || query.includes("advocate")) topicKey = "lawyers";
    else if (query.includes("bail") || query.includes("arrest") || query.includes("police") || query.includes("criminal")) topicKey = "criminal";
    else if (query.includes("property") || query.includes("tenant") || query.includes("rent")) topicKey = "property";
    else if (query.includes("divorce") || query.includes("marriage") || query.includes("custody")) topicKey = "family";
    else if (query.includes("contract") || query.includes("business") || query.includes("company")) topicKey = "contract";
    else if (query.includes("cyber") || query.includes("scam")) topicKey = "cyber";
    else if (query.includes("support") || query.includes("contact")) topicKey = "support";

    const localizedResponse = localizeAIResponse(response_text, langInfo.lang, topicKey);

    return NextResponse.json({
      response: localizedResponse,
      detected_language: langInfo.label,
      speech_lang: langInfo.speechLang,
      relevant_resources: resources,
      actions,
      disclaimer:
        "Disclaimer: THE LAW GO AI Assistant provides live platform assistance and preliminary educational legal information. It does not constitute formal legal advice or representation.",
    });
  } catch (err: any) {
    return NextResponse.json({ detail: err.message || "AI error" }, { status: 500 });
  }
}

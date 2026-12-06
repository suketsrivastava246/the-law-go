import crypto from "crypto";
import { supabase, isSupabaseConfigured } from "./supabase";

export type Role = "admin" | "lawyer" | "client";

export type User = {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  password_hash: string;
  role: Role;
  avatar_url?: string;
  is_active: boolean;
  created_at?: string;
};

export type SiteSettings = {
  support_email: string;
  contact_email: string;
  phone: string;
  emergency_hotline: string;
  linkedin_url: string;
  office_address: string;
};

export type Lawyer = {
  id: number;
  user_id: number;
  full_name: string;
  email: string;
  phone: string;
  specialization: string;
  experience_years: number;
  bar_number: string;
  qualifications: string;
  location: string;
  fee_per_hour: number;
  about: string;
  avatar_url?: string;
  rating: number;
  reviews_count: number;
  languages: string;
  is_verified: boolean;
  documents?: {
    name: string;
    type: string;
    size?: string;
    url?: string;
    uploaded_at?: string;
  }[];
  linkedin_url?: string;
  support_email?: string;
  contact_email?: string;
  is_publicly_visible?: boolean;
  user?: {
    id: number;
    full_name: string;
    email: string;
    phone: string;
    role: string;
  };
};

export type LegalResource = {
  id: number;
  title: string;
  category: string;
  summary: string;
  content: string;
  author: string;
  read_time: string;
  jurisdiction: string;
  pdf_url?: string;
  file_name?: string;
  page_count?: number;
  created_at?: string;
};

export type HeroSlide = {
  id: number;
  title: string;
  subtitle: string;
  image_url: string;
  button_text: string;
  button_url: string;
  sort_order: number;
  is_active: boolean;
};

export type Appointment = {
  id: number;
  client_id: number;
  lawyer_id: number;
  specialization: string;
  consultation_type: string;
  date: string;
  time_slot: string;
  brief_subject: string;
  detailed_description?: string;
  status: "pending" | "confirmed" | "completed" | "cancelled";
  payment_status?: "paid" | "unpaid";
  paid_amount?: number;
  payment_method?: string;
  payment_reference?: string;
  paid_at?: string;
  duration_minutes?: number;
  session_started_at?: string;
  session_expires_at?: string;
  lawyer?: {
    id: number;
    full_name: string;
    email: string;
    phone: string;
    specialization: string;
    avatar_url?: string;
  };
};

export type ChatMessage = {
  id: string;
  conversation_key: string;
  appointment_id?: number;
  sender_role: "lawyer" | "client";
  sender_id?: number;
  sender_name: string;
  recipient_role?: "lawyer" | "client";
  recipient_id?: number;
  text: string;
  created_at: string;
  time: string;
  status: "sent" | "delivered" | "read";
  attachment?: { name: string; size: string; type: string; data_url?: string };
};

export type CallSdpPayload = {
  type: "offer" | "answer" | "pranswer" | "rollback";
  sdp?: string;
};

export type CallIceCandidatePayload = {
  candidate?: string;
  sdpMid?: string | null;
  sdpMLineIndex?: number | null;
  usernameFragment?: string | null;
};

export type CallSignalSession = {
  id: string;
  conversation_key: string;
  appointment_id: number;
  mode: "voice" | "video";
  caller_user_id: number;
  caller_name: string;
  caller_role: "lawyer" | "client";
  callee_user_id: number;
  callee_name: string;
  status: "ringing" | "accepted" | "rejected" | "ended" | "expired";
  offer?: CallSdpPayload | null;
  answer?: CallSdpPayload | null;
  caller_candidates: CallIceCandidatePayload[];
  callee_candidates: CallIceCandidatePayload[];
  created_at: string;
  updated_at: string;
};

export type CallRecording = {
  id: string;
  call_id: string;
  conversation_key: string;
  appointment_id: number;
  mode: "video" | "voice";
  client_user_id: number;
  client_name: string;
  lawyer_id: number;
  lawyer_user_id: number;
  lawyer_name: string;
  recorded_by_user_id: number;
  recorded_by_role: "client" | "lawyer" | "admin";
  duration_seconds: number;
  mime_type: string;
  size_label: string;
  data_url: string;
  created_at: string;
};

export type NotificationRecord = {
  id: string;
  recipient_user_id: number;
  recipient_role: "admin" | "lawyer" | "client";
  recipient_name: string;
  recipient_email: string;
  recipient_phone?: string;
  event_type: "client_registered" | "lawyer_registered" | "lawyer_approved" | "appointment_booked";
  title: string;
  message: string;
  email_sent: boolean;
  email_error?: string;
  whatsapp_sent: boolean;
  whatsapp_url?: string;
  whatsapp_error?: string;
  read: boolean;
  created_at: string;
};

// ─── Initial Users (System Admin Only; No Demo Accounts) ──────────────────────
const initialUsers: User[] = [
  {
    id: 1,
    full_name: "System Administrator",
    email: "admin@thelawgo.com",
    phone: "+1 800-555-0100",
    password_hash: "admin123",
    role: "admin",
    avatar_url: "",
    is_active: true,
  },
];

const initialLawyers: Lawyer[] = [];

const initialResources: LegalResource[] = [
  {
    "id": 1,
    "title": "The Constitution of India",
    "category": "Constitution",
    "summary": "The supreme legal charter of the Republic of India defining fundamental rights, directive principles of state policy, citizenship, parliament, judiciary, emergency provisions, and constitutional remedies.",
    "content": "The Constitution of India is the supreme law of the land, establishing the framework of government, dividing powers between the Union and the States, and guaranteeing fundamental freedoms to all citizens.\n\n### 1. Fundamental Rights (Articles 12 \u2013 35)\nPart III guarantees vital protections against arbitrary state interference:\n\u2022 Right to Equality (Articles 14\u201318): Equality before the law and prohibition of discrimination based on religion, race, caste, sex, or place of birth.\n\u2022 Right to Freedom (Articles 19\u201322): Protection of speech, assembly, association, movement, residence, and profession, along with procedural safeguards on arrest.\n\u2022 Right against Exploitation (Articles 23\u201324): Prohibition of human trafficking and hazardous child labour.\n\u2022 Freedom of Religion (Articles 25\u201328): Freedom of conscience and the right to profess, practice, and propagate religion.\n\u2022 Cultural and Educational Rights (Articles 29\u201330): Protection of minority interests and right to establish educational institutions.\n\u2022 Right to Constitutional Remedies (Article 32): The cornerstone right to approach the Supreme Court directly for the enforcement of Fundamental Rights via writs (Habeas Corpus, Mandamus, Prohibition, Quo Warranto, Certiorari).\n\n### 2. Directive Principles & Fundamental Duties\nPart IV outlines socioeconomic goals guiding legislative enactments, while Part IVA (Article 51A) enumerates the moral and civic duties of every Indian citizen.\n\n### 3. Judicial Architecture & Federalism\nEstablishes an independent unified judiciary with the Supreme Court at the apex, High Courts across states, and autonomous dispute mechanisms between the Union and State governments.",
    "author": "Constituent Assembly of India / Ministry of Law",
    "read_time": "25 min primer",
    "jurisdiction": "Federal / Republic of India",
    "pdf_url": "/legal-docs/The_Constitution_of_India.pdf",
    "file_name": "The_Constitution_of_India.pdf",
    "page_count": 404
  },
  {
    "id": 2,
    "title": "The Bharatiya Nyaya Sanhita, 2023 (BNS)",
    "category": "Criminal Law",
    "summary": "India's modern substantive criminal penal code replacing the Indian Penal Code (IPC) 1860, codifying offenses against the human body, property, public order, and women & children with community service provisions.",
    "content": "The Bharatiya Nyaya Sanhita, 2023 (Act No. 45 of 2023) modernizes India's substantive criminal jurisprudence, superseding the Indian Penal Code of 1860 with a citizen-centric, streamlined framework.\n\n### 1. Architecture of the Sanhita\nComprising 358 sections organized into 20 chapters, the BNS introduces progressive sentencing reforms, rationalized punishment tiers, and legal definitions reflecting modern technological and societal realities.\n\n### 2. Landmark Additions & Reforms\n\u2022 Community Service as Punishment: Introduced for minor misdemeanors and first-time petty offenses as an alternative to incarceration.\n\u2022 Offenses Against Women & Children: Consolidated into Chapter V, introducing stringent statutory minimums for aggravated sexual offenses and gang rape.\n\u2022 Organized Crime & Terrorist Acts: Codified under Section 111 & 113 to address syndicates, cybercrime rings, trafficking, and extortion without requiring state-level ad-hoc legislation.\n\u2022 Mob Lynching & Hate Offenses: Explicit penalties formulated for murder or grievous hurt committed on grounds of race, caste, sex, or place of birth by a group of five or more persons.\n\n### 3. Decolonized Statutory Vocabulary\nModernizes archaic Victorian penal concepts, streamlines abetment and criminal conspiracy, and enhances judicial discretion in proportionate sentencing.",
    "author": "Parliament of India / Ministry of Law & Justice",
    "read_time": "20 min read",
    "jurisdiction": "Criminal Courts (National)",
    "pdf_url": "/legal-docs/Bharatiya_Nyaya_Sanhita_2023.pdf",
    "file_name": "Bharatiya_Nyaya_Sanhita_2023.pdf",
    "page_count": 137
  },
  {
    "id": 3,
    "title": "The Bharatiya Nagarik Suraksha Sanhita, 2023 (BNSS)",
    "category": "Criminal Law",
    "summary": "Comprehensive procedural code replacing the CrPC 1973, setting mandatory rules for electronic FIRs, forensic crime scene investigations, detention timelines, trial in absentia, and revised bail norms.",
    "content": "The Bharatiya Nagarik Suraksha Sanhita, 2023 (Act No. 46 of 2023) governs criminal procedural law in India, establishing transparent investigation rules, digital court processes, and rights of arrested persons.\n\n### 1. Key Procedural Innovations\n\u2022 Mandatory Forensic Evidence: Forensic investigation is made mandatory for offenses carrying punishments of 7 years or more under Section 176(3).\n\u2022 Zero FIR & Electronic FIR: Citizens can report offenses at any police station regardless of territorial jurisdiction, with electronic filing options formalized.\n\u2022 Time-Bound Police Inquiries: Clear statutory deadlines for investigation, filing of police reports (chargesheets), and framing of charges within 60 days of commitment.\n\u2022 Trials in Absentia: Section 356 permits trial and sentencing of proclaimed offenders who have absconded to evade justice.\n\n### 2. Bail Reforms & Detainee Protections\n\u2022 Under Section 479, first-time undertrial prisoners who have served one-third of the maximum sentence are eligible for mandatory release on personal bond.\n\u2022 Audio-video recording of search, seizure, and witness statements to eliminate custodial coercion and evidence tampering.\n\n### 3. Integrated Criminal Justice System (ICJS)\nSeamless digital interoperability between courts, police stations, forensic laboratories, and correctional facilities across India.",
    "author": "Parliament of India / Ministry of Home Affairs",
    "read_time": "22 min read",
    "jurisdiction": "Criminal Courts & Police Stations",
    "pdf_url": "/legal-docs/Bharatiya_Nagarik_Suraksha_Sanhita_2023.pdf",
    "file_name": "Bharatiya_Nagarik_Suraksha_Sanhita_2023.pdf",
    "page_count": 297
  },
  {
    "id": 4,
    "title": "The Bharatiya Sakshya Adhiniyam, 2023 (BSA)",
    "category": "Criminal Law",
    "summary": "The statutory law of evidence replacing the Indian Evidence Act 1872, officially recognizing digital and electronic records as primary evidence and formulating modern witness protection standards.",
    "content": "The Bharatiya Sakshya Adhiniyam, 2023 (Act No. 47 of 2023) consolidates and standardizes the admissibility and evaluation of evidence in Indian courts.\n\n### 1. Digital Evidence as Primary Evidence\nSection 61 recognizes electronic and digital records as primary evidence on equal footing with paper documents. This includes server logs, cloud storage entries, mobile messages, emails, digital certificates, and semiconductor memory records.\n\n### 2. Certificates & Electronic Integrity\nSection 63 establishes streamlined certification procedures for electronic records, dispensing with cumbersome technical affidavits when system integrity can be verified cryptographically or through official forensic verification.\n\n### 3. Witness Examination & Joint Trials\n\u2022 Modernized provisions on accomplice evidence, presumption of legitimacy, burden of proof in criminal trials, and examination through audio-video electronic means.\n\u2022 Protection of vulnerable witnesses and children during cross-examination.",
    "author": "Parliament of India / Ministry of Law & Justice",
    "read_time": "15 min read",
    "jurisdiction": "Civil & Criminal Courts",
    "pdf_url": "/legal-docs/Bharatiya_Sakshya_Adhiniyam_2023.pdf",
    "file_name": "Bharatiya_Sakshya_Adhiniyam_2023.pdf",
    "page_count": 98
  },
  {
    "id": 5,
    "title": "The Indian Contract Act, 1872",
    "category": "Corporate Law",
    "summary": "The fundamental commercial legislation governing legal agreements, offer and acceptance, consideration, breach of contract, specific performance, and special contracts of indemnity and guarantee.",
    "content": "The Indian Contract Act, 1872 (Act No. 9 of 1872) establishes the foundational legal framework under which all commercial enterprise, service relationships, and financial transactions operate.\n\n### 1. Essential Elements of a Valid Contract (Section 10)\nAn agreement is enforceable as a contract when made with:\n\u2022 Free consent of parties competent to contract (Section 13\u201322).\n\u2022 Lawful consideration and lawful object (Section 23\u201325).\n\u2022 Absence of express statutory prohibition or declared voidness.\n\n### 2. Breach of Agreement and Remedies (Sections 73 \u2013 75)\n\u2022 Consequential & General Damages: The injured party is entitled to compensation for direct losses naturally arising in the usual course of things from breach (Hadley v. Baxendale doctrine).\n\u2022 Liquidated Damages & Penalties: Section 74 empowers courts to award reasonable compensation not exceeding the pre-agreed sum, preventing penal exploitation.\n\n### 3. Special Contracts\n\u2022 Indemnity and Guarantee (Sections 124\u2013147): Rights of surety, discharge of guarantor obligations.\n\u2022 Bailment and Pledge (Sections 148\u2013181): Bailee standard of reasonable care, rights of pawnee.\n\u2022 Law of Agency (Sections 182\u2013238): Principal's liability for agent acts and ostensible authority.",
    "author": "Legislative Department / Commercial Law Division",
    "read_time": "18 min read",
    "jurisdiction": "Commercial & Civil Courts",
    "pdf_url": "/legal-docs/Indian_Contract_Act_1872.pdf",
    "file_name": "Indian_Contract_Act_1872.pdf",
    "page_count": 53
  },
  {
    "id": 6,
    "title": "The Code of Civil Procedure, 1908 (CPC)",
    "category": "Civil Litigation",
    "summary": "The definitive procedural code governing the institution of civil suits, plaints, written statements, temporary injunctions, execution of decrees, and civil appellate remedies.",
    "content": "The Code of Civil Procedure, 1908 (Act No. 5 of 1908) regulates the administration and procedure of civil courts across India.\n\n### 1. Core Principles of Civil Adjudication\n\u2022 Res Judicata (Section 11): Bars subsequent litigation on matters directly and substantially in issue in a former suit between the same parties decided by a competent court.\n\u2022 Inherent Powers of Civil Courts (Section 151): Preserves the court's authority to make orders necessary for the ends of justice or to prevent abuse of process.\n\n### 2. Key Orders in Civil Practice\n\u2022 Order VI: General Rules of Pleadings (material facts must be stated, evidence omitted).\n\u2022 Order VII: Requisites of a Plaint & Grounds for Rejection (Rule 11).\n\u2022 Order VIII: Written Statement, Set-off, and Counter-claim timelines.\n\u2022 Order XXXIX (Rules 1 & 2): Temporary Injunctions\u2014Prima Facie Case, Balance of Convenience, and Irreparable Injury criteria.\n\u2022 Order XXI: Detailed mechanisms for attachment, sale, and execution of civil decrees.",
    "author": "Ministry of Law & Justice / Civil Courts",
    "read_time": "24 min read",
    "jurisdiction": "Civil Courts of India",
    "pdf_url": "/legal-docs/Code_of_Civil_Procedure_1908.pdf",
    "file_name": "Code_of_Civil_Procedure_1908.pdf",
    "page_count": 347
  },
  {
    "id": 7,
    "title": "The Companies Act, 2013",
    "category": "Corporate Law",
    "summary": "The comprehensive legislation regulating corporate incorporation, directors' fiduciary liabilities, corporate governance, CSR, mergers, auditor duties, and NCLT dispute mechanisms.",
    "content": "The Companies Act, 2013 (Act No. 18 of 2013) governs all private, public, producer, and one-person corporations in India.\n\n### 1. Corporate Governance & Board Accountability\n\u2022 Section 166 codifies directors' duties: duty to act in good faith, promote company objectives, exercise independent judgment, and avoid conflict of interest.\n\u2022 Independent Directors and mandatory committees: Audit Committee, Nomination & Remuneration Committee, and Corporate Social Responsibility (CSR) under Section 135.\n\n### 2. Shareholder Protection & Oppression Remedies\n\u2022 Sections 241\u2013244 empower minority shareholders to petition the National Company Law Tribunal (NCLT) against oppression, mismanagement, or conduct prejudicial to public interest.\n\u2022 Class Action Suits under Section 245 allow investors to seek damages against fraudulent directors and statutory auditors.\n\n### 3. Financial Statements, Mergers & Compliance\nStandardized international accounting norms, fast-track small company mergers (Section 233), and strict oversight by the Serious Fraud Investigation Office (SFIO).",
    "author": "Ministry of Corporate Affairs (MCA)",
    "read_time": "20 min read",
    "jurisdiction": "MCA / NCLT / Corporate Courts",
    "pdf_url": "/legal-docs/Companies_Act_2013.pdf",
    "file_name": "Companies_Act_2013.pdf",
    "page_count": 288
  },
  {
    "id": 8,
    "title": "Bare Law on GST Acts and Rules (CGST, IGST, UTGST)",
    "category": "Taxation",
    "summary": "Complete statutory bare act compilation of Central and Integrated Goods and Services Tax, input tax credits, inverse duty structures, e-way bill compliances, and tribunal appeals.",
    "content": "Published by the Institute of Chartered Accountants of India (ICAI), this comprehensive statutory repository compiles the CGST, IGST, and UTGST Acts along with the detailed procedural rules.\n\n### 1. Fundamental Architecture of Indirect Tax\n\u2022 Section 9: Levy and collection on supply of goods and services.\n\u2022 Concept of Supply (Section 7): Encompassing sale, transfer, barter, exchange, license, rental, lease, or disposal for consideration in the course of business.\n\n### 2. Input Tax Credit (ITC) Mechanisms\n\u2022 Section 16 & 17: Strict statutory conditions for claiming Input Tax Credit, matching invoices on the GST Portal, and blocked credits.\n\u2022 Reverse Charge Mechanism (RCM): Liability shifted to recipient entities under designated goods and service categories.\n\n### 3. Enforcement, E-Way Bills & Appellate Process\n\u2022 Search, seizure, and summons powers under Section 67\u201370.\n\u2022 Appellate hierarchy: Adjudicating Authority to Appellate Authority, Goods & Services Tax Appellate Tribunal (GSTAT), and High Court writ remedies.",
    "author": "Institute of Chartered Accountants of India (ICAI) / CBIC",
    "read_time": "30 min reference",
    "jurisdiction": "GST Council & Appellate Tribunals",
    "pdf_url": "/legal-docs/Bare_Law_on_GST_Act_and_Rules.pdf",
    "file_name": "Bare_Law_on_GST_Act_and_Rules.pdf",
    "page_count": 647
  },
  {
    "id": 9,
    "title": "The Banking Regulation Act, 1949",
    "category": "Banking & Finance",
    "summary": "Statutory framework governing commercial and cooperative banking operations, licensing, liquidity, management oversight, and Reserve Bank of India (RBI) regulatory control.",
    "content": "The Banking Regulation Act, 1949 (Act No. 10 of 1949) empowers the Reserve Bank of India (RBI) to supervise and regulate banking operations across India to safeguard depositor interests and macroeconomic stability.\n\n### 1. Regulatory Scope & Licensing\n\u2022 Section 6 defines the legitimate forms of business in which banking companies may engage.\n\u2022 Section 22 mandates RBI licenses prior to commencing banking activities in India.\n\n### 2. Supervisory Directives (Section 35A)\nEmpowers the Reserve Bank of India to issue binding directions to banking institutions in public interest, to prevent affairs from being conducted detrimentally to depositors, or to secure proper banking management.\n\n### 3. Capital Adequacy & Asset Quality\nStatutory Liquidity Ratio (SLR), Cash Reserve Ratio (CRR), moratorium mechanisms, asset reconstruction, and compulsory amalgamation in insolvency scenarios.",
    "author": "Reserve Bank of India / Ministry of Finance",
    "read_time": "16 min read",
    "jurisdiction": "Reserve Bank of India & Debt Recovery Tribunals",
    "pdf_url": "/legal-docs/Banking_Regulation_Act_1949.pdf",
    "file_name": "Banking_Regulation_Act_1949.pdf",
    "page_count": 108
  },
  {
    "id": 10,
    "title": "The Hindu Marriage Act, 1955",
    "category": "Family Law",
    "summary": "Codified personal law governing the solemnization of Hindu marriages, conditions for validity, restitution of conjugal rights, judicial separation, and grounds for contested and mutual divorce.",
    "content": "The Hindu Marriage Act, 1955 (Act No. 25 of 1955) codifies marriage and matrimonial relief among Hindus, Buddhists, Jains, and Sikhs in India.\n\n### 1. Conditions for a Valid Marriage (Section 5)\n\u2022 Monogamy: Neither party has a spouse living at the time of marriage.\n\u2022 Mental Capacity: Capable of giving valid consent; free from unsoundness of mind.\n\u2022 Age Requirements: Bridegroom 21 years of age, bride 18 years of age.\n\u2022 Prohibited Relationships & Sapinda: Parties not within degrees of prohibited relationship unless custom permits.\n\n### 2. Matrimonial Remedies\n\u2022 Restitution of Conjugal Rights (Section 9): Remedy when either spouse has withdrawn from the society of the other without reasonable excuse.\n\u2022 Judicial Separation (Section 10): Relief from matrimonial cohabitation obligations without dissolving marriage.\n\u2022 Divorce Grounds (Section 13): Adultery, cruelty, desertion for 2+ years, conversion, mental illness, incurable disease.\n\u2022 Mutual Consent Divorce (Section 13B): Joint petition with 6-month statutory reflection period (waivable under judicial discretion).\n\n### 3. Ancillary Protections\nPermanent Alimony & Maintenance under Section 25, maintenance pendente lite under Section 24, and custody of minor children under Section 26.",
    "author": "Ministry of Law & Justice / Family Courts",
    "read_time": "12 min read",
    "jurisdiction": "Family Courts of India",
    "pdf_url": "/legal-docs/The_Hindu_Marriage_Act_1955.pdf",
    "file_name": "The_Hindu_Marriage_Act_1955.pdf",
    "page_count": 13
  },
  {
    "id": 11,
    "title": "The Muslim Marriage Act & Personal Law Framework",
    "category": "Family Law",
    "summary": "Statutory and personal legal provisions governing Muslim marriage contracts, marriage officers, mahr obligations, and judicial dissolution of marriage under the Dissolution of Muslim Marriages Act.",
    "content": "This statute and personal law compendium details the contractual nature of Muslim marriage (Nikah), appointment of official marriage registrars, and statutory grounds for dissolution.\n\n### 1. Legal Nature of Muslim Marriage\n\u2022 In Islamic jurisprudence, marriage is a civil contract entered into with offer (Ijab), acceptance (Qabul), and valid consideration in the form of dower (Mahr).\n\u2022 The appointment and jurisdiction of authorized Muslim Marriage Officers to record and authenticate matrimonial contracts.\n\n### 2. The Dissolution of Muslim Marriages Act\nStatutory rights granted to Muslim women to obtain a decree for the dissolution of marriage on specified grounds:\n\u2022 Whereabouts of husband unknown for a period of 4 years.\n\u2022 Failure to provide maintenance for a period of 2 years.\n\u2022 Imprisonment of husband for 7 years or more.\n\u2022 Failure to perform marital obligations for 3 years without reasonable cause.\n\u2022 Impotency, mental illness, cruelty, or repudiation of marriage (Option of Puberty).\n\n### 3. Mahr & Post-Divorce Entitlements\nEnforceability of prompt and deferred mahr debts, return of gifts, and maintenance during iddat and beyond as governed by landmark Supreme Court judgments.",
    "author": "Ministry of Law & Justice / Family Courts",
    "read_time": "10 min read",
    "jurisdiction": "Family Courts & Personal Law",
    "pdf_url": "/legal-docs/Muslim_Marriage_Act.pdf",
    "file_name": "Muslim_Marriage_Act.pdf",
    "page_count": 15
  },
  {
    "id": 12,
    "title": "The Registration Act, 1908 (With State Notifications)",
    "category": "Property Law",
    "summary": "The definitive statute governing compulsory and optional registration of real estate instruments, sale deeds, leases, wills, power of attorneys, and the legal consequences of non-registration.",
    "content": "The Registration Act, 1908 (Act No. 16 of 1908) consolidates the enactments relating to the registration of documents, establishing public notice and indisputable title evidence.\n\n### 1. Documents Compulsorily Registrable (Section 17)\nInstruments that mandate registration to confer legal effect:\n\u2022 Gifts of immovable property.\n\u2022 Non-testamentary instruments creating, declaring, assigning, or limiting rights in immovable property valued at \u20b9100 or upward (sale deeds, mortgages, release deeds).\n\u2022 Leases of immovable property from year to year or exceeding one year.\n\u2022 Contracts for transfer of immovable property for consideration under Section 53A of Transfer of Property Act.\n\n### 2. Documents Optionally Registrable (Section 18)\nWills, leases not exceeding one year, partition agreements, and movable property obligations.\n\n### 3. Legal Consequences of Non-Registration (Section 49)\nAn unregistered document requiring compulsory registration shall not affect any immovable property comprised therein, nor confer any power to adopt, nor be received as evidence of any transaction affecting such property.",
    "author": "Department of Registration & Stamps",
    "read_time": "14 min read",
    "jurisdiction": "Sub-Registrar Offices / Property Courts",
    "pdf_url": "/legal-docs/The_Registration_Act_1908.pdf",
    "file_name": "The_Registration_Act_1908.pdf",
    "page_count": 65
  },
  {
    "id": 13,
    "title": "Handbook of Road Safety & Legal Regulations",
    "category": "Citizen Rights",
    "summary": "Comprehensive official handbook by the Legal Services Authority detailing road safety statutory provisions, Good Samaritan legal protections, accident claim liabilities, and MACT compensation procedures.",
    "content": "Published by the State Legal Services Authority under the aegis of the National Legal Services Authority (NALSA), this handbook educates citizens and practitioners on road safety rights.\n\n### 1. Good Samaritan Legal Protections\n\u2022 Under Supreme Court guidelines and Motor Vehicles Act Section 134A, any bystander who assists a road accident victim is protected from civil and criminal liability.\n\u2022 Good Samaritans are not forced to disclose identity, pay hospital admission fees, or endure police station interrogations.\n\n### 2. Motor Accident Claims Tribunal (MACT)\n\u2022 Statutory framework under Chapter XII of Motor Vehicles Act for awarding just compensation to victims and surviving dependents.\n\u2022 Strict liability and no-fault compensation provisions for hit-and-run accidents.\n\u2022 Third-party mandatory motor insurance claims process and calculation of loss of dependency.\n\n### 3. Preventative Road Standards & Traffic Law\nSpeed regulations, seatbelt/helmet enforcement, prohibition of mobile device usage while operating a vehicle, and driver duties in emergency situations.",
    "author": "State Legal Services Authority / MoRTH",
    "read_time": "15 min read",
    "jurisdiction": "Legal Services Authority & MACT Tribunals",
    "pdf_url": "/legal-docs/Handbook_of_Road_Safety.pdf",
    "file_name": "Handbook_of_Road_Safety.pdf",
    "page_count": 44
  },
  {
    "id": 14,
    "title": "Traffic Rules in India: Citizen Guide & Motor Vehicles Law",
    "category": "Citizen Rights",
    "summary": "Practical legal guide on motorist rights during police stops, challan verification procedures, DigiLocker digital documents validity, drunken driving legal thresholds, and penalties under the MV Act.",
    "content": "An essential legal handbook demystifying the Motor Vehicles (Amendment) Act and motorist constitutional safeguards during police encounters across Indian roads.\n\n### 1. Rights When Stopped by Traffic Police\n\u2022 Uniform & Identification: Traffic officers must wear official uniform with name tag and service number visible. Sub-inspectors and above rank can issue summary challans.\n\u2022 Confiscation of Driving License: Can only occur under specific statutory violations (drunken driving, red-light jumping, fatal accidents) against a proper physical or digital receipt.\n\u2022 Keys & Vehicle Towing: Police officers cannot arbitrarily remove vehicle keys from ignition while vehicle is occupied.\n\n### 2. DigiLocker & mParivahan Legal Validity\nAs per Ministry of Road Transport & Highways (MoRTH) official notifications, digital copies of Driving License, RC, Insurance, and PUC stored in DigiLocker or mParivahan are legally equivalent to physical originals under the Information Technology Act.\n\n### 3. Drunken Driving Legal Thresholds (Section 185)\nBlood Alcohol Concentration (BAC) exceeding 30 mg per 100 ml of blood detected by breath analyzer constitutes an offense requiring judicial summons, not spot fine settlement.",
    "author": "Citizen Legal Empowerment Desk",
    "read_time": "10 min read",
    "jurisdiction": "Motor Vehicles Act / Traffic Police",
    "pdf_url": "/legal-docs/Traffic_Rules_in_India_Guide.pdf",
    "file_name": "Traffic_Rules_in_India_Guide.pdf",
    "page_count": 23
  }
];

const initialHeroSlides: HeroSlide[] = [
  {
    id: 1,
    title: "Expert Legal Guidance at Your Fingertips",
    subtitle: "Connect with verified attorneys, book secure consultations, and get AI-assisted statutory research.",
    image_url: "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?q=80&w=1200&auto=format&fit=crop",
    button_text: "Find a Lawyer",
    button_url: "/lawyers",
    sort_order: 1,
    is_active: true,
  },
  {
    id: 2,
    title: "Constitutional Law & Citizens' Rights",
    subtitle: "Explore in-depth educational resources on civil liberties, constitutional remedies, and corporate compliances.",
    image_url: "https://images.unsplash.com/photo-1453728013993-6d66e9c9123a?q=80&w=1200&auto=format&fit=crop",
    button_text: "Read Resources",
    button_url: "/resources",
    sort_order: 2,
    is_active: true,
  },
  {
    id: 3,
    title: "Instant AI Preliminary Legal Insights",
    subtitle: "Describe your situation in plain English and receive instant guidance on applicable laws and recommended steps.",
    image_url: "https://images.unsplash.com/photo-1505664194779-8beaceb93744?q=80&w=1200&auto=format&fit=crop",
    button_text: "Try AI Assistant",
    button_url: "/ai",
    sort_order: 3,
    is_active: true,
  },
];

const initialAppointments: Appointment[] = [];

const initialMessages: ChatMessage[] = [];

const initialSiteSettings: SiteSettings = {
  support_email: "support@thelawgo.com",
  contact_email: "contact@thelawgo.com",
  phone: "+91 9905953663",
  emergency_hotline: "+1 800-555-0199",
  linkedin_url: "https://www.linkedin.com/company/the-law-go",
  office_address: "NRI Rd, V I T Campus, Sector-36, Karolan Ka Barh, Seesyawas, Jaipur, Rajasthan 302017",
};

// Attach to globalThis to retain in-memory state across Next.js API requests
const g = globalThis as unknown as {
  __thelawgo_users?: User[];
  __thelawgo_lawyers?: Lawyer[];
  __thelawgo_resources?: LegalResource[];
  __thelawgo_slides?: HeroSlide[];
  __thelawgo_appointments?: Appointment[];
  __thelawgo_settings?: SiteSettings;
  __thelawgo_messages?: ChatMessage[];
  __thelawgo_notifications?: NotificationRecord[];
  __thelawgo_calls?: CallSignalSession[];
  __thelawgo_recordings?: CallRecording[];
  __thelawgo_synced?: boolean;
  __thelawgo_lastSyncAt?: number;
  __thelawgo_syncPromise?: Promise<void> | null;
};

if (!g.__thelawgo_users) g.__thelawgo_users = [...initialUsers];
if (!g.__thelawgo_lawyers) g.__thelawgo_lawyers = [];
if (!g.__thelawgo_resources) g.__thelawgo_resources = [...initialResources];
if (!g.__thelawgo_slides) g.__thelawgo_slides = [...initialHeroSlides];
if (!g.__thelawgo_appointments) g.__thelawgo_appointments = [];
if (!g.__thelawgo_settings) g.__thelawgo_settings = { ...initialSiteSettings };
if (!g.__thelawgo_messages) g.__thelawgo_messages = [];
if (!g.__thelawgo_notifications) g.__thelawgo_notifications = [];
if (!g.__thelawgo_calls) g.__thelawgo_calls = [];
if (!g.__thelawgo_recordings) g.__thelawgo_recordings = [];

export const db = {
  users: g.__thelawgo_users,
  lawyers: g.__thelawgo_lawyers,
  resources: g.__thelawgo_resources,
  slides: g.__thelawgo_slides,
  appointments: g.__thelawgo_appointments,
  siteSettings: g.__thelawgo_settings,
  messages: g.__thelawgo_messages,
  notifications: g.__thelawgo_notifications,
  calls: g.__thelawgo_calls,
  recordings: g.__thelawgo_recordings,
};

function mergeArrayInPlace<T>(target: T[], items: T[]) {
  target.splice(0, target.length, ...items);
}

// ── Supabase Background Sync Layer ───────────────────────────────────────────
const SYNC_TTL_MS = 15_000; // 15s cache per warm container to stay fast & fresh across serverless instances

export async function syncFromSupabase(force = false): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;

  if (g.__thelawgo_syncPromise) {
    await g.__thelawgo_syncPromise;
    return;
  }

  const isFresh =
    g.__thelawgo_synced &&
    g.__thelawgo_lastSyncAt &&
    Date.now() - g.__thelawgo_lastSyncAt < SYNC_TTL_MS;

  if (isFresh && !force) return;

  g.__thelawgo_syncPromise = (async () => {
    try {
      const [uRes, lRes, aRes, mRes, rRes, sRes, setRes] = await Promise.all([
        supabase.from("users").select("*"),
        supabase.from("lawyers").select("*"),
        supabase.from("appointments").select("*"),
        supabase
          .from("messages")
          .select("*")
          .not("conversation_key", "in", "(__call_signal__,__call_ice__,__call_recording__)"),
        supabase.from("resources").select("*"),
        supabase.from("hero_slides").select("*"),
        supabase.from("site_settings").select("*").single(),
      ]);

      if (uRes.data && uRes.data.length > 0) mergeArrayInPlace(db.users, uRes.data);
      if (lRes.data && lRes.data.length > 0) mergeArrayInPlace(db.lawyers, lRes.data);
      if (aRes.data && aRes.data.length > 0) {
        const existingById = new Map(db.appointments.map((a) => [a.id, a]));
        const hydrated = aRes.data.map((a: any) => {
          const prev = existingById.get(a.id);
          return {
            ...prev,
            ...a,
            payment_status: a.payment_status || prev?.payment_status || "paid",
            duration_minutes: a.duration_minutes || prev?.duration_minutes || 60,
          };
        });
        mergeArrayInPlace(db.appointments, hydrated);
      }
      if (mRes.data && mRes.data.length > 0) {
        const chatMsgs = mRes.data.filter(
          (m: any) =>
            m.conversation_key !== "__call_signal__" &&
            m.conversation_key !== "__call_ice__" &&
            m.conversation_key !== "__call_recording__"
        );
        const callSignals = mRes.data
          .filter(
            (m: any) =>
              m.conversation_key === "__call_signal__" &&
              m.attachment &&
              typeof m.attachment === "object"
          )
          .map((m: any) => m.attachment as CallSignalSession);
        const callRecordings = mRes.data
          .filter(
            (m: any) =>
              m.conversation_key === "__call_recording__" &&
              m.attachment &&
              typeof m.attachment === "object"
          )
          .map((m: any) => m.attachment as CallRecording);
        mergeArrayInPlace(db.messages, chatMsgs);
        if (callSignals.length > 0) {
          mergeArrayInPlace(db.calls, callSignals);
        }
        if (callRecordings.length > 0) {
          mergeArrayInPlace(db.recordings, callRecordings);
        }
      }
      if (rRes.data && rRes.data.length > 0) mergeArrayInPlace(db.resources, rRes.data);
      if (sRes.data && sRes.data.length > 0) mergeArrayInPlace(db.slides, sRes.data);
      if (setRes.data) Object.assign(db.siteSettings, setRes.data);

      g.__thelawgo_synced = true;
      g.__thelawgo_lastSyncAt = Date.now();
    } catch (err) {
      console.error("Supabase sync error (falling back to memory):", err);
    } finally {
      g.__thelawgo_syncPromise = null;
    }
  })();

  await g.__thelawgo_syncPromise;
}

export async function syncAppointmentsFromSupabase(): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;

  // On cold container, ensure users & lawyers are loaded once
  if (!g.__thelawgo_synced || db.lawyers.length === 0) {
    await syncFromSupabase();
    return;
  }

  try {
    const { data } = await supabase.from("appointments").select("*");
    if (data) {
      const existingById = new Map(db.appointments.map((a) => [Number(a.id), a]));
      const hydrated = data.map((a: any) => {
        const prev = existingById.get(Number(a.id));
        return {
          ...prev,
          ...a,
          payment_status: a.payment_status || prev?.payment_status || "paid",
          duration_minutes: a.duration_minutes || prev?.duration_minutes || 60,
        };
      });
      mergeArrayInPlace(db.appointments, hydrated);
    }
  } catch (err) {
    console.error("Fast appointment sync warning:", err);
  }
}

export async function syncCallsFromSupabase(): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  try {
    const { data, error } = await supabase
      .from("messages")
      .select("id, conversation_key, text, attachment")
      .in("conversation_key", ["__call_signal__", "__call_ice__"]);
    if (error || !data) return;

    const remoteCalls = data
      .filter((row: any) => row.conversation_key === "__call_signal__")
      .map((row: any) => {
        const c = row.attachment as CallSignalSession | null;
        if (!c || !c.id) return null;
        return {
          ...c,
          caller_candidates: Array.isArray(c.caller_candidates) ? [...c.caller_candidates] : [],
          callee_candidates: Array.isArray(c.callee_candidates) ? [...c.callee_candidates] : [],
        };
      })
      .filter((c): c is CallSignalSession => Boolean(c));

    const byId = new Map(remoteCalls.map((c) => [c.id, c]));
    for (const row of data) {
      if (row.conversation_key !== "__call_ice__") continue;
      const call = byId.get(row.text);
      const payload = row.attachment as { side?: "caller" | "callee"; candidates?: CallIceCandidatePayload[] } | null;
      if (!call || !payload || !Array.isArray(payload.candidates)) continue;
      const target = payload.side === "caller" ? call.caller_candidates : call.callee_candidates;
      const seen = new Set(target.map((x) => `${x.candidate}|${x.sdpMid ?? ""}|${x.sdpMLineIndex ?? ""}`));
      for (const cand of payload.candidates) {
        if (!cand?.candidate) continue;
        const k = `${cand.candidate}|${cand.sdpMid ?? ""}|${cand.sdpMLineIndex ?? ""}`;
        if (!seen.has(k)) {
          seen.add(k);
          target.push(cand);
        }
      }
    }

    mergeArrayInPlace(db.calls, remoteCalls);
  } catch (err) {
    console.error("Call sync warning:", err);
  }
}

export async function persistIceBatchToSupabase(
  call: CallSignalSession,
  side: "caller" | "callee",
  candidates: CallIceCandidatePayload[]
): Promise<void> {
  if (!isSupabaseConfigured || !supabase || !call?.id || candidates.length === 0) return;
  try {
    const nowIso = new Date().toISOString();
    const { error } = await supabase.from("messages").insert({
      id: `ice-${call.id}-${side}-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      conversation_key: "__call_ice__",
      appointment_id: null,
      sender_role: side === "caller" ? (call.caller_role === "lawyer" ? "lawyer" : "client") : (call.caller_role === "lawyer" ? "client" : "lawyer"),
      sender_name: side === "caller" ? call.caller_name : call.callee_name,
      text: call.id,
      time: nowIso,
      status: "sent",
      attachment: { side, candidates },
      created_at: nowIso,
    });
    if (error) {
      console.error("Supabase ICE insert warning:", error.message);
    }
  } catch (err) {
    console.error("Failed to persist ICE batch:", err);
  }
}

export async function persistCallToSupabase(call: CallSignalSession): Promise<void> {
  if (!isSupabaseConfigured || !supabase || !call?.id) return;
  try {
    const { error } = await supabase.from("messages").upsert({
      id: call.id,
      conversation_key: "__call_signal__",
      appointment_id: null,
      sender_role: call.caller_role === "lawyer" ? "lawyer" : "client",
      sender_name: call.caller_name,
      text: call.conversation_key,
      time: call.updated_at,
      status: "sent",
      attachment: call,
      created_at: call.created_at,
    });
    if (error) {
      console.error("Supabase call upsert warning:", error.message);
    }
  } catch (err) {
    console.error("Failed to persist call to Supabase:", err);
  }
}

export async function deleteCallFromSupabase(callId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase || !callId) return;
  try {
    await supabase.from("messages").delete().eq("id", callId);
    await supabase.from("messages").delete().eq("conversation_key", "__call_ice__").eq("text", callId);
  } catch {
    // ignore cleanup errors
  }
}

export async function syncRecordingsFromSupabase(): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  try {
    const { data, error } = await supabase
      .from("messages")
      .select("id, attachment")
      .eq("conversation_key", "__call_recording__");
    if (error || !data) return;

    const remoteRecs = data
      .map((row: any) => row.attachment as CallRecording | null)
      .filter((r): r is CallRecording => Boolean(r && r.id));

    mergeArrayInPlace(db.recordings, remoteRecs);
  } catch (err) {
    console.error("Recordings sync warning:", err);
  }
}

export async function persistRecordingToSupabase(rec: CallRecording): Promise<void> {
  if (!isSupabaseConfigured || !supabase || !rec?.id) return;
  try {
    const { error } = await supabase.from("messages").upsert({
      id: rec.id,
      conversation_key: "__call_recording__",
      appointment_id: null,
      sender_role: rec.recorded_by_role === "lawyer" ? "lawyer" : "client",
      sender_name: rec.recorded_by_role === "lawyer" ? rec.lawyer_name : rec.client_name,
      text: rec.conversation_key,
      time: rec.created_at,
      status: "sent",
      attachment: rec,
      created_at: rec.created_at,
    });
    if (error) {
      console.error("Supabase recording upsert warning:", error.message);
    }
  } catch (err) {
    console.error("Failed to persist recording to Supabase:", err);
  }
}

export async function deleteRecordingFromSupabase(recId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase || !recId) return;
  try {
    await supabase.from("messages").delete().eq("id", recId);
  } catch {
    // ignore cleanup errors
  }
}

// Initial sync on startup
syncFromSupabase();

export async function persistToSupabase(table: string, payload: any) {
  if (!isSupabaseConfigured || !supabase || !payload) return;
  try {
    const cleanPayload: Record<string, any> = { ...payload };
    if (table === "lawyers") {
      delete cleanPayload.user;
    }
    if (table === "appointments") {
      delete cleanPayload.payment_status;
      delete cleanPayload.paid_amount;
      delete cleanPayload.payment_method;
      delete cleanPayload.payment_reference;
      delete cleanPayload.paid_at;
      delete cleanPayload.duration_minutes;
      delete cleanPayload.session_started_at;
      delete cleanPayload.session_expires_at;
    }

    for (let attempt = 0; attempt < 15; attempt++) {
      const { error } = await supabase.from(table).upsert(cleanPayload);
      if (!error) return;

      const missingColMatch = error.message?.match(/Could not find the '([^']+)' column/);
      if (error.code === "PGRST204" && missingColMatch && missingColMatch[1] in cleanPayload) {
        delete cleanPayload[missingColMatch[1]];
        continue;
      }

      console.error(`Supabase upsert warning (${table}):`, error.message);
      return;
    }
  } catch (err) {
    console.error(`Failed to persist to Supabase ${table}:`, err);
  }
}

// ── Auth Token Helpers ────────────────────────────────────────────────────────
const SECRET = "thelawgo_jwt_secret_key_2026";

export function createToken(payload: { id: number; email: string; role: Role }) {
  const data = JSON.stringify({ ...payload, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 });
  const b64 = Buffer.from(data).toString("base64url");
  const signature = crypto.createHmac("sha256", SECRET).update(b64).digest("base64url");
  return `${b64}.${signature}`;
}

export function verifyToken(token: string): { id: number; email: string; role: Role } | null {
  try {
    const [b64, signature] = token.split(".");
    if (!b64 || !signature) return null;
    const expectedSig = crypto.createHmac("sha256", SECRET).update(b64).digest("base64url");
    if (signature !== expectedSig) return null;
    const decoded = JSON.parse(Buffer.from(b64, "base64url").toString());
    if (decoded.exp && Date.now() > decoded.exp) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function getUserFromRequest(authHeader?: string | null): User | null {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.replace("Bearer ", "").trim();
  const decoded = verifyToken(token);
  if (!decoded) return null;

  const existing = db.users.find(
    (u) =>
      Number(u.id) === Number(decoded.id) ||
      (u.email && decoded.email && u.email.toLowerCase() === decoded.email.toLowerCase())
  );
  if (existing) return existing;

  // Fallback to verified HMAC token payload so cold serverless instances never 401 a valid user
  return {
    id: decoded.id,
    email: decoded.email,
    role: decoded.role,
    full_name: decoded.email?.split("@")[0] || "Member",
    phone: "",
    password_hash: "",
    is_active: true,
  };
}

const DEFAULT_TZ_OFFSET_MINUTES = 330; // IST (+05:30)

export function getTodayLocalDateStr(
  now = new Date(),
  tzOffsetMinutes = DEFAULT_TZ_OFFSET_MINUTES
): string {
  const shifted = new Date(now.getTime() + tzOffsetMinutes * 60_000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseTimeSlotToHoursMinutes(
  timeSlot?: string | null
): { hours: number; minutes: number } | null {
  if (!timeSlot || typeof timeSlot !== "string") return null;
  const cleaned = timeSlot.trim().replace(/\s+/g, " ");
  if (!cleaned) return null;

  // Match 12-hour e.g. "05:30 PM", "5:30pm", "6 PM"
  const m12 = cleaned.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/i);
  if (m12) {
    let hours = parseInt(m12[1], 10);
    const minutes = m12[2] ? parseInt(m12[2], 10) : 0;
    const period = m12[3].toUpperCase();
    if (hours < 1 || hours > 12 || minutes < 0 || minutes > 59) return null;
    if (period === "AM") {
      if (hours === 12) hours = 0;
    } else {
      if (hours !== 12) hours += 12;
    }
    return { hours, minutes };
  }

  // Match 24-hour e.g. "17:30", "09:05", "9:05"
  const m24 = cleaned.match(/^(\d{1,2}):(\d{2})$/);
  if (m24) {
    const hours = parseInt(m24[1], 10);
    const minutes = parseInt(m24[2], 10);
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
    return { hours, minutes };
  }

  return null;
}

export function formatTimeSlot12Hour(timeSlot?: string | null): string {
  const parsed = parseTimeSlotToHoursMinutes(timeSlot);
  if (!parsed) return (timeSlot || "").trim();
  const period = parsed.hours >= 12 ? "PM" : "AM";
  const h12 = parsed.hours % 12 === 0 ? 12 : parsed.hours % 12;
  return `${String(h12).padStart(2, "0")}:${String(parsed.minutes).padStart(2, "0")} ${period}`;
}

export function parseDateAndTimeToMs(
  dateStr?: string | null,
  timeSlot?: string | null,
  tzOffsetMinutes = DEFAULT_TZ_OFFSET_MINUTES
): number | null {
  if (!dateStr || typeof dateStr !== "string") return null;
  const dm = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!dm) return null;
  const parsedTime = parseTimeSlotToHoursMinutes(timeSlot);
  if (!parsedTime) return null;
  const year = parseInt(dm[1], 10);
  const month = parseInt(dm[2], 10);
  const day = parseInt(dm[3], 10);
  const utcMs = Date.UTC(year, month - 1, day, parsedTime.hours, parsedTime.minutes, 0, 0);
  if (Number.isNaN(utcMs)) return null;
  return utcMs - tzOffsetMinutes * 60_000;
}

export function getAppointmentSessionState(app: Appointment, nowMs = Date.now()) {
  const durationMinutes = Math.max(1, Number(app.duration_minutes) || 60);
  const scheduledStartMs = parseDateAndTimeToMs(app.date, app.time_slot);

  if (app.status === "completed") {
    return {
      duration_minutes: durationMinutes,
      has_started: true,
      is_before_start: false,
      is_time_over: true,
      is_open: false,
      remaining_seconds: 0,
      starts_in_seconds: 0,
      scheduled_start_at: scheduledStartMs ? new Date(scheduledStartMs).toISOString() : null,
      scheduled_end_at:
        app.session_expires_at ||
        (scheduledStartMs ? new Date(scheduledStartMs + durationMinutes * 60_000).toISOString() : null),
    };
  }

  if (scheduledStartMs !== null) {
    const scheduledEndMs = scheduledStartMs + durationMinutes * 60_000;
    const effectiveEndMs = app.session_expires_at
      ? Math.min(scheduledEndMs, new Date(app.session_expires_at).getTime())
      : scheduledEndMs;

    if (nowMs < scheduledStartMs) {
      return {
        duration_minutes: durationMinutes,
        has_started: false,
        is_before_start: true,
        is_time_over: false,
        is_open: false,
        remaining_seconds: durationMinutes * 60,
        starts_in_seconds: Math.max(1, Math.ceil((scheduledStartMs - nowMs) / 1000)),
        scheduled_start_at: new Date(scheduledStartMs).toISOString(),
        scheduled_end_at: new Date(effectiveEndMs).toISOString(),
      };
    }

    const remainingMs = Math.max(0, effectiveEndMs - nowMs);
    const isTimeOver = remainingMs <= 0;
    return {
      duration_minutes: durationMinutes,
      has_started: true,
      is_before_start: false,
      is_time_over: isTimeOver,
      is_open: !isTimeOver,
      remaining_seconds: isTimeOver ? 0 : Math.ceil(remainingMs / 1000),
      starts_in_seconds: 0,
      scheduled_start_at: new Date(scheduledStartMs).toISOString(),
      scheduled_end_at: new Date(effectiveEndMs).toISOString(),
    };
  }

  // Fallback for legacy records without parseable date/time
  const hasStarted = Boolean(app.session_started_at && app.session_expires_at);
  if (!hasStarted || !app.session_expires_at) {
    return {
      duration_minutes: durationMinutes,
      has_started: false,
      is_before_start: false,
      is_time_over: false,
      is_open: true,
      remaining_seconds: durationMinutes * 60,
      starts_in_seconds: 0,
      scheduled_start_at: null,
      scheduled_end_at: null,
    };
  }

  const expiresMs = new Date(app.session_expires_at).getTime();
  const remainingMs = Math.max(0, expiresMs - nowMs);
  const isTimeOver = remainingMs <= 0;
  return {
    duration_minutes: durationMinutes,
    has_started: true,
    is_before_start: false,
    is_time_over: isTimeOver,
    is_open: !isTimeOver,
    remaining_seconds: isTimeOver ? 0 : Math.ceil(remainingMs / 1000),
    starts_in_seconds: 0,
    scheduled_start_at: app.session_started_at || null,
    scheduled_end_at: app.session_expires_at,
  };
}

export function findPaidAppointmentsForPair(lawyerIdOrUserId: number, clientId: number): Appointment[] {
  const matchingLawyerIds = new Set<number>([lawyerIdOrUserId]);
  const lawyerRecord = db.lawyers.find(
    (l) => l.id === lawyerIdOrUserId || l.user_id === lawyerIdOrUserId
  );
  if (lawyerRecord) {
    matchingLawyerIds.add(lawyerRecord.id);
    if (lawyerRecord.user_id) matchingLawyerIds.add(lawyerRecord.user_id);
  }

  return db.appointments.filter(
    (a) =>
      a.client_id === clientId &&
      matchingLawyerIds.has(a.lawyer_id) &&
      a.payment_status === "paid" &&
      a.status !== "cancelled"
  );
}

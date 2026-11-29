-- ═════════════════════════════════════════════════════════════════════════════
-- THE LAW GO - Complete Database Schema (Supabase / PostgreSQL)
-- Run this script in your Supabase SQL Editor to initialize all tables
-- ═════════════════════════════════════════════════════════════════════════════

-- 1. Users Table (Admin, Lawyers, Clients)
CREATE TABLE IF NOT EXISTS users (
    id BIGINT PRIMARY KEY,
    full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('admin', 'lawyer', 'client')),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Lawyers Table (Professional Details & Verification Status)
CREATE TABLE IF NOT EXISTS lawyers (
    id BIGINT PRIMARY KEY,
    user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    specialization TEXT NOT NULL,
    experience_years INTEGER NOT NULL DEFAULT 1,
    bar_number TEXT NOT NULL,
    qualifications TEXT NOT NULL,
    location TEXT NOT NULL DEFAULT 'Remote',
    fee_per_hour NUMERIC NOT NULL DEFAULT 150.0,
    about TEXT,
    avatar_url TEXT,
    rating NUMERIC DEFAULT 5.0,
    reviews_count INTEGER DEFAULT 0,
    languages TEXT DEFAULT 'English',
    is_verified BOOLEAN DEFAULT false,
    documents JSONB DEFAULT '[]'::jsonb,
    linkedin_url TEXT,
    support_email TEXT,
    contact_email TEXT,
    is_publicly_visible BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Appointments Table (Consultation Bookings)
CREATE TABLE IF NOT EXISTS appointments (
    id BIGINT PRIMARY KEY,
    client_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
    lawyer_id BIGINT REFERENCES lawyers(id) ON DELETE CASCADE,
    specialization TEXT NOT NULL,
    consultation_type TEXT NOT NULL DEFAULT 'Video Call',
    date TEXT NOT NULL,
    time_slot TEXT NOT NULL,
    brief_subject TEXT NOT NULL,
    detailed_description TEXT,
    status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'completed', 'cancelled')),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Messages Table (WhatsApp-Style Lawyer <-> Client Two-Way Chat)
CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    conversation_key TEXT NOT NULL,
    appointment_id BIGINT REFERENCES appointments(id) ON DELETE CASCADE,
    sender_role TEXT NOT NULL CHECK (sender_role IN ('lawyer', 'client', 'system')),
    sender_name TEXT NOT NULL,
    text TEXT NOT NULL,
    time TEXT,
    status TEXT DEFAULT 'sent',
    attachment JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Legal Resources Table (Articles, Documents, Guides)
CREATE TABLE IF NOT EXISTS resources (
    id BIGINT PRIMARY KEY,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    read_time TEXT,
    jurisdiction TEXT,
    summary TEXT NOT NULL,
    content TEXT NOT NULL,
    author TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Hero Slides Table (Homepage Banners managed by Admin)
CREATE TABLE IF NOT EXISTS hero_slides (
    id BIGINT PRIMARY KEY,
    title TEXT NOT NULL,
    subtitle TEXT,
    image_url TEXT NOT NULL,
    button_text TEXT DEFAULT 'Find a Lawyer',
    button_url TEXT DEFAULT '/lawyers',
    sort_order INTEGER DEFAULT 1,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Site Settings Table (Global Configuration & Socials)
CREATE TABLE IF NOT EXISTS site_settings (
    id INTEGER PRIMARY KEY DEFAULT 1,
    support_email TEXT DEFAULT 'support@thelawgo.com',
    contact_email TEXT DEFAULT 'contact@thelawgo.com',
    phone TEXT DEFAULT '+1 (234) 567-890',
    emergency_hotline TEXT DEFAULT '+1 800-555-0199',
    linkedin_url TEXT DEFAULT 'https://www.linkedin.com/company/the-law-go',
    office_address TEXT DEFAULT 'Empire State Building, Suite 4800, New York, NY 10118',
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert default site settings record if empty
INSERT INTO site_settings (id, support_email, contact_email, phone, emergency_hotline, linkedin_url, office_address)
VALUES (1, 'support@thelawgo.com', 'contact@thelawgo.com', '+1 (234) 567-890', '+1 800-555-0199', 'https://www.linkedin.com/company/the-law-go', 'Empire State Building, Suite 4800, New York, NY 10118')
ON CONFLICT (id) DO NOTHING;

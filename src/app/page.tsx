"use client";

import Link from "next/link";
import { useState, useEffect, useCallback } from "react";
import API_BASE from "@/lib/api";
import {
  CalendarCheck, LockKeyhole, BookOpen,
  ArrowRight, UserCheck, ChevronLeft, ChevronRight,
  Scale, ShieldCheck, Video, Sparkles
} from "lucide-react";

type HeroSlide = {
  id: number;
  title: string;
  subtitle?: string;
  image_url: string;
  button_text?: string;
  button_url?: string;
};

const DEFAULT_SLIDES: HeroSlide[] = [
  {
    id: 0,
    title: "Legal Guidance. Simplified for Everyone.",
    subtitle: "Connect with verified legal professionals, explore legal resources, and take the next step toward understanding your legal needs.",
    image_url: "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?q=80&w=1000&auto=format&fit=crop",
    button_text: "Find a Lawyer",
    button_url: "/lawyers",
  },
  {
    id: -1,
    title: "Your Rights, Clearly Explained.",
    subtitle: "Access our library of constitutional articles, legal guides, and AI-powered preliminary legal advice — all in one place.",
    image_url: "https://images.unsplash.com/photo-1505664194779-8beaceb93744?q=80&w=1000&auto=format&fit=crop",
    button_text: "Browse Resources",
    button_url: "/resources",
  },
  {
    id: -2,
    title: "Justice Is Just a Consultation Away.",
    subtitle: "Book a video, voice, or chat consultation with specialized attorneys. Transparent pricing, verified credentials.",
    image_url: "https://images.unsplash.com/photo-1521791136064-7986c2920216?q=80&w=1000&auto=format&fit=crop",
    button_text: "Book Appointment",
    button_url: "/book",
  },
];

export default function Home() {
  const [slides, setSlides] = useState<HeroSlide[]>(DEFAULT_SLIDES);
  const [current, setCurrent] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);

  // Fetch admin-managed slides from backend
  useEffect(() => {
    fetch(`${API_BASE}/api/hero-slides/`)
      .then((r) => r.json())
      .then((data: HeroSlide[]) => {
        if (data && data.length > 0) setSlides(data);
      })
      .catch(() => { /* fallback to defaults */ });
  }, []);

  const goTo = useCallback(
    (index: number) => {
      if (isAnimating) return;
      setIsAnimating(true);
      setCurrent((index + slides.length) % slides.length);
      setTimeout(() => setIsAnimating(false), 600);
    },
    [isAnimating, slides.length]
  );

  const next = useCallback(() => goTo(current + 1), [current, goTo]);
  const prev = useCallback(() => goTo(current - 1), [current, goTo]);

  // Auto-advance every 5 seconds
  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(next, 5000);
    return () => clearInterval(timer);
  }, [next, slides.length]);

  const slide = slides[current];

  return (
    <div className="flex flex-col min-h-screen">
      {/* ── Hero Section with Refined Editorial Showcase ── */}
      <section className="relative bg-gradient-to-br from-[#071126] via-[#0c1c3e] to-[#111827] text-white overflow-hidden">
        {/* Subtle Ambient Glows & Fine Grid */}
        <div
          className="absolute inset-0 z-0 opacity-20 pointer-events-none"
          style={{
            backgroundImage:
              "radial-gradient(circle at 18% 28%, rgba(197, 168, 128, 0.35), transparent 45%), radial-gradient(circle at 82% 72%, rgba(59, 130, 246, 0.25), transparent 45%)",
          }}
        />
        <div
          className="absolute inset-0 z-0 opacity-[0.06] pointer-events-none"
          style={{
            backgroundImage: "radial-gradient(#ffffff 1px, transparent 1px)",
            backgroundSize: "28px 28px",
          }}
        />

        {/* Content grid */}
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-16 lg:py-24 flex flex-col lg:flex-row items-center gap-12 lg:gap-16">
          {/* Left — Copy & CTAs */}
          <div
            key={`text-${slide.id}`}
            className="lg:w-1/2 space-y-6 text-center lg:text-left"
            style={{ animation: "fadeSlideIn 0.6s ease forwards" }}
          >
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-gold/15 border border-gold/30 text-gold text-xs font-semibold tracking-wide">
              <Scale className="h-3.5 w-3.5" />
              <span>Bar-Verified Legal Counsel &amp; Statutory Library</span>
            </div>

            <h1 className="text-4xl md:text-5xl lg:text-[3.4rem] font-serif font-bold leading-[1.12] tracking-tight text-white">
              {slide.title.split(".")[0]}
              {slide.title.includes(".") && (
                <>
                  .<br />
                  <span className="text-gold">{slide.title.split(".").slice(1).join(".").trim()}</span>
                </>
              )}
            </h1>

            {slide.subtitle && (
              <p className="text-base md:text-lg text-slate-300 max-w-xl mx-auto lg:mx-0 leading-relaxed">
                {slide.subtitle}
              </p>
            )}

            <div className="flex flex-col sm:flex-row gap-3.5 justify-center lg:justify-start pt-1">
              <Link
                href={slide.button_url || "/lawyers"}
                className="bg-gold hover:bg-gold-light text-slate-950 font-bold px-6 py-3.5 rounded-xl transition-all shadow-lg hover:shadow-xl flex justify-center items-center gap-2 text-sm"
              >
                {slide.button_text || "Find a Lawyer"} <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/resources"
                className="bg-white/10 hover:bg-white text-white hover:text-slate-950 border border-white/35 px-6 py-3.5 rounded-xl font-semibold transition-all backdrop-blur-xs flex justify-center items-center gap-2 text-sm"
              >
                <BookOpen className="h-4 w-4" /> Explore Legal Resources
              </Link>
            </div>

            {/* Trust Micro-Badges */}
            <div className="pt-3 flex flex-wrap items-center justify-center lg:justify-start gap-x-6 gap-y-2 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-400" /> Verified Advocates
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Video className="h-4 w-4 text-gold" /> Encrypted Video &amp; Chat
              </span>
              <Link href="/ai" className="inline-flex items-center gap-1.5 text-gold hover:underline underline-offset-4 font-medium">
                <Sparkles className="h-4 w-4" /> Ask AI Assistant
              </Link>
            </div>
          </div>

          {/* Right — Framed Editorial Showcase */}
          <div className="lg:w-1/2 w-full max-w-md lg:max-w-lg mx-auto">
            <div className="relative">
              {/* Soft Ambient Ring */}
              <div className="absolute -inset-3 rounded-[2rem] bg-gradient-to-tr from-gold/25 via-blue-500/10 to-transparent blur-xl pointer-events-none" />

              <div
                key={`img-${slide.id}`}
                className="relative rounded-3xl shadow-[0_25px_70px_-15px_rgba(0,0,0,0.75)] overflow-hidden border border-gold/30 bg-slate-900 aspect-[4/3]"
                style={{ animation: "fadeSlideIn 0.6s ease forwards" }}
              >
                <img
                  src={slide.image_url}
                  alt={slide.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/15 to-transparent" />

                {/* Floating Caption Bar */}
                <div className="absolute bottom-4 left-4 right-4 bg-slate-950/75 backdrop-blur-md border border-white/15 rounded-2xl px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-widest text-gold font-bold">
                      THE LAW GO Platform
                    </p>
                    <p className="text-xs sm:text-sm font-semibold text-white truncate">
                      {slide.title}
                    </p>
                  </div>
                </div>
              </div>

              {/* Clean Slide Dots & Inline Prev/Next Below Frame */}
              {slides.length > 1 && (
                <div className="mt-5 flex items-center justify-center gap-3">
                  <button
                    onClick={prev}
                    className="w-8 h-8 bg-white/10 hover:bg-gold hover:text-slate-950 text-white rounded-full flex items-center justify-center border border-white/20 transition"
                    aria-label="Previous slide"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <div className="flex items-center gap-2">
                    {slides.map((_, i) => (
                      <button
                        key={i}
                        onClick={() => goTo(i)}
                        className={`rounded-full transition-all duration-300 ${
                          i === current
                            ? "bg-gold w-7 h-2"
                            : "bg-white/30 w-2 h-2 hover:bg-white/60"
                        }`}
                        aria-label={`Go to slide ${i + 1}`}
                      />
                    ))}
                  </div>
                  <button
                    onClick={next}
                    className="w-8 h-8 bg-white/10 hover:bg-gold hover:text-slate-950 text-white rounded-full flex items-center justify-center border border-white/20 transition"
                    aria-label="Next slide"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ── Keyframe CSS ── */}
      <style jsx global>{`
        @keyframes fadeSlideIn {
          from { opacity: 0.75; transform: translateY(6px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>

      {/* ── Trust / Features Section ── */}
      <section className="section-padding bg-ivory">
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-serif font-bold text-slate-900 mb-4">Why Choose THE LAW GO</h2>
          <p className="text-gray-600 max-w-2xl mx-auto">A premium legal-tech platform designed to provide secure, reliable, and accessible legal assistance.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {[
            { icon: <UserCheck className="h-8 w-8" />, title: "Verified Legal Professionals", desc: "Every lawyer on our platform goes through a strict verification process to ensure credibility." },
            { icon: <CalendarCheck className="h-8 w-8" />, title: "Easy Appointment Booking", desc: "Schedule video, voice, or chat consultations seamlessly matching your availability." },
            { icon: <LockKeyhole className="h-8 w-8" />, title: "Secure Communication", desc: "Your privacy is paramount. We provide secure channels for all attorney-client interactions." },
            { icon: <BookOpen className="h-8 w-8" />, title: "Legal Knowledge", desc: "Access a vast repository of legal resources, articles, and AI-powered preliminary guidance." },
          ].map((f) => (
            <div key={f.title} className="card p-8 text-center flex flex-col items-center">
              <div className="bg-blue-50 p-4 rounded-full text-primary mb-6">{f.icon}</div>
              <h3 className="text-xl font-bold mb-3 text-slate-800">{f.title}</h3>
              <p className="text-gray-600 text-sm">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── How It Works ── */}
      <section className="section-padding bg-white">
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-serif font-bold text-slate-900 mb-4">How THE LAW GO Works</h2>
          <p className="text-gray-600 max-w-2xl mx-auto">Get legal assistance in three simple steps.</p>
        </div>
        <div className="relative max-w-5xl mx-auto">
          <div className="hidden md:block absolute top-12 left-[18%] right-[18%] h-0.5 bg-gradient-to-r from-primary/20 via-gold/60 to-primary/20" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            {[
              { n: 1, title: "Describe Your Need", desc: "Use our AI assistant or browse categories to define your legal requirement clearly." },
              { n: 2, title: "Find the Right Professional", desc: "Search our directory and filter by specialization, experience, and consultation fee." },
              { n: 3, title: "Book a Consultation", desc: "Select a convenient time slot and connect securely via our integrated platform." },
            ].map((s) => (
              <div key={s.n} className="text-center relative">
                <div className="w-24 h-24 mx-auto bg-primary text-white rounded-full flex items-center justify-center text-2xl font-bold shadow-lg mb-6 border-4 border-white">
                  {s.n}
                </div>
                <h3 className="text-xl font-bold mb-3 text-slate-800">{s.title}</h3>
                <p className="text-gray-600">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="bg-primary-dark text-white py-20 px-4">
        <div className="max-w-4xl mx-auto text-center space-y-8">
          <h2 className="text-3xl md:text-4xl font-serif font-bold">Empowering Citizens with Legal Literacy</h2>
          <p className="text-lg text-gray-300">
            We believe that access to legal knowledge is a fundamental right. Explore our digital library to understand your rights, read simplified legal news, and make informed decisions.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center pt-6">
            <Link href="/auth/register" className="bg-gold hover:bg-gold-light text-slate-950 font-bold px-6 py-3 rounded-xl transition shadow-lg">
              Create an Account
            </Link>
            <Link href="/resources" className="bg-white/10 hover:bg-white text-white hover:text-primary-dark border border-white/35 px-6 py-3 rounded-xl font-semibold transition">
              Browse Library
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

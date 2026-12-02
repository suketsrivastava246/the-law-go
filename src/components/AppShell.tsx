"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Lock, LogIn, UserPlus, Scale } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import FloatingAI from "@/components/FloatingAI";
import { UILanguageProvider } from "@/lib/uiLanguage";

type AuthStatus = "checking" | "authenticated" | "unauthenticated";

function isPublicPath(pathname: string): boolean {
  return (
    pathname === "/" ||
    pathname.startsWith("/auth") ||
    pathname.startsWith("/lawyers") ||
    pathname.startsWith("/resources") ||
    pathname.startsWith("/news") ||
    pathname === "/ai"
  );
}

function AuthLockGate({ pathname }: { pathname: string }) {
  return (
    <div className="min-h-[75vh] flex items-center justify-center bg-ivory px-4 py-16">
      <div className="max-w-md w-full bg-white border border-slate-border rounded-2xl shadow-lg p-8 text-center">
        <div className="w-16 h-16 rounded-2xl bg-navy/10 text-navy flex items-center justify-center mx-auto mb-5">
          <Lock className="w-8 h-8" />
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gold/15 text-navy text-xs font-semibold uppercase tracking-wider mb-3">
          <Scale className="w-3.5 h-3.5 text-gold" />
          Members Only Access
        </div>
        <h1 className="font-serif text-2xl font-bold text-navy mb-2">
          Sign In Required
        </h1>
        <p className="text-slate-muted text-sm leading-relaxed mb-6">
          Please sign in to your TheLawGo account to access lawyers, legal
          resources, live legal news, consultations, and the AI legal assistant.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href={`/auth/login?redirect=${encodeURIComponent(pathname)}`}
            className="btn-primary inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold"
          >
            <LogIn className="w-4 h-4" />
            Sign In
          </Link>
          <Link
            href="/auth/register"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl border border-slate-border text-navy hover:bg-slate-50 transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            Create Account
          </Link>
        </div>
        <div className="mt-5 pt-4 border-t border-slate-100">
          <Link
            href="/"
            className="text-xs font-medium text-slate-muted hover:text-navy transition-colors"
          >
            ← Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const publicRoute = isPublicPath(pathname);
  const [authStatus, setAuthStatus] = useState<AuthStatus>("checking");

  useEffect(() => {
    let active = true;

    async function verifyAuth() {
      const token =
        typeof window !== "undefined" ? localStorage.getItem("token") : null;
      if (!token) {
        if (active) setAuthStatus("unauthenticated");
        return;
      }

      try {
        const res = await fetch("/api/auth/me", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!active) return;
        if (res.ok) {
          setAuthStatus("authenticated");
        } else {
          localStorage.removeItem("token");
          localStorage.removeItem("user");
          setAuthStatus("unauthenticated");
        }
      } catch {
        if (active) setAuthStatus("unauthenticated");
      }
    }

    verifyAuth();

    const onStorage = () => {
      verifyAuth();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      active = false;
      window.removeEventListener("storage", onStorage);
    };
  }, [pathname]);

  // Check if we are on a dedicated full-screen self-contained chat interface:
  // 1. WhatsApp Secure Chat (/dashboard/secure-chat)
  // 2. AI Legal Assistant (/ai)
  // 3. Chat redirect (/chat)
  const isFullScreenChat =
    pathname.startsWith("/dashboard/secure-chat") ||
    pathname === "/ai" ||
    pathname === "/chat";

  const gateBlocked = !publicRoute && authStatus !== "authenticated";

  if (isFullScreenChat) {
    if (gateBlocked) {
      return (
        <UILanguageProvider>
          <Navbar />
          <main className="flex-grow">
            {authStatus === "checking" ? (
              <div className="min-h-[75vh] flex items-center justify-center bg-ivory">
                <div className="w-8 h-8 border-4 border-navy/20 border-t-navy rounded-full animate-spin" />
              </div>
            ) : (
              <AuthLockGate pathname={pathname} />
            )}
          </main>
          <Footer />
        </UILanguageProvider>
      );
    }

    return (
      <UILanguageProvider>
        <div className="fixed inset-0 h-[100dvh] w-screen overflow-hidden flex flex-col bg-ivory select-none">
          {children}
        </div>
      </UILanguageProvider>
    );
  }

  return (
    <UILanguageProvider>
      <Navbar />
      <main className="flex-grow">
        {gateBlocked ? (
          authStatus === "checking" ? (
            <div className="min-h-[75vh] flex items-center justify-center bg-ivory">
              <div className="w-8 h-8 border-4 border-navy/20 border-t-navy rounded-full animate-spin" />
            </div>
          ) : (
            <AuthLockGate pathname={pathname} />
          )
        ) : (
          children
        )}
      </main>
      <Footer />
      <FloatingAI />
    </UILanguageProvider>
  );
}

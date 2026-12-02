/**
 * In-memory OTP storage for Email OTP verification.
 */

interface OTPEntry {
  code: string;
  expiresAt: number;
  verified: boolean;
}

// Global store across Next.js API route re-evaluations
const globalForOTP = globalThis as unknown as {
  otpStore?: Map<string, OTPEntry>;
};

export const otpStore = globalForOTP.otpStore || new Map<string, OTPEntry>();
if (process.env.NODE_ENV !== "production") {
  globalForOTP.otpStore = otpStore;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function clearOTP(email: string): void {
  const norm = normalizeEmail(email);
  otpStore.delete(norm);
}

export function generateOTP(email: string): { code: string; expiresAt: number } {
  const norm = normalizeEmail(email);
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = Date.now() + 5 * 60 * 1000; // 5 minutes expiry

  otpStore.set(norm, {
    code,
    expiresAt,
    verified: false,
  });

  return { code, expiresAt };
}

export function verifyOTP(email: string, code: string): boolean {
  const norm = normalizeEmail(email);
  const entry = otpStore.get(norm);

  if (!entry) return false;
  if (Date.now() > entry.expiresAt) {
    otpStore.delete(norm);
    return false;
  }

  if (entry.code === code.trim()) {
    entry.verified = true;
    return true;
  }

  return false;
}

export function isEmailVerified(email: string): boolean {
  const norm = normalizeEmail(email);
  const entry = otpStore.get(norm);
  return Boolean(entry?.verified);
}

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
  type WASocket,
} from "@whiskeysockets/baileys";
import QRCode from "qrcode";

export type WhatsAppConnectionStatus = "disconnected" | "connecting" | "qr" | "connected";
export type WhatsAppDeliveryMode = "paused" | "allowlist" | "live";

type WhatsAppGlobalState = {
  sock: WASocket | null;
  status: WhatsAppConnectionStatus;
  qrDataUrl: string | null;
  connectedNumber: string | null;
  connectedName: string | null;
  lastError: string | null;
  startingPromise: Promise<void> | null;
  deliveryMode: WhatsAppDeliveryMode;
  allowedNumbers: string[];
};

const g = globalThis as unknown as {
  __thelawgo_wa?: WhatsAppGlobalState;
};

if (!g.__thelawgo_wa) {
  g.__thelawgo_wa = {
    sock: null,
    status: "disconnected",
    qrDataUrl: null,
    connectedNumber: null,
    connectedName: null,
    lastError: null,
    startingPromise: null,
    deliveryMode: "paused",
    allowedNumbers: [],
  };
}

const waState = g.__thelawgo_wa;
const IS_SERVERLESS = Boolean(
  process.env.NETLIFY ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.VERCEL
);
const WRITABLE_BASE_DIR = IS_SERVERLESS ? os.tmpdir() : process.cwd();
const AUTH_DIR = path.join(WRITABLE_BASE_DIR, ".baileys_auth");
const POLICY_FILE = path.join(WRITABLE_BASE_DIR, ".baileys_policy.json");

function loadPersistedPolicy() {
  try {
    if (fs.existsSync(POLICY_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(POLICY_FILE, "utf8"));
      if (parsed.deliveryMode === "paused" || parsed.deliveryMode === "allowlist" || parsed.deliveryMode === "live") {
        waState.deliveryMode = parsed.deliveryMode;
      }
      if (Array.isArray(parsed.allowedNumbers)) {
        waState.allowedNumbers = parsed.allowedNumbers.map((n: unknown) => String(n).replace(/\D/g, "")).filter(Boolean);
      }
    }
  } catch {
    // ignore policy read error
  }
}

function savePersistedPolicy() {
  try {
    fs.writeFileSync(
      POLICY_FILE,
      JSON.stringify(
        {
          deliveryMode: waState.deliveryMode,
          allowedNumbers: waState.allowedNumbers,
        },
        null,
        2
      )
    );
  } catch {
    // ignore policy write error
  }
}

loadPersistedPolicy();

export function setWhatsAppDeliveryPolicy(
  mode: WhatsAppDeliveryMode,
  allowedNumbers?: string[]
) {
  waState.deliveryMode = mode;
  if (Array.isArray(allowedNumbers)) {
    waState.allowedNumbers = Array.from(
      new Set(allowedNumbers.map((n) => n.replace(/\D/g, "")).filter((n) => n.length >= 10))
    );
  }
  savePersistedPolicy();
}

const silentLogger: any = {
  level: "silent",
  child: () => silentLogger,
  trace: () => {},
  debug: () => {},
  info: () => {},
  warn: () => {},
  error: () => {},
};

export function hasSavedWhatsAppAuth(): boolean {
  return fs.existsSync(path.join(AUTH_DIR, "creds.json"));
}

export function getWhatsAppStatus() {
  const hasGreenApi = Boolean(
    process.env.GREEN_API_INSTANCE_ID?.trim() && process.env.GREEN_API_TOKEN?.trim()
  );
  return {
    status: hasGreenApi ? "connected" : waState.status,
    qrDataUrl: waState.qrDataUrl,
    connectedNumber: waState.connectedNumber,
    connectedName: hasGreenApi ? "Green-API WhatsApp" : waState.connectedName,
    lastError: waState.lastError,
    hasSavedSession: hasGreenApi || hasSavedWhatsAppAuth(),
    deliveryMode: hasGreenApi && waState.deliveryMode === "paused" ? "live" : waState.deliveryMode,
    allowedNumbers: waState.allowedNumbers,
    hasCloudApi: Boolean(
      hasGreenApi ||
        (process.env.WHATSAPP_ACCESS_TOKEN?.trim() && process.env.WHATSAPP_PHONE_NUMBER_ID?.trim())
    ),
  };
}

function extractPhoneFromJid(jid?: string | null): string | null {
  if (!jid) return null;
  const userPart = jid.split("@")[0]?.split(":")[0];
  return userPart ? `+${userPart}` : null;
}

export async function startWhatsAppSession(forceRestart = false): Promise<void> {
  if (!forceRestart && (waState.status === "connected" || waState.status === "qr")) {
    return;
  }

  if (waState.startingPromise) {
    return waState.startingPromise;
  }

  waState.startingPromise = (async () => {
    try {
      if (forceRestart && waState.sock) {
        try {
          waState.sock.end(undefined);
        } catch {
          // ignore close error
        }
        waState.sock = null;
      }

      if (!fs.existsSync(AUTH_DIR)) {
        fs.mkdirSync(AUTH_DIR, { recursive: true });
      }

      waState.status = "connecting";
      waState.lastError = null;

      const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
      const { version } = await fetchLatestBaileysVersion().catch(() => ({
        version: [2, 3000, 1027934701] as [number, number, number],
      }));

      const sock = makeWASocket({
        version,
        auth: state,
        logger: silentLogger,
        browser: Browsers.appropriate("THE LAW GO"),
        syncFullHistory: false,
        markOnlineOnConnect: false,
      });

      waState.sock = sock;

      sock.ev.on("creds.update", saveCreds);

      sock.ev.on("connection.update", async (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
          try {
            waState.qrDataUrl = await QRCode.toDataURL(qr, {
              width: 280,
              margin: 2,
              color: { dark: "#0f172a", light: "#ffffff" },
            });
            waState.status = "qr";
            waState.lastError = null;
          } catch (err: any) {
            waState.lastError = err?.message || "Failed to generate QR image";
          }
        }

        if (connection === "open") {
          waState.status = "connected";
          waState.qrDataUrl = null;
          waState.lastError = null;
          waState.connectedNumber = extractPhoneFromJid(sock.user?.id);
          waState.connectedName = sock.user?.name || "WhatsApp Connected";
          console.log(`[WhatsApp] Connected automatically as ${waState.connectedNumber || "user"}`);
        }

        if (connection === "close") {
          const statusCode = (lastDisconnect?.error as any)?.output?.statusCode;
          const isLoggedOut = statusCode === DisconnectReason.loggedOut;
          waState.sock = null;
          waState.qrDataUrl = null;
          waState.connectedNumber = null;
          waState.connectedName = null;

          if (isLoggedOut) {
            waState.status = "disconnected";
            waState.lastError = "WhatsApp session was logged out from phone.";
            try {
              fs.rmSync(AUTH_DIR, { recursive: true, force: true });
            } catch {
              // ignore cleanup error
            }
          } else {
            waState.status = "disconnected";
            // Reconnect automatically if credentials are still stored on disk
            if (hasSavedWhatsAppAuth() || statusCode === DisconnectReason.restartRequired) {
              setTimeout(() => {
                startWhatsAppSession(false).catch(() => {});
              }, 1500);
            } else {
              waState.lastError =
                (lastDisconnect?.error as any)?.message || "WhatsApp connection closed.";
            }
          }
        }
      });
    } catch (err: any) {
      waState.status = "disconnected";
      waState.lastError = err?.message || "Failed to start WhatsApp session.";
    } finally {
      waState.startingPromise = null;
    }
  })();

  return waState.startingPromise;
}

export async function disconnectWhatsAppSession(): Promise<void> {
  if (waState.sock) {
    try {
      await waState.sock.logout();
    } catch {
      try {
        waState.sock.end(undefined);
      } catch {
        // ignore
      }
    }
  }
  waState.sock = null;
  waState.status = "disconnected";
  waState.qrDataUrl = null;
  waState.connectedNumber = null;
  waState.connectedName = null;
  waState.lastError = null;
  try {
    fs.rmSync(AUTH_DIR, { recursive: true, force: true });
  } catch {
    // ignore cleanup error
  }
}

async function waitForConnectedSocket(timeoutMs = 8000): Promise<WASocket | null> {
  if (waState.status === "connected" && waState.sock) {
    return waState.sock;
  }

  if (hasSavedWhatsAppAuth() && waState.status !== "connecting") {
    startWhatsAppSession(false).catch(() => {});
  } else if (waState.status !== "connecting") {
    return null;
  }

  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    if (waState.status === "connected" && waState.sock) {
      return waState.sock;
    }
    if (waState.status === "qr" || waState.status === "disconnected") {
      break;
    }
    await new Promise((r) => setTimeout(r, 300));
  }

  return waState.status === "connected" && waState.sock ? waState.sock : null;
}

export async function sendDirectWhatsAppText(
  digits: string,
  text: string
): Promise<{ sent: boolean; error?: string }> {
  const greenId = process.env.GREEN_API_INSTANCE_ID?.trim();
  const greenToken = process.env.GREEN_API_TOKEN?.trim();
  const effectiveMode = greenId && greenToken && waState.deliveryMode === "paused" ? "live" : waState.deliveryMode;

  if (effectiveMode === "paused") {
    return {
      sent: false,
      error: "WhatsApp sending is paused because the site is in pre-launch / test mode.",
    };
  }

  if (effectiveMode === "allowlist") {
    const cleanDigits = digits.replace(/\D/g, "");
    const isAllowed = waState.allowedNumbers.some(
      (allowed) => cleanDigits === allowed || cleanDigits.endsWith(allowed) || allowed.endsWith(cleanDigits)
    );
    if (!isAllowed) {
      return {
        sent: false,
        error: `Blocked WhatsApp send to +${cleanDigits}: not in assigned/allowed test numbers.`,
      };
    }
  }

  if (greenId && greenToken) {
    try {
      const cleanDigits = digits.replace(/\D/g, "");
      const res = await fetch(
        `https://api.green-api.com/waInstance${greenId}/sendMessage/${greenToken}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chatId: `${cleanDigits}@c.us`,
            message: text,
          }),
        }
      );
      if (!res.ok) {
        const errText = await res.text().catch(() => res.statusText);
        return { sent: false, error: `Green-API error: ${errText}` };
      }
      return { sent: true };
    } catch (err: any) {
      return { sent: false, error: err?.message || "Failed to send via Green-API" };
    }
  }

  const sock = await waitForConnectedSocket(7000);
  if (!sock) {
    return {
      sent: false,
      error: "WhatsApp sender is not linked yet. Connect WhatsApp via QR code in the Admin Portal.",
    };
  }

  try {
    let targetJid = `${digits}@s.whatsapp.net`;
    if (typeof sock.onWhatsApp === "function") {
      const lookup = await sock.onWhatsApp(digits).catch(() => []);
      if (Array.isArray(lookup) && lookup.length > 0) {
        const match = lookup[0];
        if (!match.exists) {
          return {
            sent: false,
            error: `Phone number +${digits} is not registered on WhatsApp.`,
          };
        }
        if (match.jid) {
          targetJid = match.jid;
        }
      }
    }

    await sock.sendMessage(targetJid, { text });
    return { sent: true };
  } catch (err: any) {
    return {
      sent: false,
      error: err?.message || "Failed to send WhatsApp message",
    };
  }
}

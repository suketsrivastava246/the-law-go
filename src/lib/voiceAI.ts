// Shared Web Speech API helpers for AI Voice Input (STT) & Voice Output (TTS)

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as any;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function isSpeechSynthesisSupported(): boolean {
  if (typeof window === "undefined") return false;
  return "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
}

export function stopSpeaking(): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore synthesis errors
  }
}

function cleanTextForSpeech(raw: string): string {
  return raw
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[*_`#>]/g, "")
    .replace(/[•⚖️]/g, ", ")
    .replace(/\s+/g, " ")
    .trim();
}

export function speakText(text: string, onEnd?: () => void, lang = "en-IN"): void {
  if (!isSpeechSynthesisSupported()) {
    onEnd?.();
    return;
  }
  const cleaned = cleanTextForSpeech(text);
  if (!cleaned) {
    onEnd?.();
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.lang = lang || "en-IN";
    let savedRate = 1.0;
    try {
      const parsed = parseFloat(localStorage.getItem("thelawgo_voice_speed") || "1.0");
      if (parsed >= 0.7 && parsed <= 1.5) savedRate = parsed;
    } catch {}
    utterance.rate = savedRate;
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const targetLower = (lang || "en-IN").toLowerCase();
    const targetBase = targetLower.split("-")[0];
    const preferred =
      voices.find((v) => v.lang.toLowerCase() === targetLower) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(`${targetBase}-`)) ||
      voices.find((v) => v.lang.toLowerCase() === "en-in") ||
      voices.find((v) => v.lang.toLowerCase().startsWith("en-")) ||
      voices[0];
    if (preferred) utterance.voice = preferred;

    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onEnd?.();

    window.speechSynthesis.speak(utterance);
  } catch {
    onEnd?.();
  }
}

export interface VoiceRecognizerHandle {
  stop: () => void;
}

export function startVoiceRecognition(
  callbacks: {
    onInterim?: (transcript: string) => void;
    onFinal: (transcript: string) => void;
    onEnd?: () => void;
    onError?: (reason: string) => void;
  },
  lang = "en-IN"
): VoiceRecognizerHandle | null {
  if (!isSpeechRecognitionSupported()) {
    callbacks.onError?.("Voice input is not supported in this browser. Please use Chrome or Edge.");
    callbacks.onEnd?.();
    return null;
  }

  const w = window as any;
  const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
  const recognition = new SpeechRec();
  recognition.lang = lang || "en-IN";
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;

  let finalTranscript = "";
  let ended = false;

  recognition.onresult = (event: any) => {
    let interim = "";
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const piece = event.results[i][0]?.transcript || "";
      if (event.results[i].isFinal) {
        finalTranscript += piece + " ";
      } else {
        interim += piece;
      }
    }
    const combined = (finalTranscript + interim).trim();
    if (combined) callbacks.onInterim?.(combined);
  };

  recognition.onerror = (event: any) => {
    const errCode = event?.error || "unknown";
    if (errCode === "not-allowed" || errCode === "service-not-allowed") {
      callbacks.onError?.("Microphone permission denied. Please allow mic access in your browser.");
    } else if (errCode === "no-speech") {
      callbacks.onError?.("No speech detected. Please try speaking again.");
    } else if (errCode !== "aborted") {
      callbacks.onError?.(`Voice input error: ${errCode}`);
    }
  };

  recognition.onend = () => {
    if (ended) return;
    ended = true;
    const result = finalTranscript.trim();
    if (result) {
      callbacks.onFinal(result);
    }
    callbacks.onEnd?.();
  };

  try {
    recognition.start();
  } catch {
    callbacks.onError?.("Could not start microphone.");
    callbacks.onEnd?.();
    return null;
  }

  return {
    stop: () => {
      try {
        recognition.stop();
      } catch {
        // ignore
      }
    },
  };
}

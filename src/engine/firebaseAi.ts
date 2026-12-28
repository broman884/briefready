import { getApp, getApps, initializeApp, type FirebaseOptions } from "firebase/app";
import { getAI, getGenerativeModel, GoogleAIBackend } from "firebase/ai";
import { PILLAR_META, PILLAR_ORDER, type BriefReadyReport } from "../types/brief";
import {
  BRIEFREADY_FOLLOWUP_PROMPT,
  BRIEFREADY_SYSTEM_PROMPT,
  validateFollowUpPayload,
  validateLlmPayload,
  type LlmExtractionResult,
  type LlmFollowUpResult,
} from "./llmClient";

// Public Firebase client configuration for project `briefready-gnd`.
// Overridable via VITE_FIREBASE_* environment variables when desired.
export const FIREBASE_GEMINI_MODEL = "gemini-3.5-flash-lite";

const DEFAULT_FIREBASE_CONFIG: FirebaseOptions = {
  projectId: "briefready-gnd",
  appId: "1:595036076889:web:a33c0b53209c6510c3ea48",
  storageBucket: "briefready-gnd.firebasestorage.app",
  apiKey: "AIzaSyBJUkPrU7t_d3s0mHiLkyhza3ActuDjKlU",
  authDomain: "briefready-gnd.firebaseapp.com",
  messagingSenderId: "595036076889",
};

function resolveFirebaseConfig(): FirebaseOptions {
  const env: Record<string, string | undefined> =
    (typeof import.meta !== "undefined" &&
      (import.meta as unknown as { env?: Record<string, string | undefined> })
        .env) ||
    {};
  return {
    projectId: env.VITE_FIREBASE_PROJECT_ID || DEFAULT_FIREBASE_CONFIG.projectId,
    appId: env.VITE_FIREBASE_APP_ID || DEFAULT_FIREBASE_CONFIG.appId,
    storageBucket:
      env.VITE_FIREBASE_STORAGE_BUCKET || DEFAULT_FIREBASE_CONFIG.storageBucket,
    apiKey: env.VITE_FIREBASE_API_KEY || DEFAULT_FIREBASE_CONFIG.apiKey,
    authDomain:
      env.VITE_FIREBASE_AUTH_DOMAIN || DEFAULT_FIREBASE_CONFIG.authDomain,
    messagingSenderId:
      env.VITE_FIREBASE_MESSAGING_SENDER_ID ||
      DEFAULT_FIREBASE_CONFIG.messagingSenderId,
  };
}

export function isFirebaseAiConfigured(): boolean {
  const cfg = resolveFirebaseConfig();
  return Boolean(cfg.apiKey && cfg.projectId && cfg.appId);
}

function getAiService() {
  const cfg = resolveFirebaseConfig();
  const app = getApps().length > 0 ? getApp() : initializeApp(cfg);
  return getAI(app, { backend: new GoogleAIBackend() });
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`${label} timed out after ${Math.round(ms / 1000)}s.`));
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function stripJsonFences(text: string): string {
  const trimmed = text.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

export async function extractWithFirebaseAi(
  inputText: string
): Promise<LlmExtractionResult> {
  const ai = getAiService();
  const model = getGenerativeModel(ai, {
    model: FIREBASE_GEMINI_MODEL,
    systemInstruction: BRIEFREADY_SYSTEM_PROMPT,
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0.1,
    },
  });

  const result = await withTimeout(
    model.generateContent(`Client request:\n"""\n${inputText}\n"""`),
    18000,
    "Firebase AI Logic"
  );

  const text = result.response.text();
  if (!text) {
    throw new Error("Firebase AI Logic returned empty content.");
  }

  const parsed: unknown = JSON.parse(stripJsonFences(text));
  return validateLlmPayload(parsed);
}

export async function refineWithFirebaseAi(
  report: BriefReadyReport,
  followUpText: string
): Promise<LlmFollowUpResult> {
  const ai = getAiService();
  const model = getGenerativeModel(ai, {
    model: FIREBASE_GEMINI_MODEL,
    systemInstruction: BRIEFREADY_FOLLOWUP_PROMPT,
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0.1,
    },
  });

  const pillarStatus = PILLAR_ORDER.map(
    (p) => `- ${p} (${PILLAR_META[p].shortLabel}): ${report.briefFields[p].value}`
  ).join("\n");

  const prompt = `Current brief pillars:\n${pillarStatus}\n\nUser follow-up note / client reply:\n"""\n${followUpText}\n"""`;

  const result = await withTimeout(
    model.generateContent(prompt),
    15000,
    "Firebase AI Logic follow-up"
  );

  const text = result.response.text();
  if (!text) {
    throw new Error("Firebase AI Logic returned empty follow-up response.");
  }

  const parsed: unknown = JSON.parse(stripJsonFences(text));
  return validateFollowUpPayload(parsed);
}

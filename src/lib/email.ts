import { business } from "../config/business";

export interface QuoteEmailPayload {
  referenceId: string;
  fullName: string;
  phone: string;
  email: string;
  location: string;
  service: string;
  projectType: string;
  description: string;
  submittedAt: string;
}

export function getWeb3FormsKey(): string {
  const envKey =
    (typeof import.meta !== "undefined" &&
      import.meta.env?.VITE_WEB3FORMS_KEY) ||
    (typeof process !== "undefined" && process.env?.VITE_WEB3FORMS_KEY) ||
    "";
  if (envKey) return envKey;
  try {
    return localStorage.getItem("a1_web3forms_key") || "";
  } catch {
    return "";
  }
}

export function saveWeb3FormsKey(key: string): void {
  try {
    localStorage.setItem("a1_web3forms_key", key.trim());
  } catch {}
}

/**
 * Dispatches an automated email notification to the business owner (a1tiling123@gmail.com).
 * Supports Web3Forms (zero backend needed on Vercel), Vercel Serverless API (/api/send-quote),
 * and fallback mailto generator.
 */
export async function sendQuoteEmailNotification(
  payload: QuoteEmailPayload,
): Promise<{ success: boolean; provider: string; message?: string }> {
  const web3Key = getWeb3FormsKey();

  // 1. If Web3Forms Access Key is configured, send directly from client to Gmail
  if (web3Key) {
    try {
      const res = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          access_key: web3Key,
          subject: `⚡ New Quote Request: ${payload.fullName} — ${payload.service} (${payload.referenceId})`,
          from_name: "A1 Tiling Quote System",
          reply_to: payload.email,
          "Reference ID": payload.referenceId,
          "Client Name": payload.fullName,
          "Phone Number": payload.phone,
          "Email Address": payload.email,
          "Project Location": payload.location,
          "Service Required": payload.service,
          "Project Type": payload.projectType,
          "Project Description": payload.description,
          "Submitted At": payload.submittedAt,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          return { success: true, provider: "Web3Forms" };
        }
      }
    } catch (err) {
      console.warn("Web3Forms email delivery failed:", err);
    }
  }

  // 2. Try Vercel Serverless Function (/api/send-quote)
  try {
    const res = await fetch("/api/send-quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      const data = await res.json();
      if (data.ok || data.success) {
        return { success: true, provider: "Vercel API" };
      }
    }
  } catch (err) {
    // Vercel serverless function not configured or offline
  }

  return {
    success: false,
    provider: "none",
    message: "Email key not configured yet.",
  };
}

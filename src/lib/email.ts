import emailjs from "@emailjs/browser";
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

export interface EmailJSConfig {
  serviceId: string;
  templateId: string;
  publicKey: string;
}

export function getEmailJSConfig(): EmailJSConfig {
  const serviceId =
    (typeof import.meta !== "undefined" &&
      import.meta.env?.VITE_EMAILJS_SERVICE_ID) ||
    (typeof process !== "undefined" &&
      process.env?.VITE_EMAILJS_SERVICE_ID) ||
    "";
  const templateId =
    (typeof import.meta !== "undefined" &&
      import.meta.env?.VITE_EMAILJS_TEMPLATE_ID) ||
    (typeof process !== "undefined" &&
      process.env?.VITE_EMAILJS_TEMPLATE_ID) ||
    "";
  const publicKey =
    (typeof import.meta !== "undefined" &&
      import.meta.env?.VITE_EMAILJS_PUBLIC_KEY) ||
    (typeof process !== "undefined" &&
      process.env?.VITE_EMAILJS_PUBLIC_KEY) ||
    "";

  if (serviceId && templateId && publicKey) {
    return { serviceId, templateId, publicKey };
  }

  try {
    return {
      serviceId:
        serviceId || localStorage.getItem("a1_emailjs_service_id") || "",
      templateId:
        templateId || localStorage.getItem("a1_emailjs_template_id") || "",
      publicKey:
        publicKey || localStorage.getItem("a1_emailjs_public_key") || "",
    };
  } catch {
    return { serviceId, templateId, publicKey };
  }
}

export function saveEmailJSConfig(cfg: EmailJSConfig): void {
  try {
    localStorage.setItem("a1_emailjs_service_id", cfg.serviceId.trim());
    localStorage.setItem("a1_emailjs_template_id", cfg.templateId.trim());
    localStorage.setItem("a1_emailjs_public_key", cfg.publicKey.trim());
  } catch {}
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
 * 1. Checks EmailJS (preferred, reliable, free 200/mo)
 * 2. Checks Web3Forms
 * 3. Checks Vercel Serverless Function (/api/send-quote)
 */
export async function sendQuoteEmailNotification(
  payload: QuoteEmailPayload,
): Promise<{ success: boolean; provider: string; message?: string }> {
  // 1. Try EmailJS
  const emailjsCfg = getEmailJSConfig();
  if (emailjsCfg.serviceId && emailjsCfg.templateId && emailjsCfg.publicKey) {
    try {
      await emailjs.send(
        emailjsCfg.serviceId,
        emailjsCfg.templateId,
        {
          to_email: business.email,
          to_name: business.name,
          client_name: payload.fullName,
          phone: payload.phone,
          email: payload.email,
          location: payload.location,
          service: payload.service,
          project_type: payload.projectType,
          description: payload.description,
          reference_id: payload.referenceId,
          submitted_at: payload.submittedAt,
        },
        emailjsCfg.publicKey,
      );
      return { success: true, provider: "EmailJS" };
    } catch (err) {
      console.warn("EmailJS delivery failed, falling back:", err);
    }
  }

  // 2. Try Web3Forms
  const web3Key = getWeb3FormsKey();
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

  // 3. Try Vercel Serverless Function (/api/send-quote)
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

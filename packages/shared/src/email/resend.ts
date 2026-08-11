import { Resend } from "resend";

let resendClient: Resend | null = null;

/** Client Resend, lazy-instanciado a partir de `RESEND_API_KEY`. */
export function getResendClient(): Resend {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error("RESEND_API_KEY não configurada.");
  }

  if (!resendClient) {
    resendClient = new Resend(apiKey);
  }

  return resendClient;
}

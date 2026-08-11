import crypto from "node:crypto";
import { createServiceRoleClient } from "../supabase/server";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH_BYTES = 12;

function getEncryptionKey(): Buffer {
  const raw = process.env.PAYMENT_SETTINGS_ENCRYPTION_KEY;
  if (!raw) {
    throw new Error("PAYMENT_SETTINGS_ENCRYPTION_KEY não configurada.");
  }

  const key = Buffer.from(raw, "base64");
  if (key.length !== 32) {
    throw new Error(
      "PAYMENT_SETTINGS_ENCRYPTION_KEY deve decodificar para 32 bytes (gere com `openssl rand -base64 32`)."
    );
  }

  return key;
}

/**
 * Criptografa o Access Token do Mercado Pago com AES-256-GCM
 * (`PAYMENT_SETTINGS_ENCRYPTION_KEY`), sem dependência externa (`node:crypto`).
 * Formato do valor persistido: `iv.authTag.ciphertext`, cada parte em
 * base64url. Chamada pela Server Action de Configurações do Agente 4 ao
 * salvar `payment_settings.mp_access_token_encrypted`.
 */
export function encryptAccessToken(token: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH_BYTES);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return [
    iv.toString("base64url"),
    authTag.toString("base64url"),
    encrypted.toString("base64url"),
  ].join(".");
}

/** Descriptografa um valor gerado por `encryptAccessToken`. */
export function decryptAccessToken(encryptedValue: string): string {
  const key = getEncryptionKey();
  const parts = encryptedValue.split(".");
  if (parts.length !== 3) {
    throw new Error("Formato inválido de token criptografado.");
  }

  const [ivB64, authTagB64, dataB64] = parts;
  const iv = Buffer.from(ivB64, "base64url");
  const authTag = Buffer.from(authTagB64, "base64url");
  const data = Buffer.from(dataB64, "base64url");

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);

  return decrypted.toString("utf8");
}

/**
 * Busca `payment_settings` do evento (via service role) e retorna o Access
 * Token do Mercado Pago já descriptografado, ou `null` se o evento ainda não
 * tem pagamento configurado (ou se a descriptografia falhar — ex: chave
 * trocada). Usada por `app/api/orders/route.ts` (criar cobrança) e
 * `app/api/webhooks/mercadopago/route.ts` (confirmar pagamento).
 */
export async function getDecryptedAccessToken(
  eventId: string
): Promise<string | null> {
  const supabase = createServiceRoleClient();

  const { data, error } = await supabase
    .from("payment_settings")
    .select("mp_access_token_encrypted")
    .eq("event_id", eventId)
    .maybeSingle();

  if (error || !data || !data.mp_access_token_encrypted) {
    return null;
  }

  try {
    return decryptAccessToken(data.mp_access_token_encrypted);
  } catch (err) {
    console.error(
      `getDecryptedAccessToken: falha ao descriptografar token do evento ${eventId}`,
      err
    );
    return null;
  }
}

import crypto from "node:crypto";

export type TicketPayloadInput = {
  ticketId: string;
  orderId: string;
  eventId: string;
};

export type TicketPayload = TicketPayloadInput & {
  /** epoch ms de quando o payload foi assinado. */
  issuedAt: number;
};

function getSigningSecret(): string {
  const secret = process.env.QR_SIGNING_SECRET;
  if (!secret) {
    throw new Error("QR_SIGNING_SECRET não configurada.");
  }
  return secret;
}

function hmac(data: string): string {
  return crypto.createHmac("sha256", getSigningSecret()).update(data).digest("base64url");
}

/**
 * Assina um payload compacto (`ticketId`, `orderId`, `eventId` + timestamp)
 * via HMAC-SHA256 (`node:crypto`, `QR_SIGNING_SECRET`). Retorna uma string
 * `payload.assinatura` em base64url — sem depender de `jsonwebtoken`.
 */
export function signTicketPayload({ ticketId, orderId, eventId }: TicketPayloadInput): string {
  const payload: TicketPayload = { ticketId, orderId, eventId, issuedAt: Date.now() };
  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = hmac(encodedPayload);
  return `${encodedPayload}.${signature}`;
}

/**
 * Valida a assinatura de um payload gerado por `signTicketPayload`. Retorna
 * os dados decodificados se válidos, ou `null` se ausente/malformado/
 * adulterado (nunca lança — quem chama decide o que fazer com `null`, ex:
 * registrar um checkin com `result: 'invalid'`).
 */
export function verifyTicketPayload(signed: string): TicketPayload | null {
  if (!signed || typeof signed !== "string") return null;

  const parts = signed.split(".");
  if (parts.length !== 2) return null;

  const [encodedPayload, signature] = parts;
  if (!encodedPayload || !signature) return null;

  let expectedSignature: string;
  try {
    expectedSignature = hmac(encodedPayload);
  } catch {
    return null;
  }

  const signatureBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expectedSignature);

  if (
    signatureBuffer.length !== expectedBuffer.length ||
    !crypto.timingSafeEqual(signatureBuffer, expectedBuffer)
  ) {
    return null;
  }

  try {
    const json = Buffer.from(encodedPayload, "base64url").toString("utf8");
    const payload = JSON.parse(json) as Partial<TicketPayload>;
    if (!payload.ticketId || !payload.orderId || !payload.eventId || !payload.issuedAt) {
      return null;
    }
    return payload as TicketPayload;
  } catch {
    return null;
  }
}

// Alfabeto sem caracteres ambíguos (sem 0/O, 1/I/L) para código curto legível.
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/**
 * Gera um código curto legível para o ingresso (ex: "A3F9-K2M7"), usado como
 * fallback textual do QR Code e para busca manual no check-in. Implementação
 * própria com `node:crypto` em vez de puxar a dependência `nanoid` sugerida
 * no spec original — evita mais uma dependência para algo simples.
 */
export function generateTicketCode(length = 8): string {
  const bytes = crypto.randomBytes(length);
  let code = "";
  for (let i = 0; i < length; i++) {
    code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  const mid = Math.ceil(length / 2);
  return `${code.slice(0, mid)}-${code.slice(mid)}`;
}

const MERCADOPAGO_PAYMENTS_URL = "https://api.mercadopago.com/v1/payments";

export type CreatePixPaymentParams = {
  accessToken: string;
  amountCents: number;
  description: string;
  payerEmail: string;
  payerFirstName: string;
  payerDocument?: string | null;
  /** Usado como `external_reference` e como `X-Idempotency-Key` — deve ser o id do order. */
  externalReference: string;
};

export type CreatePixPaymentResult = {
  id: number;
  status: string;
  qr_code: string | null;
  qr_code_base64: string | null;
  date_of_expiration: string | null;
};

/**
 * Cria uma cobrança Pix no Mercado Pago (`POST /v1/payments`,
 * `payment_method_id: "pix"`). Usa `X-Idempotency-Key` com o id do pedido
 * para que retries de rede não gerem cobranças duplicadas.
 */
export async function createPixPayment(
  params: CreatePixPaymentParams
): Promise<CreatePixPaymentResult> {
  const {
    accessToken,
    amountCents,
    description,
    payerEmail,
    payerFirstName,
    payerDocument,
    externalReference,
  } = params;

  const cleanedDocument = payerDocument ? payerDocument.replace(/\D/g, "") : null;

  const body: Record<string, unknown> = {
    transaction_amount: Math.round(amountCents) / 100,
    description,
    payment_method_id: "pix",
    external_reference: externalReference,
    payer: {
      email: payerEmail,
      first_name: payerFirstName,
      ...(cleanedDocument
        ? {
            identification: {
              type: cleanedDocument.length > 11 ? "CNPJ" : "CPF",
              number: cleanedDocument,
            },
          }
        : {}),
    },
  };

  const response = await fetch(MERCADOPAGO_PAYMENTS_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
      "X-Idempotency-Key": externalReference,
    },
    body: JSON.stringify(body),
  });

  const json = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      `Mercado Pago createPixPayment falhou (status ${response.status}): ${JSON.stringify(json)}`
    );
  }

  return {
    id: json.id,
    status: json.status,
    qr_code: json.point_of_interaction?.transaction_data?.qr_code ?? null,
    qr_code_base64:
      json.point_of_interaction?.transaction_data?.qr_code_base64 ?? null,
    date_of_expiration: json.date_of_expiration ?? null,
  };
}

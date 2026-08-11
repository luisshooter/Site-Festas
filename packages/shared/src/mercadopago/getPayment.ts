const MERCADOPAGO_PAYMENTS_URL = "https://api.mercadopago.com/v1/payments";

export type GetPixPaymentParams = {
  accessToken: string;
  paymentId: string | number;
};

export type GetPixPaymentResult = {
  id: number;
  status: string;
  status_detail: string;
  transaction_amount: number;
  external_reference: string | null;
};

/**
 * Consulta o status real de um pagamento direto na API do Mercado Pago
 * (`GET /v1/payments/:id`). Usada pelo webhook para VALIDAR o pagamento —
 * nunca confiar apenas no payload recebido na notificação.
 */
export async function getPixPayment({
  accessToken,
  paymentId,
}: GetPixPaymentParams): Promise<GetPixPaymentResult> {
  const response = await fetch(`${MERCADOPAGO_PAYMENTS_URL}/${paymentId}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  const json = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      `Mercado Pago getPixPayment falhou (status ${response.status}): ${JSON.stringify(json)}`
    );
  }

  return {
    id: json.id,
    status: json.status,
    status_detail: json.status_detail,
    transaction_amount: json.transaction_amount,
    external_reference: json.external_reference ?? null,
  };
}

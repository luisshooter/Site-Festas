import { getResendClient } from "./resend";

export type TicketEmailItem = {
  code: string;
  qrCodeDataUrl: string;
};

export type SendTicketEmailParams = {
  to: string;
  buyerName: string;
  eventName: string;
  tickets: TicketEmailItem[];
};

/**
 * Monta e envia (via Resend) o e-mail de confirmação de compra com os
 * ingressos/QR Codes. Template HTML inline (sem `react-email`, que não está
 * instalado no projeto — ver escopo do agente de Backend).
 *
 * Nunca lança: o pagamento já foi confirmado antes desta função ser chamada
 * (é invocada de dentro do webhook do Mercado Pago), então uma falha de
 * e-mail não pode derrubar o processamento do webhook. Erros são apenas
 * logados no console.
 */
export async function sendTicketEmail({
  to,
  buyerName,
  eventName,
  tickets,
}: SendTicketEmailParams): Promise<void> {
  const from = process.env.EMAIL_FROM;

  if (!from) {
    console.error("sendTicketEmail: EMAIL_FROM não configurada — e-mail não enviado.");
    return;
  }

  try {
    const resend = getResendClient();
    const html = buildTicketEmailHtml({ buyerName, eventName, tickets });

    const { error } = await resend.emails.send({
      from,
      to,
      subject: `Seus ingressos — ${eventName}`,
      html,
    });

    if (error) {
      console.error("sendTicketEmail: Resend retornou erro ao enviar e-mail:", error);
    }
  } catch (err) {
    console.error("sendTicketEmail: falha inesperada ao enviar e-mail de ingresso:", err);
  }
}

function buildTicketEmailHtml({
  buyerName,
  eventName,
  tickets,
}: {
  buyerName: string;
  eventName: string;
  tickets: TicketEmailItem[];
}): string {
  const ticketBlocks = tickets
    .map(
      (t) => `
      <div style="border:1px solid #e5e5e5;border-radius:12px;padding:24px;margin:16px 0;text-align:center;background:#fafafa;">
        <img src="${t.qrCodeDataUrl}" alt="QR Code do ingresso" width="220" height="220" style="display:block;margin:0 auto 16px;background:#fff;padding:8px;border-radius:8px;" />
        <div style="font-size:22px;font-weight:700;letter-spacing:2px;color:#111111;font-family:monospace;">${escapeHtml(
          t.code
        )}</div>
        <div style="font-size:13px;color:#666666;margin-top:4px;">Apresente este QR Code (ou o código acima) na entrada</div>
      </div>`
    )
    .join("");

  return `<!doctype html>
<html lang="pt-BR">
  <body style="margin:0;padding:0;background:#f5f5f5;font-family:Arial, Helvetica, sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:32px 0;">
      <tr>
        <td align="center">
          <table role="presentation" width="480" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;max-width:100%;">
            <tr>
              <td style="background:#111111;padding:24px;text-align:center;">
                <h1 style="color:#ffffff;font-size:20px;margin:0;">${escapeHtml(eventName)}</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:24px;">
                <p style="font-size:15px;color:#333333;line-height:1.5;">
                  Olá, ${escapeHtml(buyerName)}! Sua compra foi confirmada. Aqui está(ão) seu(s) ingresso(s):
                </p>
                ${ticketBlocks}
                <p style="font-size:12px;color:#999999;margin-top:24px;line-height:1.5;">
                  Guarde este e-mail. Cada ingresso só pode ser usado uma vez no check-in da entrada do evento.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

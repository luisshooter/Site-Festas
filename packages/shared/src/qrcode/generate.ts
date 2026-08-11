import QRCode from "qrcode";

/**
 * Gera o QR Code (PNG) do payload assinado do ingresso como data URL base64
 * (`data:image/png;base64,...`), pronto para embutir no `<img src="...">`
 * do e-mail de confirmação.
 */
export async function generateTicketQrCodeDataUrl(signedPayload: string): Promise<string> {
  return QRCode.toDataURL(signedPayload, {
    errorCorrectionLevel: "M",
    margin: 2,
    width: 320,
  });
}

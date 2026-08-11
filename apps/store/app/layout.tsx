import type { Metadata } from "next";
import { Manrope, Unbounded } from "next/font/google";
import "./globals.css";

// Display: Unbounded — geométrica, pesada (700-900), boa presença em telas
// grandes. Combina com o clima "elétrico" do Thunderstrike sem parecer
// corporativa demais. Usada em títulos/hero via a utilitário `font-display`.
const fontDisplay = Unbounded({
  variable: "--font-unbounded",
  subsets: ["latin"],
  weight: ["700", "800", "900"],
});

// Leitura: Manrope — legível em blocos de texto/formulário, humanista o
// suficiente pra não parecer fria ao lado da display. Usada como
// `--font-sans` (padrão do body).
const fontBody = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Ingressos via Pix",
  description:
    "Compre seu ingresso em segundos: escolha o lote, pague com Pix e receba o QR Code por e-mail.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${fontDisplay.variable} ${fontBody.variable} dark h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-background text-foreground">
        {children}
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import { Manrope, Unbounded } from "next/font/google";
import "./globals.css";

// Display: Unbounded — geométrica, pesada (700-900), boa presença em telas
// grandes. Usada em títulos via a utilitário `font-display`.
const fontDisplay = Unbounded({
  variable: "--font-unbounded",
  subsets: ["latin"],
  weight: ["700", "800", "900"],
});

// Leitura: Manrope — legível em blocos de texto/formulário, humanista o
// suficiente pra não parecer fria. Usada como `--font-sans` (padrão do body).
const fontBody = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Site Festas — Admin",
  description: "Painel administrativo do Site Festas.",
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

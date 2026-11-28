import type { Metadata } from "next";
import { Caveat, Fraunces, Inter, JetBrains_Mono, Shadows_Into_Light } from "next/font/google";
import { Providers } from "./providers";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  axes: ["SOFT", "opsz"],
});
const jetbrains = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"] });
const caveat = Caveat({ variable: "--font-caveat", subsets: ["latin"] });
/** letra da caneta vermelha do agente na prova */
const caneta = Shadows_Into_Light({ variable: "--font-shadows", weight: "400", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Fatto — o stack trace da turma",
  description: "Descubra por que cada aluno errou, até a habilidade-raiz.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body
        className={`${inter.variable} ${fraunces.variable} ${jetbrains.variable} ${caveat.variable} ${caneta.variable} antialiased`}
      >
        <Providers>
          <div className="relative z-10">{children}</div>
        </Providers>
      </body>
    </html>
  );
}

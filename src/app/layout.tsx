import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LeadHunter — Prospección Inteligente para Agencias Web",
  description:
    "Detecta negocios sin sitio web, audita su presencia digital, extrae WhatsApp y Email, y gestiona tu pipeline comercial.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className="dark">
      <body className="min-h-screen bg-zinc-950 text-zinc-100 antialiased">
        {children}
      </body>
    </html>
  );
}

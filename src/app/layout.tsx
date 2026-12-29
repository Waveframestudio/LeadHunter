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
    <html lang="es">
      <body className="min-h-screen bg-[#EFE4D2] text-[#2A1E17] antialiased selection:bg-[#FF5A4E]/25 selection:text-[#2A1E17]">
        {children}
      </body>
    </html>
  );
}

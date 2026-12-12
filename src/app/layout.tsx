import type { Metadata } from "next";
import "./globals.css";
import { Plus_Jakarta_Sans, JetBrains_Mono, Source_Serif_4 } from "next/font/google";
import { AuthProvider } from "@/context/AuthContext";
import VoicePriceUpdater from "@/components/VoicePriceUpdater";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap" });
// headline serif: closest free match to the Tiempos Headline look
const serif = Source_Serif_4({ subsets: ["latin"], variable: "--font-serif-display", display: "swap", axes: ["opsz"] });

export const metadata: Metadata = {
  title: "KiranaOS - POS and Inventory OS",
  description: "Modern, high-performance, barcode-first POS and inventory management system for Kirana stores.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${jakarta.variable} ${jetbrains.variable} ${serif.variable} h-full antialiased text-[15px]`}
    >
      <body className="min-h-full flex flex-col bg-slate-950 text-slate-100 font-sans">
        <AuthProvider>
          {children}
          <VoicePriceUpdater />
        </AuthProvider>
      </body>
    </html>
  );
}

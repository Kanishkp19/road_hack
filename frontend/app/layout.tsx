import type { Metadata } from "next";
import { Barlow, Barlow_Semi_Condensed, Noto_Sans_Devanagari } from "next/font/google";
import type { ReactNode } from "react";
import { TopBar } from "@/components/TopBar";
import "./globals.css";
import "./components.css";

const body = Barlow({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-body" });
const display = Barlow_Semi_Condensed({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-display" });
const devanagari = Noto_Sans_Devanagari({ subsets: ["devanagari"], variable: "--font-devanagari" });

export const metadata: Metadata = {
  title: "Gati Gawah: speed witness",
  description: "Measure vehicle speeds from a phone video and report them to your road safety committee.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable} ${devanagari.variable}`}>
      <body>
        <TopBar />
        <main className="container">{children}</main>
      </body>
    </html>
  );
}

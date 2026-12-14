import type { Metadata } from "next";
import { Noto_Sans_Devanagari } from "next/font/google";
import Link from "next/link";
import type { ReactNode } from "react";
import "./globals.css";

const devanagari = Noto_Sans_Devanagari({ subsets: ["devanagari"], variable: "--font-devanagari" });

export const metadata: Metadata = {
  title: "Gati Gawah: speed witness",
  description: "Measure vehicle speeds from a phone video and report them to your road safety committee.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={devanagari.variable}>
      <body>
        <header>
          <strong>Gati Gawah</strong>
          <Link href="/">Sites</Link>
          <Link href="/map">Map</Link>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}

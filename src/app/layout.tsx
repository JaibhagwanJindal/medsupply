import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Project MedSupply — Predict · Plan · Prevent",
  description:
    "AI-powered medicine supply intelligence platform for anticipating stockouts, analyzing FEFO expiry exposure, and coordinating inter-facility redistribution and procurement.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased dark`}
    >
      <body className="min-h-full bg-[#060c1a] text-slate-100 font-sans selection:bg-sky-500/30 selection:text-sky-100">
        {children}
      </body>
    </html>
  );
}

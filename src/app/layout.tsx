import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://enertechups.com"),
  title: "Enertech HR OS — Recruitment & Talent Operating System",
  description:
    "Enertech internal HR & Applicant Tracking System for managing vacancies, candidate forms, aptitude tests, Gmail communications, interviews, and joining letters.",
  keywords: [
    "Enertech",
    "Enertech HR",
    "Recruitment",
    "ATS",
    "HRMS",
    "enertechups.com",
  ],
  authors: [{ name: "Enertech HR Department", url: "https://enertechups.com" }],
  icons: {
    icon: [
      { url: "/enertech-logo.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "48x48" },
    ],
    apple: "/enertech-logo.svg",
  },
  openGraph: {
    title: "Enertech HR OS",
    description: "Enertech Recruitment & Talent Operating System — enertechups.com",
    siteName: "Enertech HR OS",
    url: "https://enertechups.com",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0A2463",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        {children}
        <Toaster position="top-right" richColors />
      </body>
    </html>
  );
}

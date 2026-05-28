import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "KubeIQ — AI Kubernetes Troubleshooting",
  description: "AI-powered Kubernetes root cause analysis and incident diagnosis",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="bg-[#080c14] text-white antialiased">{children}</body>
    </html>
  );
}

import type { Metadata } from "next";
import { Cormorant_Garamond } from "next/font/google";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  variable: "--font-serif-display",
  subsets: ["latin"],
  weight: ["400", "500"],
  style: ["italic"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "圣诞快乐 — 极光粒子圣诞树",
  description:
    "流动极光下的实时三维粒子圣诞树。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className={`${cormorant.variable} h-full antialiased`}>
      <body className="h-full overflow-hidden bg-[#020611] text-slate-100">
        {children}
      </body>
    </html>
  );
}

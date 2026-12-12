import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Kitob House — boshqaruv",
  description: "Kitob House do'konining ichki platformasi",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uz">
      <body>{children}</body>
    </html>
  );
}

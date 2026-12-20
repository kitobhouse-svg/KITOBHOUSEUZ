import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Rubik } from "next/font/google";

const font = Rubik({ subsets: ["latin", "latin-ext", "cyrillic"], weight: ["400", "500", "700"], display: "swap", variable: "--font-main" });

// Sahifa chizilishidan oldin mavzuni qo'yadi (miltillamasligi uchun). Tanlov bo'lmasa, qurilma sozlamasi olinadi.
const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("theme");if(t!=="dark"&&t!=="light")t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t;}catch(e){document.documentElement.dataset.theme="light";}})();`;

export const metadata: Metadata = {
  title: "Ilhom Sharif — boshqaruv platformasi",
  description: "Ilhom Sharif boshqaruv platformasi",
  robots: { index: false, follow: false },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/favicon-64.png?v=2", type: "image/png" }],
    apple: [{ url: "/apple-touch-icon.png?v=2", sizes: "180x180" }],
  },
  // iPhone: bosh ekranga qo'shilganda ilova kabi to'liq ekranda ochiladi
  appleWebApp: { capable: true, title: "Ilhom Sharif", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  other: { "apple-mobile-web-app-capable": "yes" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f3fa" },
    { media: "(prefers-color-scheme: dark)", color: "#20203f" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uz" className={font.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

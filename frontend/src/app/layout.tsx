import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import "./fold2.css";
import "./hierarchy.css";
import "./tokens.css";
import { ChromeColor } from "@/components/ChromeColor";
import { CHROME_COLOR } from "@/lib/themeDefaults";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
  display: "swap",
});

const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
  display: "swap",
});

const jakartaSans = localFont({
  src: "./fonts/PlusJakartaSans.ttf",
  variable: "--font-plus-jakarta",
  weight: "200 800",
  display: "swap",
  preload: false,
});

export const viewport: Viewport = {
  themeColor: CHROME_COLOR,
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "Tillfold · Catatan keuangan pribadi",
  description: "Catat transaksi, bagi gaji, dan pantau anggaran.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Tillfold",
  },
  icons: {
    icon: [
      { url: "/tillfold.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} ${jakartaSans.variable} light`}
      data-theme="light"
      style={{ colorScheme: "light" }}
    >
      <head>
        <script src="https://telegram.org/js/telegram-web-app.js" async />
      </head>
      <body className="bg-luma-charcoal text-luma-ivory font-sans antialiased min-h-screen">
        <a className="luma-skip-link" href="#main-content">Langsung ke isi</a>
        <ChromeColor>
          {children}
        </ChromeColor>
      </body>
    </html>
  );
}

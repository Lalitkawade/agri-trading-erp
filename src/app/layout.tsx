import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { StoreProvider } from "@/store/StoreContext";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Durvalakashmi Trading ERP",
  description: "End-to-End Agricultural Commodity Trading Management System",
  manifest: "/manifest.json",
  icons: {
    icon: "/Images/Fot PWA app icon.png",
    apple: "/Images/Fot PWA app icon.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "DTC ERP",
  },
};

export const viewport = {
  themeColor: "#16a34a",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body suppressHydrationWarning className="min-h-screen flex bg-[#F6F7FB] text-slate-900 overflow-hidden">
        <StoreProvider>
          {children}
        </StoreProvider>
      </body>
    </html>
  );
}

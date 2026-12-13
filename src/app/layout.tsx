import type { Metadata, Viewport } from "next";
import { Geist, Noto_Sans_Tamil } from "next/font/google";
import "./globals.css";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist-sans",
  display: "swap",
});

const notoTamil = Noto_Sans_Tamil({
  subsets: ["tamil"],
  weight: ["400", "600", "700"],
  variable: "--font-noto-tamil",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Chennai Metro 3D Simulator",
  description:
    "Interactive 3D simulation of the Chennai Metro network: five lines, three-car trains, platform stops, doors, tickets, station walking, day/night and monsoon weather.",
  applicationName: "Chennai Metro 3D",
  keywords: ["Chennai Metro", "CMRL", "3D simulator", "Three.js", "Tamil Nadu"],
};

export const viewport: Viewport = {
  themeColor: "#050a14",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geist.variable} ${notoTamil.variable}`}>
      <body>{children}</body>
    </html>
  );
}

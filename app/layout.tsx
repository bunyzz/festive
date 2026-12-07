import type { Metadata } from "next";
import { Comic_Relief, Geist, Geist_Mono } from "next/font/google";
import { Footer } from "@/components/footer";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const comicRelief = Comic_Relief({
  variable: "--font-comic-relief",
  weight: ["400", "700"],
  subsets: ["latin"],
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: "Merry Christmas",
  description: "A personalized Christmas tree greeting.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${comicRelief.variable} dark md:h-full bg-black antialiased`}
    >
      <body className="min-h-svh md:min-h-full flex flex-col bg-black text-white">
        {children}
        <Footer />
      </body>
    </html>
  );
}

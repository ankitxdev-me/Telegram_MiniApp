import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "./globals.css";
import { WalletProvider } from "@/components/wallet/WalletProvider";

export const metadata: Metadata = {
  title: "CHRISTMAS WALLET",
  description: "EARN ✦ COLLECT ✦ CELEBRATE REWARDS",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#040a07",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
        <Script
          src="https://telegram.org/js/telegram-web-app.js"
          strategy="beforeInteractive"
        />
        {/* Monetag Rewarded Interstitial SDK for ChristmasWalletBot */}
        {process.env.NEXT_PUBLIC_MONETAG_ZONE && (
          <script
            src="https://libtl.com/sdk.js"
            data-zone={process.env.NEXT_PUBLIC_MONETAG_ZONE}
            data-sdk={`show_${process.env.NEXT_PUBLIC_MONETAG_ZONE}`}
            async
          />
        )}
        {/* Adsgram SDK for Telegram Mini Apps */}
        <script
          src="https://sad.adsgram.ai/js/sad.min.js"
          async
        />
      </head>
      <body className="antialiased select-none">
        <WalletProvider>{children}</WalletProvider>
      </body>
    </html>
  );
}



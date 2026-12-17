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
        <meta name="monetag" content="532a418107060ca0fada04a2d4344fda" />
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
        {/* Monetag In-App Interstitial SDK (Zone 12319638) */}
        <script
          src="https://libtl.com/sdk.js"
          data-zone={process.env.NEXT_PUBLIC_MONETAG_INAPP_ZONE || "12319638"}
          data-sdk={`show_${process.env.NEXT_PUBLIC_MONETAG_INAPP_ZONE || "12319638"}`}
          async
        />
      </head>
      <body className="antialiased select-none">
        <WalletProvider>{children}</WalletProvider>
        {/* Monetag Vignette Banner */}
        <Script
          id="monetag-vignette-banner"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `(function(s){s.dataset.zone='12509005',s.src='https://n6wxm.com/vignette.min.js'})([document.documentElement, document.body].filter(Boolean).pop().appendChild(document.createElement('script')))`,
          }}
        />
      </body>
    </html>
  );
}



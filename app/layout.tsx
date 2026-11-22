import type { Metadata } from "next";
import { Anek_Latin } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import "./site.css";
import Scrollbar from "./scrollbar";

// The one face of the site, set bold: Anek Latin, drawn by Ek Type in Mumbai.
const sans = Anek_Latin({ subsets: ["latin"], variable: "--font-sans", display: "swap", axes: ["wdth"] });
// DejaVu Sans Mono, the face of the captions baked into the figures; the loading screen and the garden use it.
// Subset of the system font (Latin, arrows, a few signs), see app/fonts.
const mono = localFont({
  src: [
    { path: "./fonts/DejaVuSansMono.woff2", weight: "400", style: "normal" },
    { path: "./fonts/DejaVuSansMono-Bold.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Prathmesh Ingole — Engineer",
  description:
    "Software engineer building the next big surety platform at SuretyNow. Design. Architect. Engineer.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="light"
      className={`${sans.variable} ${mono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('theme');if(t==='dark'||t==='light'){document.documentElement.setAttribute('data-theme',t);}}catch(e){}})();`,
          }}
        />
      </head>
      <body suppressHydrationWarning>
        <Scrollbar />
        {children}
      </body>
    </html>
  );
}

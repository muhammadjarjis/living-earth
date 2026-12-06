import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

// OFL fonts committed in app/fonts (licence next to each file), so builds need no network.
const instrumentSerif = localFont({
  src: "./fonts/instrument-serif/InstrumentSerif-Regular-latin.woff2",
  weight: "400",
  style: "normal",
  variable: "--font-instrument-serif",
  display: "swap",
  fallback: ["Georgia", "Times New Roman", "serif"],
  adjustFontFallback: "Times New Roman",
});

const hankenGrotesk = localFont({
  src: "./fonts/hanken-grotesk/HankenGrotesk-Variable-latin.woff2",
  weight: "100 900",
  style: "normal",
  variable: "--font-hanken-grotesk",
  display: "swap",
  fallback: ["system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
  adjustFontFallback: "Arial",
});

const jetbrainsMono = localFont({
  src: "./fonts/jetbrains-mono/JetBrainsMono-Variable-latin.woff2",
  weight: "100 800",
  style: "normal",
  variable: "--font-jetbrains-mono",
  display: "swap",
  fallback: ["ui-monospace", "SF Mono", "Menlo", "Consolas", "monospace"],
  adjustFontFallback: "Arial",
});

const title = "Living Earth — Earth, right now.";
const description =
  "Earthquakes (USGS) and active fires (NASA FIRMS) from the last 24 hours on a 3D Earth lit by the real sun.";

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: "website" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${instrumentSerif.variable} ${hankenGrotesk.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}

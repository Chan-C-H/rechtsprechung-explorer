import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Rechtsprechung Explorer – German court decisions, explained",
  description: "Search German court decisions in English, German or Chinese. Original text, cited laws and optional local AI summaries.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de">
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}

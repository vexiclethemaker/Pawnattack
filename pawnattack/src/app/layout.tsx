import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PawnAttack · Chess Opening Trainer",
  description:
    "Learn chess openings with guided practice, memory drills and live games from the positions you study.",
};

export const viewport: Viewport = { themeColor: "#101113" };

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

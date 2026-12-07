import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ServicePulse · Usage overview",
  description:
    "Service usage, reliability, and cost with transparent data quality.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

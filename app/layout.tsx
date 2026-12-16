import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SSI Mudra · Assembly Flow 3D",
  description: "3D walkthrough of the SSI Mudra instrument line, step by step",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NEXATECH ERP - Sistem Informasi Perusahaan Elektronik",
  description: "ERP System untuk PT/CV NEXATECH - Sales & Inventory Management",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}

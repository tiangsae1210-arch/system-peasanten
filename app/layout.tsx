import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PesantrenDataProvider } from "./components/pesantren-data-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sistem Informasi Pondok Pesantren",
  description: "Manajemen Data Pondok Pesantren",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>
        <PesantrenDataProvider>{children}</PesantrenDataProvider>
      </body>
    </html>
  );
}

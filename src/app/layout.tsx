import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AppProviders } from "@/components/providers/AppProviders";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "Portal Dashboard Irigasi | Estate PG 1 – Great Giant Pineapple",
  description:
    "Sistem Informasi Irigasi Estate PG 1 – Great Giant Pineapple (GGP). Pusat navigasi dan pengelolaan operasional irigasi.",
  icons: {
    icon: "/images/ggf-favicon.png",
    shortcut: "/images/ggf-favicon.png",
    apple: "/images/ggf-favicon.png",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-[#F6FAF6] text-[#26352A]">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}

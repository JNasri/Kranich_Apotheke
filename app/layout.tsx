import type { Metadata } from "next";
import { Geist, Geist_Mono, Inter } from "next/font/google";
import "./globals.css";
import { AppHeader } from "@/components/layout/app-header";
import ToastProvider from "@/components/toasts/ToastProvider";
import LoginSuccessToast from "@/components/toasts/LoginSuccessToast";
import { cn } from "@/lib/utils";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Pharmacy Tracker",
  description: "Employee time tracking for pharmacy teams",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={cn(
        "h-full",
        "antialiased",
        geistSans.variable,
        geistMono.variable,
        "font-sans",
        inter.variable
      )}
      suppressHydrationWarning
    >
      <body className="min-h-full overflow-x-hidden bg-[#eef3ef] text-zinc-950">
        <ToastProvider>
          <LoginSuccessToast />
          <div className="flex min-h-dvh flex-col">
            <AppHeader />
            {children}
          </div>
        </ToastProvider>
      </body>
    </html>
  );
}

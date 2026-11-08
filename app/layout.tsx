import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import ToastProvider from "@/components/toasts/ToastProvider";
import LoginSuccessToast from "@/components/toasts/LoginSuccessToast";
import { SignInTransitionProvider } from "@/components/auth/sign-in-transition";
import { APP_NAME } from "@/lib/branding";
import "./globals.css";

const manrope = localFont({
  src: [
    { path: "./fonts/Manrope-Regular.ttf", weight: "400", style: "normal" },
    { path: "./fonts/Manrope-Medium.ttf", weight: "500", style: "normal" },
    { path: "./fonts/Manrope-Semibold.ttf", weight: "600", style: "normal" },
    { path: "./fonts/Manrope-Bold.ttf", weight: "700", style: "normal" },
    { path: "./fonts/Manrope-Extrabold.ttf", weight: "800", style: "normal" },
  ],
  variable: "--font-manrope",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s · ${APP_NAME}` },
  description:
    "Die Arbeitsplattform für Ihr Apothekenteam. / Your pharmacy team's workspace.",
  applicationName: APP_NAME,
  manifest: "/manifest.webmanifest",
};
export const viewport: Viewport = {
  themeColor: "#2c6b52",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [locale, messages] = await Promise.all([getLocale(), getMessages()]);
  return (
    <html lang={locale} className={manrope.variable}>
      <body>
        <NextIntlClientProvider messages={messages}>
          <ToastProvider>
            <SignInTransitionProvider>
              <LoginSuccessToast />
              {children}
            </SignInTransitionProvider>
          </ToastProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}

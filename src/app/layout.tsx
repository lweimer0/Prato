import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/app/app-shell";
import { AuthQueryProvider } from "@/components/auth/auth-query-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Prato",
    template: "%s | Prato",
  },
  description: "Organize sua alimentação, metas e hábitos com o Prato.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icon-192.svg",
    apple: "/icon-192.svg",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Prato",
  },
};

export const viewport: Viewport = {
  themeColor: "#f5f7f3",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <AuthQueryProvider>
          <AppShell>{children}</AppShell>
        </AuthQueryProvider>
      </body>
    </html>
  );
}

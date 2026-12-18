import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import Link from "next/link";
import { RoleSwitcher } from "@/components/candidat/RoleSwitcher";
import { getRole } from "@/server/role";
import "./globals.css";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "FUGA – Suivi candidats",
  description: "Suivi des candidats, de l'appel RH à Payfit",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const role = await getRole();
  return (
    <html lang="fr" className={`${geist.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <div className="bg-amber-100 py-1 text-center text-xs text-amber-900">Données fictives – démo</div>
        <header className="sticky top-0 z-10 border-b bg-background">
          <div className="mx-auto flex max-w-xl items-center justify-between gap-2 px-4 py-2">
            <Link href="/" className="font-semibold">
              FUGA · Candidats
            </Link>
            <RoleSwitcher role={role} />
          </div>
        </header>
        <main className="mx-auto w-full max-w-xl flex-1 px-4 py-4">{children}</main>
      </body>
    </html>
  );
}

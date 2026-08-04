import type { Metadata } from "next";
import Link from "next/link";
import { Landmark } from "lucide-react";
import "./globals.css";

export const metadata: Metadata = {
  title: "RTO AI Form Assistant",
  description:
    "Free, offline assistant that fills your RTO Address Change application using OCR and a chat helper.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        {/* ---- Top government-style header bar ---- */}
        <header className="gov-gradient text-white shadow-md">
          <div className="container flex items-center gap-3 py-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/15">
              <Landmark className="h-6 w-6" />
            </div>
            <div className="leading-tight">
              <Link href="/" className="text-lg font-bold tracking-tight">
                RTO AI Form Assistant
              </Link>
              <p className="text-xs text-white/80">
                Address Change Application • Government Services Portal
              </p>
            </div>
          </div>
        </header>

        <main className="container py-8">{children}</main>

        <footer className="border-t bg-white">
          <div className="container py-6 text-center text-xs text-muted-foreground">
            This is a sample/educational tool and not an official government
            service. Verify all details with your local RTO before submission.
          </div>
        </footer>
      </body>
    </html>
  );
}

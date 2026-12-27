"use client";

import { ErrorState } from "@/components/error-state";
import { APP_NAME } from "@/lib/app-name";
import { fontVariables } from "@/lib/fonts";
import "./globals.css";

// Replaces the root layout when it fails, so it renders its own document.
export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="pl" className={`dark ${fontVariables} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <title>{`Błąd | ${APP_NAME}`}</title>
        <main className="flex flex-1 flex-col">
          <ErrorState retry={retry} />
        </main>
      </body>
    </html>
  );
}

import type { Metadata } from "next";

import "@fontsource/barlow/400.css";
import "@fontsource/barlow/500.css";
import "@fontsource/barlow/600.css";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/barlow-condensed/700.css";
import AiCoach from "./components/ai-coach";
import AppNav from "./components/app-nav";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ghost Scrim",
  description: "Pre-match scouting for VALORANT coaches.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <AppNav />
        <div className="pb-28 lg:pb-0 lg:pl-[92px] xl:pl-[264px]">
          {children}
          <footer className="mx-auto max-w-5xl border-t border-line px-4 py-4 text-xs leading-5 text-muted">
            Ghost Scrim isn&apos;t endorsed by Riot Games and doesn&apos;t reflect the views or opinions of Riot Games or
            anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated
            properties are trademarks or registered trademarks of Riot Games, Inc. Map and agent art via
            valorant-api.com.
          </footer>
        </div>
        <AiCoach />
      </body>
    </html>
  );
}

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
        <div className="pb-28 lg:pb-0 lg:pl-[92px] xl:pl-[264px]">{children}</div>
        <AiCoach />
      </body>
    </html>
  );
}

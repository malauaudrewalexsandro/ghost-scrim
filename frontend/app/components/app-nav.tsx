"use client";

import {
  Bookmark,
  Brain,
  ClipboardList,
  Crosshair,
  Map,
  PenTool,
  Radar,
  ScanEye,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

// Menus without an href are listed but not built yet. P2 and admin menus are left out on purpose.
const GROUPS: { title: string; items: { label: string; icon: LucideIcon; href?: string }[] }[] = [
  {
    title: "Scout",
    items: [
      { label: "Utility Map", icon: Map, href: "/utility-map" },
      { label: "Tells", icon: Radar, href: "/tells" },
      { label: "Self-Scout", icon: ScanEye, href: "/self-scout" },
      { label: "Operator & Economy", icon: Crosshair, href: "/operator" },
      { label: "Player Tendency", icon: UserRound, href: "/players" },
    ],
  },
  {
    title: "Prepare",
    items: [
      { label: "Game Plan", icon: ClipboardList, href: "/game-plan" },
      { label: "Round Lab", icon: PenTool, href: "/round-lab" },
      { label: "Guess the Enemy", icon: Brain, href: "/guess" },
      { label: "Saved Plans", icon: Bookmark },
    ],
  },
];

export default function AppNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Main menu" className="app-nav glass">
      <p className="hidden px-3 pb-5 pt-2 font-display text-2xl font-bold xl:block">Ghost Scrim</p>
      <div className="flex gap-1 lg:flex-col lg:gap-5">
        {GROUPS.map((group) => (
          <div key={group.title} className="flex gap-1 lg:flex-col">
            <p className="hidden px-3 pb-1 text-xs text-muted xl:block">{group.title}</p>
            {group.items.map(({ label, icon: Glyph, href }) => {
              const content = (
                <>
                  <Glyph aria-hidden="true" size={20} strokeWidth={1.7} className="shrink-0" />
                  <span className="nav-label">{label}</span>
                  {!href && <span className="nav-soon">Soon</span>}
                </>
              );
              return href ? (
                <Link
                  key={label}
                  href={href}
                  title={label}
                  aria-current={pathname === href ? "page" : undefined}
                  className="nav-item"
                >
                  {content}
                </Link>
              ) : (
                <span key={label} title={`${label} (coming soon)`} aria-disabled="true" className="nav-item">
                  {content}
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </nav>
  );
}

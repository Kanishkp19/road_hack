"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function TopBar() {
  const onMap = usePathname() === "/map";
  return (
    <header className="topbar">
      <nav aria-label="Main">
        <Link href="/" className="brand">
          <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
            <rect width="28" height="28" rx="6" fill="#f2b705" />
            <path d="M8 23 11 5M20 23 17 5" stroke="#171a20" strokeWidth="2.5" />
            <path d="M14 6v3m0 4v3m0 4v3" stroke="#171a20" strokeWidth="2" />
          </svg>
          Gati Gawah
        </Link>
        <Link href="/" className="navlink" aria-current={onMap ? undefined : "page"}>Sites</Link>
        <Link href="/map" className="navlink" aria-current={onMap ? "page" : undefined}>Map</Link>
      </nav>
    </header>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [["/", "Sites"], ["/record", "Record"], ["/research", "Research"], ["/map", "Map"], ["/check", "Check a plan"]] as const;

export function TopBar() {
  const path = usePathname();
  const current = LINKS.find(([href]) => href !== "/" && path.startsWith(href))?.[0] ?? "/";
  return (
    <header className="topbar">
      <nav aria-label="Main">
        <Link href="/" className="brand">
          <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
            <rect width="28" height="28" rx="6" fill="#f2b705" />
            <path d="M8 23 11 5M20 23 17 5" stroke="#171a20" strokeWidth="2.5" />
            <path d="M14 6v3m0 4v3m0 4v3" stroke="#171a20" strokeWidth="2" />
          </svg>
          <span>Gati Gawah</span>
        </Link>
        {LINKS.map(([href, name]) => (
          <Link key={href} href={href} className="navlink" aria-current={current === href ? "page" : undefined}>{name}</Link>
        ))}
      </nav>
    </header>
  );
}

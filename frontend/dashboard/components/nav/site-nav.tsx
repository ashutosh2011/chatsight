import Link from "next/link";
import { RiArrowRightUpLine } from "@remixicon/react";
import { Logo } from "@/components/ui/logo";

export function SiteNav() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-ink-950/75 backdrop-blur-xl supports-[backdrop-filter]:bg-ink-950/60">
      <nav aria-label="Main" className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" aria-label="ChatSight home" className="rounded-lg">
          <Logo />
        </Link>
        <ul className="flex items-center gap-1 text-sm">
          <li className="hidden sm:block">
            <Link href="/#features" className="rounded-lg px-3 py-2 text-zinc-400 transition-colors hover:text-white">
              Features
            </Link>
          </li>
          <li className="hidden sm:block">
            <Link href="/#faq" className="rounded-lg px-3 py-2 text-zinc-400 transition-colors hover:text-white">
              FAQ
            </Link>
          </li>
          <li>
            <a
              href="https://www.ashuj.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg px-2 py-2 text-[13px] text-zinc-300 sm:px-3 sm:text-sm transition-colors hover:text-violet-300"
            >
              Made by Ashutosh
              <RiArrowRightUpLine className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </li>
          <li className="hidden min-[400px]:block">
            <Link
              href="/analyze"
              className="ml-1 inline-flex h-8 items-center rounded-lg bg-white/[0.08] px-3 font-medium text-white transition-colors hover:bg-white/[0.14]"
            >
              Analyze
            </Link>
          </li>
        </ul>
      </nav>
    </header>
  );
}

import { RiGithubFill } from "@remixicon/react";
import { Logo } from "@/components/ui/logo";

export function Footer() {
  return (
    <footer className="border-t border-white/[0.06]">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 text-sm text-zinc-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex flex-col gap-2">
          <Logo />
          <p>Private, in-browser WhatsApp chat analytics. Not affiliated with WhatsApp or Meta.</p>
        </div>
        <div className="flex items-center gap-5">
          <a
            href="https://www.ashuj.com"
            target="_blank"
            rel="noopener noreferrer"
            className="rounded transition-colors hover:text-zinc-200"
          >
            Built by Ashutosh Jha
          </a>
          <a
            href="https://github.com/ashutosh2011/chatsight"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="ChatSight source on GitHub"
            className="rounded transition-colors hover:text-zinc-200"
          >
            <RiGithubFill className="h-5 w-5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </footer>
  );
}

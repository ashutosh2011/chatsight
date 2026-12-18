import { ChatProvider } from "@/lib/hooks";
import { SiteNav } from "@/components/nav/site-nav";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <ChatProvider>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-violet-500 focus:px-3 focus:py-2 focus:text-sm focus:text-white"
      >
        Skip to content
      </a>
      <SiteNav />
      <div id="main">{children}</div>
    </ChatProvider>
  );
}

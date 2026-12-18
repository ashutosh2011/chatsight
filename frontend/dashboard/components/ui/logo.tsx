import { cn } from "@/utils/cn";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={cn("h-7 w-7", className)}>
      <defs>
        <linearGradient id="logo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#a78bfa" />
          <stop offset="1" stopColor="#7c3aed" />
        </linearGradient>
      </defs>
      <path d="M8 16a10 10 0 0 1 10-10h26a10 10 0 0 1 10 10v20a10 10 0 0 1-10 10H27l-11 9v-9.6A10 10 0 0 1 8 36z" fill="url(#logo-g)" />
      <rect x="18" y="28" width="5" height="9" rx="2.5" fill="#07070b" />
      <rect x="28.5" y="20" width="5" height="17" rx="2.5" fill="#07070b" />
      <rect x="39" y="24" width="5" height="13" rx="2.5" fill="#07070b" />
      <path d="M56 2l1.8 4.9L62.7 8.7l-4.9 1.8L56 15.4l-1.8-4.9-4.9-1.8 4.9-1.8z" fill="#f59e0b" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-semibold tracking-tight text-white", className)}>
      <LogoMark />
      <span className="text-[17px]">ChatSight</span>
    </span>
  );
}

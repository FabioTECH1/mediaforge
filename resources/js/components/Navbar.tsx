import { Link } from "@inertiajs/react";

export function Navbar() {
  return (
    <header className="sticky top-0 z-50 border-b border-[#262B31] bg-[#0B0D10]/90 backdrop-blur-md">
      <div className="container mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 transition-opacity hover:opacity-90" aria-label="MediaForge home">
          <img
            src="/brand/mediaforge-mark.png"
            alt=""
            width="28"
            height="28"
            className="h-7 w-7 shrink-0 object-contain"
          />
          <span className="font-display text-sm font-semibold tracking-tight text-[#F2F3F4]">
            MediaForge
          </span>
        </Link>
        <nav className="flex items-center gap-5 text-xs font-medium text-[#8B9299]">
          <Link href="/" className="transition-colors hover:text-[#F2F3F4]">
            Downloader
          </Link>
          <Link href="/#tools" className="transition-colors hover:text-[#F2F3F4]">
            Tools
          </Link>
        </nav>
      </div>
    </header>
  );
}

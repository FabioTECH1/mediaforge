import { Link } from "@inertiajs/react";

export function Navbar() {
  return (
    <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-lg">
      <div className="container mx-auto flex h-14 items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2" aria-label="MediaForge home">
          <img
            src="/brand/mediaforge-mark.png"
            alt=""
            width="32"
            height="32"
            className="h-8 w-8 shrink-0 object-contain"
          />
          <span className="text-sm font-bold tracking-tight">
            Media<span className="text-primary">Forge</span>
          </span>
        </Link>
        <nav className="hidden items-center gap-6 text-xs font-medium text-muted-foreground sm:flex">
          <Link href="/" className="transition-colors hover:text-foreground">Downloader</Link>
          <Link href="/#tools" className="transition-colors hover:text-foreground">Tools</Link>
        </nav>
      </div>
    </header>
  );
}

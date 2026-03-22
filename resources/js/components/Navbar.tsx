import { Link } from "@inertiajs/react";
import { Anvil } from "lucide-react";

export function Navbar() {
  return (
    <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-lg">
      <div className="container mx-auto flex h-14 items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <Anvil className="h-5 w-5 text-primary" />
          <span className="text-sm font-bold tracking-tight">MediaForge</span>
        </Link>
        <nav className="hidden items-center gap-6 text-xs font-medium text-muted-foreground sm:flex">
          <Link href="/" className="transition-colors hover:text-foreground">Downloader</Link>
          <Link href="/" className="transition-colors hover:text-foreground">Tools</Link>
        </nav>
      </div>
    </header>
  );
}

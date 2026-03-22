import { Head, Link } from "@inertiajs/react";
import { Button } from "@/components/ui/button";
import { Navbar } from "@/components/Navbar";

export default function NotFound() {
  return (
    <div className="min-h-screen">
      <Head title="Page Not Found - MediaForge" />
      <Navbar />
      <div className="container mx-auto max-w-xl py-20 text-center">
        <h1 className="text-4xl font-bold">404</h1>
        <p className="mt-4 text-muted-foreground">The page you're looking for doesn't exist.</p>
        <Link href={route('home')}>
          <Button variant="outline" className="mt-6">
            Back to Home
          </Button>
        </Link>
      </div>
    </div>
  );
}
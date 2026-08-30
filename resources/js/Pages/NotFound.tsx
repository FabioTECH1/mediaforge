import { Head, Link, usePage } from "@inertiajs/react";
import { route } from "ziggy-js";
import { Button } from "@/components/ui/button";
import { Navbar } from "@/components/Navbar";

export default function NotFound() {
  const { props } = usePage();
  const ziggyConfig = props.ziggy as any;

  return (
    <div className="min-h-screen">
      <Head title="Page Not Found" />
      <Navbar />
      <div className="container mx-auto max-w-xl py-20 text-center">
        <h1 className="text-4xl font-bold">404</h1>
        <p className="mt-4 text-muted-foreground">The page you're looking for doesn't exist.</p>
        <Link href={route("home", {}, false, ziggyConfig)}>
          <Button variant="outline" className="mt-6">
            Back to Home
          </Button>
        </Link>
      </div>
    </div>
  );
}

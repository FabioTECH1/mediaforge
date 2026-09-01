import { Head, Link, usePage } from "@inertiajs/react";
import { route } from "ziggy-js";
import { Button } from "@/components/ui/button";
import { Navbar } from "@/components/Navbar";

export default function NotFound() {
  const { props } = usePage();
  const ziggyConfig = props.ziggy as any;

  return (
    <div className="min-h-screen bg-[#0B0D10] text-[#F2F3F4]">
      <Head title="Page Not Found" />
      <Navbar />
      <div className="container mx-auto max-w-xl px-4 py-20 text-center sm:px-6">
        <h1 className="font-display text-4xl font-semibold text-[#F2F3F4]">404</h1>
        <p className="mt-2 text-sm text-[#8B9299]">The page you're looking for doesn't exist.</p>
        <Link href={route("home", {}, false, ziggyConfig)}>
          <Button variant="outline" className="mt-6">
            Back to Home
          </Button>
        </Link>
      </div>
    </div>
  );
}

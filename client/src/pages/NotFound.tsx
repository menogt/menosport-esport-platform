import { Link } from "wouter";
import PublicLayout from "@/components/site/PublicLayout";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <PublicLayout>
      <div className="page-shell flex min-h-[70vh] items-center py-20">
        <div className="w-full max-w-lg">
          <h1 className="text-5xl font-extrabold leading-[0.9] text-white md:text-7xl">This page is not in the bracket.</h1>
          <p className="mt-4 text-base leading-7 text-white/70">The link is wrong or the page has moved. Error 404.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild className="bg-brand-300 text-ink hover:bg-brand-200">
              <Link href="/">
                Go to the homepage
              </Link>
            </Button>
            <Button asChild variant="outline" className="border-white/15 bg-white/[0.04] text-white hover:bg-white/10">
              <Link href="/tournaments">
                Browse tournaments
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

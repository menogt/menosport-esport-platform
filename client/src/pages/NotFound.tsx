import { Link } from "wouter";
import { ArrowLeft, Compass, Trophy } from "lucide-react";
import PublicLayout from "@/components/site/PublicLayout";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <PublicLayout>
      <div className="page-shell flex min-h-[70vh] items-center justify-center py-20">
        <div className="w-full max-w-lg rounded-3xl border border-white/10 bg-white/[0.03] p-8 text-center md:p-10">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-lime-300/30 bg-lime-300/10 text-lime-300">
            <Compass className="h-7 w-7" />
          </div>
          <p className="mt-6 font-mono text-[10px] uppercase tracking-[0.22em] text-lime-300">Error 404</p>
          <h1 className="mt-2 font-display text-4xl font-semibold tracking-[-0.05em] text-white">Room not found.</h1>
          <p className="mt-3 text-sm leading-6 text-white/55">
            The route you requested doesn&apos;t exist or has moved. Head back to the arena or jump straight into an active bracket.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button asChild className="bg-lime-300 text-black hover:bg-lime-200">
              <Link href="/">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Go Home
              </Link>
            </Button>
            <Button asChild variant="outline" className="border-white/15 bg-white/[0.04] text-white hover:bg-white/10">
              <Link href="/tournaments">
                <Trophy className="mr-2 h-4 w-4" />
                Browse tournaments
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

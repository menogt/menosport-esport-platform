import { Link } from "wouter";
import { ClashStage } from "@/components/arena/ClashStage";
import PublicLayout from "@/components/site/PublicLayout";
import { SliceText } from "@/fx/SliceText";

const LINK = { id: 1, name: "Your link" };
const ERROR = { id: 2, name: "Error 404" };

export default function NotFound() {
  return (
    <PublicLayout>
      <div className="page-shell grid min-h-[70vh] items-center gap-10 py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div>
          <h1 className="text-5xl font-extrabold leading-[0.9] text-white md:text-7xl"><SliceText whenVisible>This page is not in the bracket.</SliceText></h1>
          <p className="mt-4 text-base leading-7 text-white/70">The link is wrong or the page has moved.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/" className="btn btn--main">Go to the homepage</Link>
            <Link href="/tournaments" className="btn btn--line">Browse tournaments</Link>
          </div>
        </div>
        <ClashStage home={LINK} away={ERROR} homeScore={0} awayScore={2} winnerTeamId={ERROR.id} played />
      </div>
    </PublicLayout>
  );
}

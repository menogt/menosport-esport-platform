import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import SmoothScrollProvider from "@/components/SmoothScrollProvider";
import ScrollToTop from "@/components/ScrollToTop";
import PublicLayout from "@/components/site/PublicLayout";
import Home from "@/pages/Home";
import { Route, Router as LocationRouter, Switch } from "wouter";
import { useReportReady } from "@/fx/intro";
import { MomentLayer } from "@/fx/MomentLayer";
import { PointerFx } from "@/fx/PointerFx";
import { PageWipe, useWipeLocation } from "@/fx/wipe";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";

// Each page loads on demand, so opening the homepage does not download the dashboards.
const NotFound = lazy(() => import("@/pages/NotFound"));
const BracketPage = lazy(() => import("@/pages/BracketPage"));
const ClanDashboard = lazy(() => import("@/pages/ClanDashboard"));
const ClanProfilePage = lazy(() => import("@/pages/ClanProfilePage"));
const MatchRoomPage = lazy(() => import("@/pages/MatchRoomPage"));
const PlayerDashboard = lazy(() => import("@/pages/PlayerDashboard"));
const ProfilePage = lazy(() => import("@/pages/ProfilePage"));
const TeamDashboard = lazy(() => import("@/pages/TeamDashboard"));
const TournamentCreatePage = lazy(() => import("@/pages/TournamentCreatePage"));
const AdminDisputesPage = lazy(() => import("@/pages/AdminDisputesPage"));
const LoginPage = lazy(() => import("@/pages/LoginPage"));
const AuthCallbackPage = lazy(() => import("@/pages/AuthCallbackPage"));
const ResetPasswordPage = lazy(() => import("@/pages/ResetPasswordPage"));
const TournamentsPage = lazy(() => import("@/pages/TournamentsPage"));
const TournamentDetailPage = lazy(() => import("@/pages/TournamentDetailPage"));
const TeamsPage = lazy(() => import("@/pages/TeamsPage"));
const TeamProfilePage = lazy(() => import("@/pages/TeamProfilePage"));
const ClansPage = lazy(() => import("@/pages/ClansPage"));
const GamesPage = lazy(() => import("@/pages/GamesPage"));
const GameHubPage = lazy(() => import("@/pages/GameHubPage"));
const MediaPage = lazy(() => import("@/pages/MediaPage"));
const StorePage = lazy(() => import("@/pages/StorePage"));
const SponsorsPage = lazy(() => import("@/pages/SponsorsPage"));
const CommunityPage = lazy(() => import("@/pages/CommunityPage"));
const AdminDashboardPage = lazy(() => import("@/pages/AdminDashboardPage"));

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/login">{() => <LoginPage />}</Route>
      <Route path="/register">{() => <LoginPage initialMode="signup" />}</Route>
      <Route path="/auth/callback" component={AuthCallbackPage} />
      <Route path="/auth/reset" component={ResetPasswordPage} />
      <Route path="/tournaments" component={TournamentsPage} />
      <Route path="/tournaments/live" component={TournamentsPage} />
      <Route path="/games" component={GamesPage} />
      <Route path="/games/:slug" component={GameHubPage} />
      <Route path="/teams" component={TeamsPage} />
      <Route path="/teams/:id" component={TeamProfilePage} />
      <Route path="/clans/:slug" component={ClanProfilePage} />
      <Route path="/clans" component={ClansPage} />
      <Route path="/media" component={MediaPage} />
      <Route path="/arena" component={CommunityPage} />
      <Route path="/sponsors" component={SponsorsPage} />
      <Route path="/store" component={StorePage} />
      <Route path="/dashboard" component={PlayerDashboard} />
      <Route path="/dashboard/player" component={PlayerDashboard} />
      <Route path="/dashboard/team" component={TeamDashboard} />
      <Route path="/dashboard/clan" component={ClanDashboard} />
      <Route path="/tournaments/new" component={TournamentCreatePage} />
      <Route path="/tournaments/:id" component={TournamentDetailPage} />
      <Route path="/admin/disputes" component={AdminDisputesPage} />
      <Route path="/dashboard/admin" component={AdminDashboardPage} />
      <Route path="/profile" component={ProfilePage} />
      <Route path="/matches/:id" component={MatchRoomPage} />
      <Route path="/brackets/:id" component={BracketPage} />
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function PageFallback() {
  return <PublicLayout><div className="min-h-screen" aria-busy="true" data-page-loading="" /></PublicLayout>;
}

function App() {
  useReportReady();
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="dark">
        <SmoothScrollProvider>
          <TooltipProvider>
            <Toaster />
            <LocationRouter hook={useWipeLocation}>
              <ScrollToTop />
              <Suspense fallback={<PageFallback />}>
                <Router />
              </Suspense>
              <PageWipe />
              <MomentLayer />
              <PointerFx />
            </LocationRouter>
          </TooltipProvider>
        </SmoothScrollProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;

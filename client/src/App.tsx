import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import SmoothScrollProvider from "@/components/SmoothScrollProvider";
import NotFound from "@/pages/NotFound";
import BracketPage from "@/pages/BracketPage";
import ClanDashboard from "@/pages/ClanDashboard";
import ClanProfilePage from "@/pages/ClanProfilePage";
import Home from "@/pages/Home";
import MatchRoomPage from "@/pages/MatchRoomPage";
import PlayerDashboard from "@/pages/PlayerDashboard";
import ProfilePage from "@/pages/ProfilePage";
import TeamDashboard from "@/pages/TeamDashboard";
import TournamentCreatePage from "@/pages/TournamentCreatePage";
import AdminDisputesPage from "@/pages/AdminDisputesPage";
import LoginPage from "@/pages/LoginPage";
import AuthCallbackPage from "@/pages/AuthCallbackPage";
import ResetPasswordPage from "@/pages/ResetPasswordPage";
import TournamentsPage from "@/pages/TournamentsPage";
import TournamentDetailPage from "@/pages/TournamentDetailPage";
import TeamsPage from "@/pages/TeamsPage";
import TeamProfilePage from "@/pages/TeamProfilePage";
import ClansPage from "@/pages/ClansPage";
import GamesPage from "@/pages/GamesPage";
import GameHubPage from "@/pages/GameHubPage";
import MediaPage from "@/pages/MediaPage";
import StorePage from "@/pages/StorePage";
import SponsorsPage from "@/pages/SponsorsPage";
import CommunityPage from "@/pages/CommunityPage";
import AdminDashboardPage from "@/pages/AdminDashboardPage";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";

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

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="dark">
        <SmoothScrollProvider>
          <TooltipProvider>
            <Toaster />
            <Router />
          </TooltipProvider>
        </SmoothScrollProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;

import { Switch, Route, Router as WouterRouter, Redirect, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/lib/auth-context";
import { SettingsProvider, useSettings } from "@/lib/settings-context";
import NotFound from "@/pages/not-found";
import LoginPage from "@/pages/login";
import MaintenancePage from "@/pages/maintenance";
import DevModePage from "@/pages/devmode";
import { useEffect } from "react";
import DashboardPage from "@/pages/admin/dashboard";
import ProductsPage from "@/pages/admin/products";
import OrdersPage from "@/pages/admin/orders";
import UsersPage from "@/pages/admin/users";
import AuditPage from "@/pages/admin/audit";
import VideosAdminPage from "@/pages/admin/videos";
import CategoriesAdminPage from "@/pages/admin/categories";
import StripeAdminPage from "@/pages/admin/stripe";
import AdminSettingsPage from "@/pages/admin/settings";
import AdminMessagesPage from "@/pages/admin/messages";
import AdminErrorsPage from "@/pages/admin/errors";
import AdminHomepagePage from "@/pages/admin/homepage";
import AdminProfilePage from "@/pages/admin/profile";
import CheckoutSuccessPage from "@/pages/checkout-success";
import CheckoutCancelPage from "@/pages/checkout-cancel";
import HomePage from "@/pages/store/home";
import CatalogPage from "@/pages/store/catalog";
import ProductDetailPage from "@/pages/store/product-detail";
import AboutPage from "@/pages/store/about";
import ContactPage from "@/pages/store/contact";
import VideosPage from "@/pages/store/videos";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

/** Roles allowed to access the admin panel. "viewer" is intentionally excluded. */
const ADMIN_ROLES = ['super_admin', 'admin', 'manager', 'operator'];

function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <div className="text-sm text-muted-foreground">Carregando...</div>
        </div>
      </div>
    );
  }

  // Not logged in → go to admin login page
  if (!user) {
    return <Redirect to="/login" />;
  }

  // Logged in but without admin access (e.g. viewer) → back to store
  if (!ADMIN_ROLES.includes(user.role)) {
    return <Redirect to="/videos" />;
  }

  return <Component />;
}

/** Guards public store routes when maintenance/dev mode is active. */
function MaintenanceGuard({ children }: { children: React.ReactNode }) {
  const { settings, isLoaded } = useSettings();
  const [location] = useLocation();

  const bypassToken = settings['site.maintenance_bypass_token'];

  // site_status is the new unified key; fall back to legacy maintenance_mode
  const siteStatus = settings['site.site_status'] && settings['site.site_status'] !== 'online'
    ? settings['site.site_status']
    : settings['site.maintenance_mode'] === 'true'
      ? 'maintenance'
      : 'online';

  const isMaintenanceOn = siteStatus === 'maintenance';
  const isDevModeOn     = siteStatus === 'development';

  useEffect(() => {
    if (!bypassToken) return;
    const params = new URLSearchParams(window.location.search);
    const urlToken = params.get('preview');
    if (urlToken && urlToken === bypassToken) {
      sessionStorage.setItem('ih_maintenance_bypass', urlToken);
    }
  }, [bypassToken]);

  if (!isLoaded) return null;
  if (!isMaintenanceOn && !isDevModeOn) return <>{children}</>;

  const isExempt = location.startsWith('/admin') || location === '/login';
  if (isExempt) return <>{children}</>;

  if (isMaintenanceOn) {
    const stored = sessionStorage.getItem('ih_maintenance_bypass');
    if (bypassToken && stored === bypassToken) return <>{children}</>;
    return <MaintenancePage />;
  }

  return <DevModePage />;
}

function Router() {
  return (
    <MaintenanceGuard>
    <Switch>
      {/* Public store */}
      <Route path="/" component={HomePage} />
      <Route path="/produtos" component={CatalogPage} />
      <Route path="/produtos/:id" component={(props) => <ProductDetailPage params={props.params as { id: string }} />} />
      <Route path="/sobre" component={AboutPage} />
      <Route path="/contato" component={ContactPage} />
      <Route path="/videos" component={VideosPage} />

      {/* Auth */}
      <Route path="/login" component={LoginPage} />

      {/* Admin (protected) */}
      <Route path="/admin" component={() => <ProtectedRoute component={DashboardPage} />} />
      <Route path="/admin/products" component={() => <ProtectedRoute component={ProductsPage} />} />
      <Route path="/admin/orders" component={() => <ProtectedRoute component={OrdersPage} />} />
      <Route path="/admin/users"   component={() => <ProtectedRoute component={UsersPage} />} />
      <Route path="/admin/audit"   component={() => <ProtectedRoute component={AuditPage} />} />
      <Route path="/admin/videos"      component={() => <ProtectedRoute component={VideosAdminPage} />} />
      <Route path="/admin/categories"  component={() => <ProtectedRoute component={CategoriesAdminPage} />} />
      <Route path="/admin/stripe"      component={() => <ProtectedRoute component={StripeAdminPage} />} />
      <Route path="/admin/settings"   component={() => <ProtectedRoute component={AdminSettingsPage} />} />
      <Route path="/admin/messages"   component={() => <ProtectedRoute component={AdminMessagesPage} />} />
      <Route path="/admin/errors"     component={() => <ProtectedRoute component={AdminErrorsPage} />} />
      <Route path="/admin/homepage"   component={() => <ProtectedRoute component={AdminHomepagePage} />} />
      <Route path="/admin/profile"    component={() => <ProtectedRoute component={AdminProfilePage} />} />
      <Route path="/pagamento/sucesso"  component={CheckoutSuccessPage} />
      <Route path="/pagamento/cancelado" component={CheckoutCancelPage} />

      <Route component={NotFound} />
    </Switch>
    </MaintenanceGuard>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AuthProvider>
          <SettingsProvider>
            <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
              <Router />
            </WouterRouter>
            <Toaster />
          </SettingsProvider>
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;

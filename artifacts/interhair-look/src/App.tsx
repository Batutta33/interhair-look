import { Switch, Route, Router as WouterRouter, Redirect, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/lib/auth-context";
import { SettingsProvider, useSettings } from "@/lib/settings-context";
import { settingsApi } from "@/lib/api";
import { lazy, Suspense, useEffect, useState } from "react";

const NotFound = lazy(() => import("@/pages/not-found"));
const LoginPage = lazy(() => import("@/pages/login"));
const ResetPasswordPage = lazy(() => import("@/pages/reset-password"));
const MaintenancePage = lazy(() => import("@/pages/maintenance"));
const DevModePage = lazy(() => import("@/pages/devmode"));
const DashboardPage = lazy(() => import("@/pages/admin/dashboard"));
const ProductsPage = lazy(() => import("@/pages/admin/products"));
const OrdersPage = lazy(() => import("@/pages/admin/orders"));
const UsersPage = lazy(() => import("@/pages/admin/users"));
const AuditPage = lazy(() => import("@/pages/admin/audit"));
const VideosAdminPage = lazy(() => import("@/pages/admin/videos"));
const CategoriesAdminPage = lazy(() => import("@/pages/admin/categories"));
const StripeAdminPage = lazy(() => import("@/pages/admin/stripe"));
const AdminSettingsPage = lazy(() => import("@/pages/admin/settings"));
const AdminMessagesPage = lazy(() => import("@/pages/admin/messages"));
const AdminErrorsPage = lazy(() => import("@/pages/admin/errors"));
const AdminHomepagePage = lazy(() => import("@/pages/admin/homepage"));
const AdminProfilePage = lazy(() => import("@/pages/admin/profile"));
const CheckoutSuccessPage = lazy(() => import("@/pages/checkout-success"));
const CheckoutCancelPage = lazy(() => import("@/pages/checkout-cancel"));
const HomePage = lazy(() => import("@/pages/store/home"));
const CatalogPage = lazy(() => import("@/pages/store/catalog"));
const ProductDetailPage = lazy(() => import("@/pages/store/product-detail"));
const AboutPage = lazy(() => import("@/pages/store/about"));
const ContactPage = lazy(() => import("@/pages/store/contact"));
const VideosPage = lazy(() => import("@/pages/store/videos"));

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

function RouteLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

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

  if (!user) {
    return <Redirect to="/login" />;
  }

  if (!ADMIN_ROLES.includes(user.role)) {
    return <Redirect to="/videos" />;
  }

  return <Component />;
}

/** Guards public store routes when maintenance/dev mode is active. */
function MaintenanceGuard({ children }: { children: React.ReactNode }) {
  const { settings, isLoaded } = useSettings();
  const [location] = useLocation();
  const [bypassGranted, setBypassGranted] = useState(false);
  const [isBypassChecking, setIsBypassChecking] = useState(false);

  const siteStatus = settings['site.site_status'] && settings['site.site_status'] !== 'online'
    ? settings['site.site_status']
    : settings['site.maintenance_mode'] === 'true'
      ? 'maintenance'
      : 'online';

  const isMaintenanceOn = siteStatus === 'maintenance';
  const isDevModeOn = siteStatus === 'development';

  useEffect(() => {
    if (!isLoaded || !isMaintenanceOn) {
      setBypassGranted(false);
      setIsBypassChecking(false);
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const urlToken = params.get('preview');
    const storedToken = sessionStorage.getItem('ih_maintenance_bypass_token');
    const candidate = urlToken ?? storedToken;

    if (!candidate) {
      setBypassGranted(false);
      setIsBypassChecking(false);
      return;
    }

    let active = true;
    setIsBypassChecking(true);

    void settingsApi.verifyBypass(candidate)
      .then((data) => {
        if (!active) return;

        const valid = data.valid === true;
        setBypassGranted(valid);

        if (valid) {
          sessionStorage.setItem('ih_maintenance_bypass_token', candidate);
        } else {
          sessionStorage.removeItem('ih_maintenance_bypass_token');
        }
      })
      .catch(() => {
        if (!active) return;
        setBypassGranted(false);
      })
      .finally(() => {
        if (!active) return;
        setIsBypassChecking(false);
      });

    return () => {
      active = false;
    };
  }, [isLoaded, isMaintenanceOn, location]);

  if (!isLoaded) return null;
  if (!isMaintenanceOn && !isDevModeOn) return <>{children}</>;

  const isExempt = location.startsWith('/admin') || location === '/login' || location === '/reset-password';
  if (isExempt) return <>{children}</>;

  if (isMaintenanceOn) {
    if (isBypassChecking) return null;
    if (bypassGranted) return <>{children}</>;
    return <MaintenancePage />;
  }

  return <DevModePage />;
}

function Router() {
  return (
    <MaintenanceGuard>
      <Suspense fallback={<RouteLoader />}>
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
          <Route path="/reset-password" component={ResetPasswordPage} />

          {/* Admin (protected) */}
          <Route path="/admin" component={() => <ProtectedRoute component={DashboardPage} />} />
          <Route path="/admin/products" component={() => <ProtectedRoute component={ProductsPage} />} />
          <Route path="/admin/orders" component={() => <ProtectedRoute component={OrdersPage} />} />
          <Route path="/admin/users" component={() => <ProtectedRoute component={UsersPage} />} />
          <Route path="/admin/audit" component={() => <ProtectedRoute component={AuditPage} />} />
          <Route path="/admin/videos" component={() => <ProtectedRoute component={VideosAdminPage} />} />
          <Route path="/admin/categories" component={() => <ProtectedRoute component={CategoriesAdminPage} />} />
          <Route path="/admin/stripe" component={() => <ProtectedRoute component={StripeAdminPage} />} />
          <Route path="/admin/settings" component={() => <ProtectedRoute component={AdminSettingsPage} />} />
          <Route path="/admin/messages" component={() => <ProtectedRoute component={AdminMessagesPage} />} />
          <Route path="/admin/errors" component={() => <ProtectedRoute component={AdminErrorsPage} />} />
          <Route path="/admin/homepage" component={() => <ProtectedRoute component={AdminHomepagePage} />} />
          <Route path="/admin/profile" component={() => <ProtectedRoute component={AdminProfilePage} />} />
          <Route path="/pagamento/sucesso" component={CheckoutSuccessPage} />
          <Route path="/pagamento/cancelado" component={CheckoutCancelPage} />

          <Route component={NotFound} />
        </Switch>
      </Suspense>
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

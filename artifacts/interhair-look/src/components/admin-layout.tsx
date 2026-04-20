import { ReactNode, useState, useEffect } from 'react';
import { Link, useLocation } from 'wouter';
import { useAuth } from '@/lib/auth-context';
import { contactApi, errorsApi } from '@/lib/api';

interface NavItem {
  path: string;
  label: string;
  icon: string;
  permission?: string;
  badge?: number;
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const { user, logout, hasPermission } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [errorCount, setErrorCount]   = useState(0);

  // Poll unread messages + error count every 30s
  useEffect(() => {
    const fetchCounts = async () => {
      try {
        const { count } = await contactApi.unreadCount();
        setUnreadCount(count);
      } catch { /* silent */ }
      try {
        const { count } = await errorsApi.count();
        setErrorCount(count);
      } catch { /* silent */ }
    };
    fetchCounts();
    const interval = setInterval(fetchCounts, 30_000);
    return () => clearInterval(interval);
  }, []);

  const navItems: NavItem[] = [
    { path: '/admin',           label: 'Dashboard',      icon: '◈' },
    { path: '/admin/homepage',  label: 'Página Inicial', icon: '⌂', permission: 'settings:manage' },
    { path: '/admin/products',  label: 'Produtos',       icon: '◆', permission: 'products:view' },
    { path: '/admin/categories',label: 'Categorias',     icon: '◇', permission: 'products:view' },
    { path: '/admin/videos',    label: 'Vídeos',         icon: '▶', permission: 'products:view' },
    { path: '/admin/orders',    label: 'Pedidos',        icon: '◉', permission: 'orders:view' },
    { path: '/admin/messages',  label: 'Mensagens',      icon: '📬', badge: unreadCount > 0 ? unreadCount : undefined },
    { path: '/admin/users',     label: 'Usuários',       icon: '◍', permission: 'users:view' },
    { path: '/admin/audit',     label: 'Auditoria',      icon: '◬', permission: 'reports:view' },
    { path: '/admin/errors',    label: 'Erros',          icon: '🐛', badge: errorCount > 0 ? errorCount : undefined, permission: 'settings:manage' },
    { path: '/admin/stripe',    label: 'Stripe',         icon: '⬡', permission: 'settings:manage' },
    { path: '/admin/settings',  label: 'Configurações',  icon: '⚙', permission: 'settings:manage' },
  ];

  const visibleNavItems = navItems.filter(item =>
    !item.permission || hasPermission(item.permission)
  );

  return (
    <div className="flex h-screen bg-background">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-20 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed lg:static inset-y-0 left-0 z-30 w-64 flex flex-col
        bg-sidebar text-sidebar-foreground border-r border-sidebar-border
        transition-transform duration-200
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        {/* Logo */}
        <div className="flex items-center gap-3 px-5 py-3 border-b border-sidebar-border">
          <img
            src={`${import.meta.env.BASE_URL?.replace(/\/$/, '')}/images/logo.png`}
            alt="Interhair Look"
            className="h-12 w-12 object-contain"
          />
          <div>
            <div className="font-bold text-sm tracking-wide text-sidebar-foreground">Interhair Look</div>
            <div className="text-xs text-sidebar-foreground/60">Painel Admin</div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {visibleNavItems.map(item => {
            const isActive = location === item.path ||
              (item.path !== '/admin' && location.startsWith(item.path));
            return (
              <Link
                key={item.path}
                href={item.path}
                className={`
                  flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors
                  ${isActive
                    ? 'gold-gradient text-white shadow-sm'
                    : 'text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                  }
                `}
                onClick={() => setSidebarOpen(false)}
              >
                <span className="text-base">{item.icon}</span>
                <span className="flex-1">{item.label}</span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className={`text-xs font-bold px-1.5 py-0.5 rounded-full ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : item.path === '/admin/errors'
                        ? 'bg-red-500 text-white'
                        : 'bg-blue-500 text-white'
                  }`}>
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* User info */}
        <div className="px-3 py-3 border-t border-sidebar-border space-y-1">
          <Link
            href="/admin/profile"
            className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-sidebar-accent transition-colors group"
          >
            <div className="w-8 h-8 rounded-full gold-gradient flex items-center justify-center text-xs font-bold text-white shrink-0">
              {user?.fullName?.charAt(0).toUpperCase() ?? 'U'}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium truncate text-sidebar-foreground">{user?.fullName}</div>
              <div className="text-xs text-sidebar-foreground/60 truncate">{user?.roleLabel}</div>
            </div>
          </Link>
          <button
            onClick={logout}
            className="w-full text-left px-3 py-1.5 text-xs text-sidebar-foreground/50 hover:text-sidebar-foreground hover:bg-sidebar-accent rounded-lg transition-colors"
          >
            Sair da conta
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar (mobile) */}
        <header className="lg:hidden flex items-center gap-3 px-4 py-3 border-b border-border bg-card">
          <button
            onClick={() => setSidebarOpen(true)}
            className="text-muted-foreground hover:text-foreground relative"
          >
            ☰
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-blue-500 rounded-full" />
            )}
          </button>
          <span className="font-semibold text-sm">Interhair Look</span>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}

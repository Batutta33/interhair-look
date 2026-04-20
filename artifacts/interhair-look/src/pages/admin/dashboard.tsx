import { useEffect, useState, useCallback } from 'react';
import AdminLayout from '@/components/admin-layout';
import { api, DashboardMetrics } from '@/lib/api';

function MetricCard({ label, value, sub, color }: { label: string; value: string | number; sub?: string; color?: string }) {
  return (
    <div className="bg-card border border-card-border rounded-xl p-5 shadow-sm">
      <div className="text-sm text-muted-foreground font-medium mb-1">{label}</div>
      <div className={`text-2xl font-bold ${color ?? 'text-foreground'}`}>{value}</div>
      {sub && <div className="text-xs text-muted-foreground mt-1">{sub}</div>}
    </div>
  );
}

function RevenueBarChart({ data }: { data: { month: string; revenue: number; orders: number }[] }) {
  if (data.length === 0) {
    return <p className="text-muted-foreground text-sm">Nenhum dado de receita disponível ainda.</p>;
  }

  const maxRevenue = Math.max(...data.map(d => d.revenue), 1);

  const formatMonth = (m: string) => {
    const [year, month] = m.split('-');
    const names = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    return `${names[parseInt(month) - 1]}/${year.slice(2)}`;
  };

  const formatBRL = (n: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(n);

  return (
    <div className="space-y-2">
      {data.map(d => {
        const pct = Math.round((d.revenue / maxRevenue) * 100);
        return (
          <div key={d.month} className="group">
            <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
              <span className="font-medium">{formatMonth(d.month)}</span>
              <span className="font-semibold text-foreground">{formatBRL(d.revenue)}</span>
            </div>
            <div className="h-6 bg-muted rounded-md overflow-hidden relative">
              <div
                className="h-full gold-gradient rounded-md transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
              <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                {d.orders} pedido{d.orders !== 1 ? 's' : ''}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pendente',
  confirmed: 'Confirmado',
  processing: 'Em processamento',
  shipped: 'Enviado',
  delivered: 'Entregue',
  cancelled: 'Cancelado',
  refunded: 'Reembolsado',
};

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
  confirmed: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  processing: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300',
  shipped: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-300',
  delivered: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
  cancelled: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
  refunded: 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300',
};

export default function DashboardPage() {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    setError('');
    try {
      const data = await api.admin.dashboard();
      setMetrics(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar métricas');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <AdminLayout>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold" style={{ fontFamily: 'var(--app-font-serif)' }}>Dashboard</h1>
            <p className="text-muted-foreground text-sm">Visão geral do negócio</p>
          </div>
          <button
            onClick={() => load(true)}
            disabled={refreshing}
            className="flex items-center gap-2 px-3 py-2 border border-border rounded-lg text-sm hover:bg-accent transition-colors disabled:opacity-50"
          >
            <svg
              className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`}
              fill="none" viewBox="0 0 24 24" stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            {refreshing ? 'Atualizando...' : 'Atualizar'}
          </button>
        </div>

        {error && (
          <div className="bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-lg p-4">
            {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="bg-card border border-card-border rounded-xl p-5 h-24 animate-pulse" />
              ))}
            </div>
            <div className="grid lg:grid-cols-3 gap-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="bg-card border border-card-border rounded-xl p-5 h-48 animate-pulse" />
              ))}
            </div>
          </div>
        ) : metrics ? (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <MetricCard
                label="Receita Total"
                value={formatCurrency(metrics.totalRevenue)}
                sub="Pedidos confirmados/entregues"
                color="text-gold"
              />
              <MetricCard
                label="Total de Pedidos"
                value={metrics.totalOrders}
                sub={`${metrics.pendingOrders} pendente${metrics.pendingOrders !== 1 ? 's' : ''}`}
              />
              <MetricCard
                label="Produtos Ativos"
                value={metrics.activeProducts}
                sub={`de ${metrics.totalProducts} total`}
              />
              <MetricCard
                label="Usuários Admin"
                value={metrics.totalUsers}
                sub={metrics.lowStockCount > 0 ? `⚠ ${metrics.lowStockCount} em baixo estoque` : '✓ Sem alertas'}
                color={metrics.lowStockCount > 0 ? 'text-destructive' : 'text-green-600 dark:text-green-400'}
              />
            </div>

            <div className="grid lg:grid-cols-3 gap-4">
              {/* Orders by status */}
              <div className="bg-card border border-card-border rounded-xl p-5 shadow-sm">
                <h2 className="font-semibold mb-4 text-sm">Pedidos por Status</h2>
                <div className="space-y-2">
                  {metrics.countByStatus.length === 0 ? (
                    <p className="text-muted-foreground text-sm">Nenhum pedido ainda.</p>
                  ) : (
                    metrics.countByStatus.map(item => (
                      <div key={item.status} className="flex items-center justify-between">
                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${STATUS_COLORS[item.status] ?? 'bg-muted text-muted-foreground'}`}>
                          {STATUS_LABELS[item.status] ?? item.status}
                        </span>
                        <span className="text-sm font-semibold">{item.count}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Top products */}
              <div className="bg-card border border-card-border rounded-xl p-5 shadow-sm">
                <h2 className="font-semibold mb-4 text-sm">Produtos Mais Vendidos</h2>
                <div className="space-y-3">
                  {metrics.topProducts.length === 0 ? (
                    <p className="text-muted-foreground text-sm">Nenhuma venda ainda.</p>
                  ) : (
                    metrics.topProducts.map((p, i) => (
                      <div key={p.productId} className="flex items-center gap-3">
                        <span className="w-5 h-5 rounded-full gold-gradient flex items-center justify-center text-xs font-bold text-white flex-shrink-0">
                          {i + 1}
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium truncate">{p.productName}</div>
                          <div className="text-xs text-muted-foreground">{p.totalSold} unidades</div>
                        </div>
                        <div className="text-sm font-semibold text-gold whitespace-nowrap">
                          {formatCurrency(p.totalRevenue)}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Revenue by month chart */}
              <div className="bg-card border border-card-border rounded-xl p-5 shadow-sm">
                <h2 className="font-semibold mb-4 text-sm">Receita por Mês (6 meses)</h2>
                <RevenueBarChart data={metrics.revenueByMonth} />
              </div>
            </div>
          </>
        ) : null}
      </div>
    </AdminLayout>
  );
}

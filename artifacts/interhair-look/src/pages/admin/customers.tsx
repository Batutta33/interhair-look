import { useEffect, useState } from 'react';
import AdminLayout from '@/components/admin-layout';
import { api } from '@/lib/api';

interface Customer {
  email: string;
  name: string;
  phone: string | null;
  totalOrders: number;
  totalSpent: number;
  lastOrderAt: string;
}

function formatBRL(n: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n);
}

function formatDate(str: string) {
  return new Date(str).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    api.admin.customers({ limit: 100 })
      .then(res => setCustomers(res.data as Customer[]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = customers.filter(c =>
    !search ||
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <AdminLayout>
      <div className="max-w-6xl mx-auto space-y-5">
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: 'var(--app-font-serif)' }}>Clientes</h1>
          <p className="text-muted-foreground text-sm">{customers.length} clientes cadastrados</p>
        </div>

        <input
          type="search"
          placeholder="Buscar por nome ou e-mail..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="px-3 py-2 border border-input rounded-lg bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring w-full max-w-xs"
        />

        <div className="bg-card border border-card-border rounded-xl overflow-hidden shadow-sm">
          {loading ? (
            <div className="p-8 text-center text-muted-foreground text-sm">Carregando...</div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground text-sm">
              {customers.length === 0 ? 'Nenhum cliente ainda.' : 'Nenhum resultado para a busca.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/50">
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Cliente</th>
                    <th className="text-center px-4 py-3 font-medium text-muted-foreground">Pedidos</th>
                    <th className="text-right px-4 py-3 font-medium text-muted-foreground">Total gasto</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Último pedido</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(c => (
                    <tr key={c.email} className="border-b border-border hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full green-gradient flex items-center justify-center text-xs font-bold text-white">
                            {c.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-medium">{c.name}</div>
                            <div className="text-xs text-muted-foreground">{c.email}</div>
                            {c.phone && <div className="text-xs text-muted-foreground">{c.phone}</div>}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center font-medium">{c.totalOrders}</td>
                      <td className="px-4 py-3 text-right font-semibold text-gold">{formatBRL(c.totalSpent)}</td>
                      <td className="px-4 py-3 text-muted-foreground">{formatDate(c.lastOrderAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}

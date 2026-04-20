import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import AdminLayout from '@/components/admin-layout';
import { api, AuditLog } from '@/lib/api';

const ACTION_LABELS: Record<string, string> = {
  created: 'Criado',
  updated: 'Atualizado',
  deleted: 'Excluído',
  activated: 'Ativado',
  deactivated: 'Desativado',
  login_ok: 'Login realizado',
  login_failed: 'Login falhou',
  uploaded: 'Upload',
};

const RESOURCE_LABELS: Record<string, string> = {
  product: 'Produto',
  user: 'Usuário',
  order: 'Pedido',
  video: 'Vídeo',
  upload: 'Upload',
  auth: 'Autenticação',
};

const ACTION_COLORS: Record<string, string> = {
  created:     'bg-emerald-100 text-emerald-800',
  updated:     'bg-blue-100 text-blue-800',
  deleted:     'bg-red-100 text-red-800',
  activated:   'bg-green-100 text-green-800',
  deactivated: 'bg-amber-100 text-amber-800',
  login_ok:    'bg-purple-100 text-purple-800',
  login_failed:'bg-red-100 text-red-800',
  uploaded:    'bg-cyan-100 text-cyan-800',
};

const PAGE_SIZE = 25;

export default function AuditPage() {
  const [resource, setResource] = useState('');
  const [action, setAction]     = useState('');
  const [page, setPage]         = useState(0);

  const { data, isLoading, error } = useQuery({
    queryKey: ['audit', resource, action, page],
    queryFn:  () => api.audit.list({ resource: resource || undefined, action: action || undefined, limit: PAGE_SIZE, offset: page * PAGE_SIZE }),
  });

  const logs  = data?.data ?? [];
  const total = data?.total ?? 0;
  const pages = Math.ceil(total / PAGE_SIZE);

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Auditoria</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Registro de todas as ações realizadas no sistema
            </p>
          </div>
          {total > 0 && (
            <span className="text-sm text-muted-foreground">
              {total} registro{total !== 1 ? 's' : ''}
            </span>
          )}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-3">
          <select
            value={resource}
            onChange={e => { setResource(e.target.value); setPage(0); }}
            className="border border-border rounded-lg px-3 py-2 text-sm bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="">Todos os recursos</option>
            {Object.entries(RESOURCE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>

          <select
            value={action}
            onChange={e => { setAction(e.target.value); setPage(0); }}
            className="border border-border rounded-lg px-3 py-2 text-sm bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="">Todas as ações</option>
            {Object.entries(ACTION_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </div>

        {/* Table */}
        <div className="border border-border rounded-xl overflow-hidden bg-card shadow-sm">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : error ? (
            <div className="text-center py-16 text-destructive text-sm">
              Erro ao carregar registros de auditoria.
            </div>
          ) : logs.length === 0 ? (
            <div className="text-center py-16">
              <div className="text-4xl mb-3">📋</div>
              <p className="text-muted-foreground text-sm">Nenhum registro encontrado.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/50">
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Data/Hora</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Ação</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Recurso</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Usuário</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Detalhes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {logs.map((log: AuditLog) => (
                    <tr key={log.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 whitespace-nowrap text-muted-foreground font-mono text-xs">
                        {new Date(log.createdAt).toLocaleString('pt-BR')}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${ACTION_COLORS[log.action] ?? 'bg-muted text-muted-foreground'}`}>
                          {log.actionLabel ?? ACTION_LABELS[log.action] ?? log.action}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-foreground">
                          {log.resourceLabel ?? RESOURCE_LABELS[log.resource] ?? log.resource}
                        </div>
                        {log.resourceId && (
                          <div className="text-xs text-muted-foreground font-mono truncate max-w-[120px]">
                            {log.resourceId}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {log.userName ? (
                          <div>
                            <div className="font-medium text-foreground">{log.userName}</div>
                            <div className="text-xs text-muted-foreground">{log.userEmail}</div>
                          </div>
                        ) : (
                          <span className="text-muted-foreground italic text-xs">Sistema</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {Object.keys(log.meta ?? {}).length > 0 ? (
                          <code className="text-xs bg-muted px-2 py-0.5 rounded font-mono text-muted-foreground">
                            {JSON.stringify(log.meta)}
                          </code>
                        ) : (
                          <span className="text-muted-foreground text-xs">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Pagination */}
        {pages > 1 && (
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Página {page + 1} de {pages} · {total} registros
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setPage(p => Math.max(0, p - 1))}
                disabled={page === 0}
                className="px-3 py-1.5 text-sm border border-border rounded-lg disabled:opacity-40 hover:bg-muted transition-colors"
              >
                Anterior
              </button>
              <button
                onClick={() => setPage(p => Math.min(pages - 1, p + 1))}
                disabled={page >= pages - 1}
                className="px-3 py-1.5 text-sm border border-border rounded-lg disabled:opacity-40 hover:bg-muted transition-colors"
              >
                Próxima
              </button>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}

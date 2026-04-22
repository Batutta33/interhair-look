import { useState, useEffect, useCallback, useRef } from 'react';
import AdminLayout from '@/components/admin-layout';
import { errorsApi, SystemError, ErrorStats } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';

/* ─── Constants ─────────────────────────────────────────────────────────────── */

const LEVEL_CONFIG: Record<string, { label: string; color: string; bg: string; dot: string; icon: string }> = {
  critical: { label: 'CRÍTICO', color: 'text-red-700',    bg: 'bg-red-50 border-red-300',    dot: 'bg-red-600',    icon: '💀' },
  error:    { label: 'ERRO',    color: 'text-orange-700', bg: 'bg-orange-50 border-orange-300', dot: 'bg-orange-500', icon: '🔴' },
  warning:  { label: 'AVISO',  color: 'text-amber-700',  bg: 'bg-amber-50 border-amber-300',  dot: 'bg-amber-500',  icon: '🟡' },
  info:     { label: 'INFO',   color: 'text-blue-700',   bg: 'bg-blue-50 border-blue-300',    dot: 'bg-blue-500',   icon: '🔵' },
};

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1)   return 'agora mesmo';
  if (m < 60)  return `há ${m}min`;
  const h = Math.floor(m / 60);
  if (h < 24)  return `há ${h}h`;
  const d = Math.floor(h / 24);
  if (d < 7)   return `há ${d}d`;
  return new Date(dateStr).toLocaleDateString('pt-BR');
}

function fullDate(dateStr: string): string {
  return new Date(dateStr).toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
}

/* ─── Stats Cards ────────────────────────────────────────────────────────────── */
function StatsBar({ stats, loading }: { stats: ErrorStats | null; loading: boolean }) {
  const cards = [
    { key: 'critical', label: 'Crítico',  color: 'border-l-red-600',    textColor: 'text-red-600',    bg: 'bg-red-50' },
    { key: 'error',    label: 'Erros',    color: 'border-l-orange-500', textColor: 'text-orange-600', bg: 'bg-orange-50' },
    { key: 'warning',  label: 'Avisos',   color: 'border-l-amber-500',  textColor: 'text-amber-600',  bg: 'bg-amber-50' },
    { key: 'info',     label: 'Info',     color: 'border-l-blue-500',   textColor: 'text-blue-600',   bg: 'bg-blue-50' },
    { key: 'new_24h',  label: 'Últimas 24h', color: 'border-l-primary', textColor: 'text-primary',    bg: 'bg-primary/5' },
    { key: 'total',    label: 'Total',    color: 'border-l-muted-foreground', textColor: 'text-foreground', bg: 'bg-muted/30' },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
      {cards.map(c => (
        <div key={c.key} className={`${c.bg} border border-border border-l-4 ${c.color} rounded-xl p-4`}>
          <p className="text-xs text-muted-foreground mb-1">{c.label}</p>
          <p className={`text-2xl font-bold ${c.textColor}`}>
            {loading ? <span className="opacity-30">—</span> : (stats?.[c.key as keyof ErrorStats] ?? 0)}
          </p>
        </div>
      ))}
    </div>
  );
}

/* ─── Level Badge ────────────────────────────────────────────────────────────── */
function LevelBadge({ level }: { level: string }) {
  const cfg = LEVEL_CONFIG[level] ?? LEVEL_CONFIG.info;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold border ${cfg.bg} ${cfg.color}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

/* ─── Error Detail Panel ─────────────────────────────────────────────────────── */
function ErrorDetail({
  error, onClose, onDelete,
}: {
  error: SystemError;
  onClose: () => void;
  onDelete: (id: number) => void;
}) {
  const [full, setFull] = useState<SystemError | null>(null);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    setLoading(true);
    errorsApi.get(error.id).then(setFull).catch(() => setFull(error)).finally(() => setLoading(false));
  }, [error.id]);

  const data = full ?? error;
  const cfg  = LEVEL_CONFIG[data.level] ?? LEVEL_CONFIG.info;

  const del = async () => {
    if (!confirm('Excluir este registro de erro permanentemente?')) return;
    try {
      await errorsApi.delete(data.id);
      onDelete(data.id);
      toast({ title: 'Registro excluído.' });
    } catch {
      toast({ title: 'Erro ao excluir', variant: 'destructive' });
    }
  };

  const copy = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: 'Copiado para a área de transferência.' });
  };

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className={`shrink-0 px-5 py-4 border-b border-border flex items-start justify-between gap-3 ${cfg.bg}`}>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <LevelBadge level={data.level} />
            <span className="text-xs text-muted-foreground font-mono">#{data.id}</span>
            <span className="text-xs text-muted-foreground">{fullDate(data.created_at)}</span>
          </div>
          <p className="text-sm font-semibold text-foreground leading-snug break-all">{data.message}</p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button onClick={() => copy(data.message)} title="Copiar mensagem"
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-black/5 transition-colors">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
          </button>
          <button onClick={del} title="Excluir"
            className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/5 transition-colors">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
          <button onClick={onClose} title="Fechar"
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-black/5 transition-colors">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        {loading && (
          <div className="flex justify-center py-8">
            <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {/* Request Info */}
        <Section title="📡 Informações da Requisição">
          <InfoGrid rows={[
            { label: 'Origem',  value: data.source },
            { label: 'Método',  value: data.request_method || '—' },
            { label: 'URL',     value: data.request_uri    || '—', mono: true },
            { label: 'IP',      value: data.ip             || '—', mono: true },
            { label: 'Horário', value: fullDate(data.created_at) },
          ]} />
          {data.user_agent && (
            <div className="mt-3">
              <p className="text-xs text-muted-foreground mb-1">User-Agent</p>
              <p className="text-xs font-mono bg-muted rounded-lg px-3 py-2 break-all text-foreground">{data.user_agent}</p>
            </div>
          )}
        </Section>

        {/* Context */}
        {full?.context && Object.keys(full.context).length > 0 && (
          <Section title="🔍 Contexto">
            <div className="relative">
              <pre className="text-xs bg-muted rounded-xl p-4 overflow-x-auto leading-relaxed text-foreground whitespace-pre-wrap">
                {JSON.stringify(full.context, null, 2)}
              </pre>
              <button onClick={() => copy(JSON.stringify(full.context, null, 2))}
                className="absolute top-2 right-2 px-2 py-1 text-xs bg-background border border-border rounded-lg hover:bg-muted transition-colors">
                Copiar
              </button>
            </div>
          </Section>
        )}

        {/* Stack Trace */}
        {full?.stack_trace && (
          <Section title="🔎 Stack Trace">
            <div className="relative">
              <pre className="text-xs bg-[#0f172a] text-[#94a3b8] rounded-xl p-4 overflow-x-auto leading-relaxed whitespace-pre-wrap max-h-96 font-mono">
                {full.stack_trace}
              </pre>
              <button onClick={() => copy(full.stack_trace ?? '')}
                className="absolute top-2 right-2 px-2 py-1 text-xs bg-[#1e293b] text-white border border-white/10 rounded-lg hover:bg-[#334155] transition-colors">
                Copiar
              </button>
            </div>
          </Section>
        )}
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">{title}</h3>
      {children}
    </div>
  );
}

function InfoGrid({ rows }: { rows: { label: string; value: string; mono?: boolean }[] }) {
  return (
    <div className="divide-y divide-border rounded-xl border border-border overflow-hidden">
      {rows.map(r => (
        <div key={r.label} className="flex gap-3 px-3 py-2.5 text-sm bg-card">
          <span className="w-20 text-muted-foreground shrink-0">{r.label}</span>
          <span className={`flex-1 break-all ${r.mono ? 'font-mono text-xs' : ''}`}>{r.value}</span>
        </div>
      ))}
    </div>
  );
}

/* ─── Error Row ──────────────────────────────────────────────────────────────── */
function ErrorRow({
  err, selected, onClick,
}: {
  err: SystemError;
  selected: boolean;
  onClick: () => void;
}) {
  const cfg = LEVEL_CONFIG[err.level] ?? LEVEL_CONFIG.info;
  return (
    <tr
      onClick={onClick}
      className={`border-b border-border transition-colors cursor-pointer
        ${selected ? 'bg-primary/5 border-l-2 border-l-primary' : 'hover:bg-muted/40'}
        ${err.level === 'critical' ? 'bg-red-50/50' : ''}
        ${err.level === 'error' ? 'bg-orange-50/30' : ''}`}
    >
      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">{timeAgo(err.created_at)}</td>
      <td className="px-4 py-3 whitespace-nowrap"><LevelBadge level={err.level} /></td>
      <td className="px-4 py-3">
        <span className="inline-block px-2 py-0.5 rounded-md bg-muted text-xs font-mono text-foreground border border-border max-w-32 truncate">
          {err.source}
        </span>
      </td>
      <td className="px-4 py-3 text-sm text-foreground max-w-xs">
        <p className="truncate">{err.message}</p>
      </td>
      <td className="px-4 py-3 text-xs text-muted-foreground font-mono whitespace-nowrap hidden lg:table-cell">
        {err.request_method && <span className="mr-1">{err.request_method}</span>}
        {err.request_uri ? <span className="truncate inline-block max-w-40" title={err.request_uri}>{err.request_uri}</span> : '—'}
      </td>
    </tr>
  );
}

/* ─── Clear Modal ────────────────────────────────────────────────────────────── */
function ClearModal({ onConfirm, onClose }: { onConfirm: (level?: string) => void; onClose: () => void }) {
  const [choice, setChoice] = useState('all');
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-sm p-6 space-y-4">
        <h2 className="font-bold text-lg text-foreground">Limpar Logs</h2>
        <p className="text-sm text-muted-foreground">Selecione o que deseja remover:</p>
        <div className="space-y-2">
          {[
            { value: 'all',      label: 'Todos os registros' },
            { value: 'critical', label: 'Somente Críticos' },
            { value: 'error',    label: 'Somente Erros' },
            { value: 'warning',  label: 'Somente Avisos' },
            { value: 'info',     label: 'Somente Info' },
          ].map(o => (
            <label key={o.value} className="flex items-center gap-3 cursor-pointer p-2 rounded-lg hover:bg-muted/50">
              <input type="radio" name="choice" value={o.value} checked={choice === o.value}
                onChange={() => setChoice(o.value)} className="accent-primary" />
              <span className="text-sm">{o.label}</span>
            </label>
          ))}
        </div>
        <div className="flex gap-3 pt-2">
          <button onClick={onClose}
            className="flex-1 px-4 py-2 rounded-xl text-sm border border-border hover:bg-muted transition-colors">
            Cancelar
          </button>
          <button onClick={() => onConfirm(choice === 'all' ? undefined : choice)}
            className="flex-1 px-4 py-2 rounded-xl text-sm font-semibold bg-destructive text-white hover:opacity-90 transition-opacity">
            Limpar
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Main Page ──────────────────────────────────────────────────────────────── */
export default function AdminErrorsPage() {
  const [errors, setErrors]     = useState<SystemError[]>([]);
  const [stats, setStats]       = useState<ErrorStats | null>(null);
  const [meta, setMeta]         = useState({ page: 1, last_page: 1, total: 0 });
  const [loading, setLoading]   = useState(true);
  const [selected, setSelected] = useState<SystemError | null>(null);
  const [levelFilter, setLevelFilter] = useState('');
  const [search, setSearch]     = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage]         = useState(1);
  const [showClear, setShowClear] = useState(false);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const { toast } = useToast();

  // Debounce search
  useEffect(() => {
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => setDebouncedSearch(search), 350);
    return () => clearTimeout(searchTimer.current);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await errorsApi.list({ level: levelFilter || undefined, search: debouncedSearch || undefined, page });
      setErrors(res.data);
      setStats(res.stats);
      setMeta({ page: res.meta.page, last_page: res.meta.last_page, total: res.meta.total });
    } catch {
      toast({ title: 'Erro ao carregar logs', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [levelFilter, debouncedSearch, page]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [levelFilter, debouncedSearch]);

  const handleDelete = (id: number) => {
    setErrors(es => es.filter(e => e.id !== id));
    if (selected?.id === id) setSelected(null);
    setStats(s => s ? { ...s, total: s.total - 1 } : s);
  };

  const handleClear = async (level?: string) => {
    setShowClear(false);
    try {
      const res = await errorsApi.clear(level ? { level } : undefined) as { deleted: number };
      toast({ title: `${res.deleted} registro(s) removidos.` });
      setSelected(null);
      load();
    } catch {
      toast({ title: 'Erro ao limpar registros', variant: 'destructive' });
    }
  };

  const hasCritical = (stats?.critical ?? 0) > 0;
  const hasError    = (stats?.error ?? 0) > 0;

  return (
    <AdminLayout>
      <div className="flex flex-col h-[calc(100vh-7rem)] -m-4 md:-m-6 rounded-xl overflow-hidden border border-border">

        {/* ── Top Bar ── */}
        <div className="shrink-0 px-5 py-3 border-b border-border bg-card flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-bold text-foreground flex items-center gap-2">
              🐛 Logs do Sistema
              {(hasCritical || hasError) && (
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-red-500 text-white animate-pulse">
                  {(stats?.critical ?? 0) + (stats?.error ?? 0)} {hasCritical ? '🔴' : ''}
                </span>
              )}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={load}
              className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 px-2 py-1.5 rounded-lg hover:bg-muted transition-colors">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Atualizar
            </button>
            {meta.total > 0 && (
              <button onClick={() => setShowClear(true)}
                className="text-xs text-muted-foreground hover:text-destructive flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border hover:border-destructive transition-colors">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
                Limpar
              </button>
            )}
          </div>
        </div>

        {/* ── Stats ── */}
        <div className="shrink-0 px-5 py-4 border-b border-border bg-muted/20">
          <StatsBar stats={stats} loading={loading} />
        </div>

        <div className="flex flex-1 min-h-0">
          {/* ── Left: List ── */}
          <div className={`flex flex-col min-w-0 ${selected ? 'hidden lg:flex lg:w-[55%]' : 'flex flex-1'} border-r border-border`}>

            {/* Filter bar */}
            <div className="shrink-0 px-4 py-3 border-b border-border bg-card flex flex-wrap gap-2 items-center">
              {/* Level filter pills */}
              <div className="flex gap-1">
                {[
                  { value: '',         label: 'Todos' },
                  { value: 'critical', label: '💀 Crítico' },
                  { value: 'error',    label: '🔴 Erro' },
                  { value: 'warning',  label: '🟡 Aviso' },
                  { value: 'info',     label: '🔵 Info' },
                ].map(f => (
                  <button key={f.value} onClick={() => setLevelFilter(f.value)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap
                      ${levelFilter === f.value
                        ? 'bg-foreground text-background'
                        : 'text-muted-foreground hover:text-foreground hover:bg-muted'}`}>
                    {f.label}
                  </button>
                ))}
              </div>

              {/* Search */}
              <div className="flex-1 min-w-32 relative">
                <input
                  type="text"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Pesquisar mensagem ou origem…"
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 transition"
                />
                <svg className="absolute left-2.5 top-2 w-3.5 h-3.5 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                {search && (
                  <button onClick={() => setSearch('')}
                    className="absolute right-2 top-1.5 text-muted-foreground hover:text-foreground">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>

              <span className="text-xs text-muted-foreground ml-auto whitespace-nowrap">{meta.total} registros</span>
            </div>

            {/* Table */}
            <div className="flex-1 overflow-auto">
              {loading ? (
                <div className="flex items-center justify-center h-40">
                  <div className="w-7 h-7 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                </div>
              ) : errors.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-48 text-center px-6">
                  <p className="text-4xl mb-3">✅</p>
                  <p className="font-semibold text-foreground">Nenhum erro encontrado</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    {levelFilter || search ? 'Tente outros filtros.' : 'O sistema está operando normalmente.'}
                  </p>
                </div>
              ) : (
                <table className="w-full text-sm">
                  <thead className="sticky top-0 z-10">
                    <tr className="border-b border-border bg-muted/60 backdrop-blur-sm">
                      <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground">Horário</th>
                      <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground">Nível</th>
                      <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground">Origem</th>
                      <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground">Mensagem</th>
                      <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground hidden lg:table-cell">URL</th>
                    </tr>
                  </thead>
                  <tbody>
                    {errors.map(err => (
                      <ErrorRow key={err.id} err={err} selected={selected?.id === err.id} onClick={() => setSelected(err)} />
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Pagination */}
            {meta.last_page > 1 && (
              <div className="shrink-0 flex items-center justify-center gap-3 p-3 border-t border-border bg-card">
                <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1}
                  className="px-3 py-1.5 text-xs rounded-lg border border-border disabled:opacity-40 hover:bg-muted transition-colors">
                  ← Anterior
                </button>
                <span className="text-xs text-muted-foreground">{page} / {meta.last_page}</span>
                <button onClick={() => setPage(p => Math.min(meta.last_page, p + 1))} disabled={page >= meta.last_page}
                  className="px-3 py-1.5 text-xs rounded-lg border border-border disabled:opacity-40 hover:bg-muted transition-colors">
                  Próxima →
                </button>
              </div>
            )}
          </div>

          {/* ── Right: Detail ── */}
          <div className={`${selected ? 'flex flex-col flex-1' : 'hidden lg:flex'} min-w-0`}>
            {selected ? (
              <ErrorDetail
                error={selected}
                onClose={() => setSelected(null)}
                onDelete={handleDelete}
              />
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-center px-8 opacity-50">
                <p className="text-5xl mb-4">🔍</p>
                <p className="font-semibold text-foreground">Selecione um registro</p>
                <p className="text-sm text-muted-foreground mt-1">Clique em uma linha para ver todos os detalhes, contexto e stack trace.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Clear Modal */}
      {showClear && <ClearModal onConfirm={handleClear} onClose={() => setShowClear(false)} />}
    </AdminLayout>
  );
}

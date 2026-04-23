import { useState, useEffect, useCallback, useRef } from 'react';
import AdminLayout from '@/components/admin-layout';
import { contactApi, ContactMessage, ContactReply, settingsApi } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';

type StatusFilter = 'all' | 'unread' | 'read' | 'replied' | 'archived';

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; icon: string }> = {
  unread:   { label: 'Não lida',   color: 'text-blue-700',  bg: 'bg-blue-50 border-blue-200',  icon: '🔵' },
  read:     { label: 'Lida',       color: 'text-gray-600',  bg: 'bg-gray-50 border-gray-200',  icon: '⚪' },
  replied:  { label: 'Respondida', color: 'text-green-700', bg: 'bg-green-50 border-green-200', icon: '✅' },
  archived: { label: 'Arquivada',  color: 'text-amber-700', bg: 'bg-amber-50 border-amber-200', icon: '📦' },
};

const TABS: { key: StatusFilter; label: string }[] = [
  { key: 'all',      label: 'Todas'       },
  { key: 'unread',   label: 'Não lidas'   },
  { key: 'read',     label: 'Lidas'       },
  { key: 'replied',  label: 'Respondidas' },
  { key: 'archived', label: 'Arquivadas'  },
];

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1)  return 'agora mesmo';
  if (m < 60) return `há ${m}min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `há ${h}h`;
  const d = Math.floor(h / 24);
  if (d < 30) return `há ${d}d`;
  return new Date(dateStr).toLocaleDateString('pt-BR');
}

function MessageRow({ msg, selected, onClick }: { msg: ContactMessage; selected: boolean; onClick: () => void }) {
  const isUnread = msg.status === 'unread';
  return (
    <button
      onClick={onClick}
      className={`w-full text-left px-4 py-3 border-b border-border transition-colors
        ${selected ? 'bg-primary/5 border-l-4 border-l-primary' : 'hover:bg-muted/40'}
        ${isUnread ? 'bg-blue-50/50' : ''}`}
    >
      <div className="flex items-start gap-3">
        <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold text-white shrink-0 mt-0.5`}
          style={{ background: isUnread ? 'linear-gradient(135deg,#1a3a2a,#2d5c42)' : '#9ca3af' }}>
          {msg.name.charAt(0).toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className={`text-sm font-semibold truncate ${isUnread ? 'text-foreground' : 'text-muted-foreground'}`}>{msg.name}</span>
            <span className="text-xs text-muted-foreground whitespace-nowrap shrink-0">{timeAgo(msg.created_at)}</span>
          </div>
          <div className={`text-xs truncate ${isUnread ? 'text-foreground/80' : 'text-muted-foreground'}`}>{msg.subject || msg.email}</div>
          <div className="text-xs text-muted-foreground truncate mt-0.5">{msg.message.slice(0, 70)}…</div>
        </div>
        {isUnread && <div className="w-2 h-2 rounded-full bg-blue-500 mt-2 shrink-0" />}
      </div>
    </button>
  );
}

/* ─── Reply Thread ─────────────────────────────────────────────────────────── */
function ReplyBubble({ reply, contactName }: { reply: ContactReply; contactName: string }) {
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="max-w-[85%] bg-primary/10 border border-primary/20 rounded-2xl rounded-tr-sm px-4 py-3">
        <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">{reply.body}</p>
      </div>
      <div className="flex items-center gap-2 text-xs text-muted-foreground pr-1">
        <span>{reply.admin_name}</span>
        <span>·</span>
        <span>{timeAgo(reply.sent_at)}</span>
        {reply.email_sent ? (
          <span className="text-green-600 flex items-center gap-1">
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            E-mail enviado
          </span>
        ) : reply.email_error ? (
          <span className="text-amber-600 flex items-center gap-1" title={reply.email_error}>
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
            </svg>
            E-mail falhou
          </span>
        ) : (
          <span className="text-muted-foreground">SMTP não configurado</span>
        )}
      </div>
    </div>
  );
}

function ContactBubble({ msg }: { msg: ContactMessage }) {
  return (
    <div className="flex flex-col items-start gap-1">
      <div className="flex items-center gap-2 mb-0.5 pl-1">
        <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center text-xs font-bold text-muted-foreground">
          {msg.name.charAt(0).toUpperCase()}
        </div>
        <span className="text-xs font-medium text-foreground">{msg.name}</span>
        <span className="text-xs text-muted-foreground">·</span>
        <span className="text-xs text-muted-foreground">{timeAgo(msg.created_at)}</span>
      </div>
      <div className="max-w-[85%] bg-card border border-border rounded-2xl rounded-tl-sm px-4 py-3">
        <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">{msg.message}</p>
      </div>
    </div>
  );
}

/* ─── Reply Composer ───────────────────────────────────────────────────────── */
function ReplyComposer({
  msg, onReplySent, smtpConfigured,
}: {
  msg: ContactMessage;
  onReplySent: (reply: ContactReply) => void;
  smtpConfigured: boolean;
}) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const { toast } = useToast();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const send = async () => {
    if (!text.trim()) return;
    setSending(true);
    setError('');
    try {
      const reply = await contactApi.reply(msg.id, text.trim());
      setText('');
      onReplySent(reply);
      if (reply.email_sent) {
        toast({ title: '✅ Resposta enviada!', description: `E-mail entregue para ${msg.email}.` });
      } else if (!smtpConfigured) {
        toast({
          title: '💾 Resposta salva',
          description: 'SMTP não configurado — a resposta foi salva mas o e-mail não foi enviado.',
        });
      } else {
        toast({
          title: '⚠️ Resposta salva, mas e-mail falhou',
          description: reply.email_error || 'Verifique as configurações SMTP.',
          variant: 'destructive',
        });
      }
    } catch (err: unknown) {
      const e = err as { errors?: Record<string, string> };
      setError(e?.errors?.body || 'Erro ao enviar resposta.');
    } finally {
      setSending(false);
    }
  };

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); }
  };

  return (
    <div className="shrink-0 border-t border-border bg-card p-4 space-y-2">
      {!smtpConfigured && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
          <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
          </svg>
          <span>
            <strong>SMTP não configurado</strong> — a resposta será salva, mas o e-mail não será enviado ao cliente.{' '}
            <a href="/admin/settings" className="underline font-medium">Configurar agora →</a>
          </span>
        </div>
      )}

      <div className="relative">
        <textarea
          ref={textareaRef}
          rows={3}
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={handleKey}
          placeholder={`Escreva sua resposta para ${msg.name.split(' ')[0]}… (Ctrl+Enter para enviar)`}
          className={`w-full px-4 py-3 pr-20 rounded-xl border text-sm resize-none focus:outline-none focus:ring-2 transition bg-background
            ${error ? 'border-destructive focus:ring-destructive/30' : 'border-border focus:ring-primary/30'}`}
        />
        <button
          onClick={send}
          disabled={sending || !text.trim()}
          className="absolute right-3 bottom-3 px-3 py-1.5 rounded-lg text-xs font-semibold text-white gold-gradient disabled:opacity-40 transition-all hover:opacity-90 flex items-center gap-1.5"
        >
          {sending ? (
            <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
            </svg>
          )}
          {sending ? 'Enviando…' : 'Enviar'}
        </button>
      </div>
      {error && <p className="text-xs text-destructive pl-1">{error}</p>}
      <p className="text-xs text-muted-foreground pl-1">Respondendo para: <span className="font-medium">{msg.email}</span></p>
    </div>
  );
}

/* ─── Message Detail Panel ─────────────────────────────────────────────────── */
function MessageDetail({
  msg, onStatusChange, onDelete, onClose,
}: {
  msg: ContactMessage;
  onStatusChange: (id: number, s: ContactMessage['status']) => void;
  onDelete: (id: number) => Promise<void>;
  onClose: () => void;
}) {
  const cfg = STATUS_CONFIG[msg.status];
  const [replies, setReplies] = useState<ContactReply[]>([]);
  const [loadingReplies, setLoadingReplies] = useState(true);
  const [smtpConfigured, setSmtpConfigured] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const threadRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLoadingReplies(true);
    Promise.all([
      contactApi.getReplies(msg.id),
      settingsApi.getAdmin(),
    ]).then(([rs, s]) => {
      setReplies(rs);
      setSmtpConfigured(!!(s['smtp.host'] && s['smtp.username'] && s['smtp.from_email']));
    }).catch(() => {}).finally(() => setLoadingReplies(false));
  }, [msg.id]);

  // Scroll to bottom of thread when replies load or new reply added
  useEffect(() => {
    if (threadRef.current) {
      threadRef.current.scrollTop = threadRef.current.scrollHeight;
    }
  }, [replies, loadingReplies]);

  const handleReplySent = (reply: ContactReply) => {
    setReplies(rs => [...rs, reply]);
    onStatusChange(msg.id, 'replied');
  };

  const del = async () => {
    if (!confirm('Excluir esta mensagem e todas as respostas permanentemente?')) return;
    setDeleting(true);
    try { await onDelete(msg.id); } finally { setDeleting(false); }
  };

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-card shrink-0 gap-3 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded md:hidden shrink-0">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-semibold text-foreground text-sm truncate">{msg.subject || 'Sem assunto'}</h2>
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border shrink-0 ${cfg.bg} ${cfg.color}`}>
                {cfg.icon} {cfg.label}
              </span>
            </div>
            <p className="text-xs text-muted-foreground truncate">{msg.name} · {msg.email}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Status dropdown */}
          <select
            className="text-xs border border-border rounded-lg px-2 py-1.5 bg-background focus:outline-none focus:ring-1 focus:ring-primary/30"
            value={msg.status}
            onChange={e => onStatusChange(msg.id, e.target.value as ContactMessage['status'])}
          >
            <option value="unread">🔵 Não lida</option>
            <option value="read">⚪ Lida</option>
            <option value="replied">✅ Respondida</option>
            <option value="archived">📦 Arquivada</option>
          </select>

          <button onClick={() => setInfoOpen(v => !v)}
            className={`p-1.5 rounded-lg transition-colors ${infoOpen ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground hover:bg-muted'}`}
            title="Informações do remetente">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </button>

          <button onClick={del} disabled={deleting}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/5 transition-colors disabled:opacity-40"
            title="Excluir mensagem">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>

          <button onClick={onClose} className="hidden md:block text-muted-foreground hover:text-foreground p-1 rounded transition-colors" title="Fechar">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>

      {/* Contact info panel (collapsible) */}
      {infoOpen && (
        <div className="shrink-0 px-4 py-3 border-b border-border bg-muted/30 grid grid-cols-2 gap-3 text-xs">
          <div>
            <p className="text-muted-foreground mb-0.5 uppercase tracking-wider font-semibold">E-mail</p>
            <a href={`mailto:${msg.email}`} className="text-primary hover:underline">{msg.email}</a>
          </div>
          {msg.phone && (
            <div>
              <p className="text-muted-foreground mb-0.5 uppercase tracking-wider font-semibold">WhatsApp</p>
              <a href={`https://wa.me/${msg.phone.replace(/\D/g, '')}?text=${encodeURIComponent(`Olá ${msg.name.split(' ')[0]}! 😊`)}`}
                target="_blank" rel="noopener noreferrer" className="text-green-600 hover:underline">
                {msg.phone}
              </a>
            </div>
          )}
          <div>
            <p className="text-muted-foreground mb-0.5 uppercase tracking-wider font-semibold">Recebida</p>
            <span>{new Date(msg.created_at).toLocaleString('pt-BR')}</span>
          </div>
          <div>
            <p className="text-muted-foreground mb-0.5 uppercase tracking-wider font-semibold">Respostas</p>
            <span>{replies.length} {replies.length === 1 ? 'enviada' : 'enviadas'}</span>
          </div>
        </div>
      )}

      {/* Thread (messages + replies) */}
      <div ref={threadRef} className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Original message as a bubble */}
        <ContactBubble msg={msg} />

        {/* Divider */}
        {replies.length > 0 && (
          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-border" />
            <span className="text-xs text-muted-foreground whitespace-nowrap">{replies.length} resposta{replies.length > 1 ? 's' : ''}</span>
            <div className="flex-1 h-px bg-border" />
          </div>
        )}

        {/* Replies */}
        {loadingReplies ? (
          <div className="flex justify-end">
            <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          replies.map(r => <ReplyBubble key={r.id} reply={r} contactName={msg.name} />)
        )}
      </div>

      {/* Reply composer */}
      <ReplyComposer msg={msg} onReplySent={handleReplySent} smtpConfigured={smtpConfigured} />
    </div>
  );
}

/* ─── Main Page ────────────────────────────────────────────────────────────── */
export default function AdminMessagesPage() {
  const [filter, setFilter]     = useState<StatusFilter>('all');
  const [page, setPage]         = useState(1);
  const [data, setData]         = useState<{ messages: ContactMessage[]; counts: Record<string, number>; meta: any } | null>(null);
  const [loading, setLoading]   = useState(true);
  const [selected, setSelected] = useState<ContactMessage | null>(null);
  const { toast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await contactApi.list({ status: filter, page });
      setData({ messages: res.data, counts: res.counts, meta: res.meta });
    } catch {
      toast({ title: 'Erro ao carregar mensagens', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [filter, page]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [filter]);

  const handleStatusChange = async (id: number, status: ContactMessage['status']) => {
    try {
      await contactApi.updateStatus(id, status);
      setData(d => d ? { ...d, messages: d.messages.map(m => m.id === id ? { ...m, status } : m) } : d);
      if (selected?.id === id) setSelected(s => s ? { ...s, status } : s);
    } catch {
      toast({ title: 'Erro ao atualizar status', variant: 'destructive' });
    }
  };

  const handleDelete = async (id: number) => {
    await contactApi.delete(id);
    setData(d => d ? { ...d, messages: d.messages.filter(m => m.id !== id) } : d);
    if (selected?.id === id) setSelected(null);
    toast({ title: 'Mensagem excluída.' });
  };

  const handleSelect = async (msg: ContactMessage) => {
    setSelected(msg);
    if (msg.status === 'unread') {
      try {
        const updated = await contactApi.get(msg.id);
        setData(d => d ? {
          ...d,
          messages: d.messages.map(m => m.id === msg.id ? { ...m, status: 'read' } : m),
          counts: { ...d.counts, unread: Math.max(0, (d.counts.unread ?? 1) - 1), read: (d.counts.read ?? 0) + 1 },
        } : d);
        setSelected(updated);
      } catch { setSelected(msg); }
    }
  };

  const unread = data?.counts['unread'] ?? 0;

  return (
    <AdminLayout>
      <div className="flex flex-col h-[calc(100vh-7rem)] -m-4 md:-m-6 rounded-xl overflow-hidden border border-border">

        {/* Top bar */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-border bg-card shrink-0">
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-bold text-foreground">📬 Mensagens</h1>
            {unread > 0 && (
              <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-blue-500 text-white">
                {unread} não {unread === 1 ? 'lida' : 'lidas'}
              </span>
            )}
          </div>
          <button onClick={load} className="text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Atualizar
          </button>
        </div>

        <div className="flex flex-1 min-h-0">
          {/* Left panel — list */}
          <div className={`flex flex-col border-r border-border ${selected ? 'hidden md:flex md:w-72 lg:w-80 xl:w-96' : 'flex w-full md:w-72 lg:w-80 xl:w-96'} shrink-0`}>
            {/* Filter tabs */}
            <div className="flex flex-wrap gap-1 px-3 py-2 bg-muted/30 border-b border-border shrink-0">
              {TABS.map(t => {
                const cnt = t.key === 'all' ? data?.counts['all'] : data?.counts[t.key];
                return (
                  <button key={t.key} onClick={() => setFilter(t.key)}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-all flex items-center gap-1 border
                      ${filter === t.key
                        ? 'bg-foreground text-background border-transparent'
                        : 'text-muted-foreground hover:text-foreground bg-background border-border hover:border-foreground/20'}`}>
                    {t.label}
                    {cnt !== undefined && cnt > 0 && (
                      <span className={`text-[10px] px-1.5 rounded-full font-bold ${
                        filter === t.key
                          ? 'bg-white/20 text-white'
                          : t.key === 'unread'
                            ? 'bg-blue-500 text-white'
                            : 'bg-muted-foreground/15 text-muted-foreground'
                      }`}>
                        {cnt}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Message list */}
            <div className="flex-1 overflow-y-auto">
              {loading ? (
                <div className="flex items-center justify-center h-32">
                  <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                </div>
              ) : !data?.messages.length ? (
                <div className="flex flex-col items-center justify-center h-40 text-center px-4">
                  <p className="text-3xl mb-2">📭</p>
                  <p className="text-sm font-medium text-foreground">Nenhuma mensagem</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {filter === 'all' ? 'Quando alguém entrar em contato, aparecerá aqui.' : `Sem mensagens "${filter}".`}
                  </p>
                </div>
              ) : (
                data.messages.map(msg => (
                  <MessageRow key={msg.id} msg={msg} selected={selected?.id === msg.id} onClick={() => handleSelect(msg)} />
                ))
              )}
            </div>

            {/* Pagination */}
            {data && data.meta.last_page > 1 && (
              <div className="flex items-center justify-center gap-2 p-3 border-t border-border shrink-0">
                <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1}
                  className="px-3 py-1 text-xs rounded-lg border border-border disabled:opacity-40 hover:bg-muted transition-colors">
                  ← Anterior
                </button>
                <span className="text-xs text-muted-foreground">{page} / {data.meta.last_page}</span>
                <button onClick={() => setPage(p => Math.min(data.meta.last_page, p + 1))} disabled={page >= data.meta.last_page}
                  className="px-3 py-1 text-xs rounded-lg border border-border disabled:opacity-40 hover:bg-muted transition-colors">
                  Próxima →
                </button>
              </div>
            )}
          </div>

          {/* Right panel — detail */}
          <div className={`flex-1 min-w-0 ${selected ? 'flex flex-col' : 'hidden md:flex'}`}>
            {selected ? (
              <MessageDetail
                msg={selected}
                onStatusChange={handleStatusChange}
                onDelete={handleDelete}
                onClose={() => setSelected(null)}
              />
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-center px-6 opacity-60">
                <p className="text-5xl mb-4">📨</p>
                <p className="text-base font-semibold text-foreground">Selecione uma mensagem</p>
                <p className="text-sm text-muted-foreground mt-1">Clique em uma mensagem à esquerda para ler e responder.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}

import { useEffect, useState, useCallback } from 'react';
import AdminLayout from '@/components/admin-layout';
import { api, User } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

/* ─── constants ─────────────────────────────────────────────────────────────── */

const ROLES = [
  { value: 'admin',    label: 'Administrador' },
  { value: 'manager',  label: 'Gerente' },
  { value: 'operator', label: 'Operador' },
  { value: 'viewer',   label: 'Visualizador' },
];

/** Permissions that are individually grantable (mirrors PHP GRANTABLE). */
const GRANTABLE_PERMS = [
  {
    key:         'videos:exclusive',
    label:       'Acesso a Vídeos Exclusivos',
    description: 'Permite assistir vídeos marcados como "Exclusivo".',
    icon:        '🎬',
  },
] as const;

const STATUS_COLORS: Record<string, string> = {
  active:   'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
  inactive: 'bg-muted text-muted-foreground',
};

const ROLE_COLORS: Record<string, string> = {
  super_admin: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300',
  admin:       'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  manager:     'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-300',
  operator:    'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
  viewer:      'bg-muted text-muted-foreground',
};

const emptyForm = { email: '', fullName: '', password: '', role: 'viewer' };
const emptyEdit = { fullName: '', email: '', role: '', newPassword: '' };

function formatDate(str: string) {
  return new Date(str).toLocaleDateString('pt-BR');
}

/* ─── Password generator ─────────────────────────────────────────────────────── */

function generatePassword(): string {
  const upper = 'ABCDEFGHJKMNPQRSTUVWXYZ';
  const lower = 'abcdefghjkmnpqrstuvwxyz';
  const digits = '23456789';
  const specials = '@#!$';
  const pick = (s: string) => s[Math.floor(Math.random() * s.length)];
  // guarantee at least one of each group, then fill up to 12 chars
  const mandatory = pick(upper) + pick(lower) + pick(digits) + pick(specials);
  const all = upper + lower + digits + specials;
  let rest = '';
  for (let i = 0; i < 8; i++) rest += pick(all);
  return (mandatory + rest).split('').sort(() => Math.random() - 0.5).join('');
}

/* ─── Toast ──────────────────────────────────────────────────────────────────── */

type Toast = { id: number; message: string; ok: boolean };
let _toastId = 0;

function ToastBar({ toasts, remove }: { toasts: Toast[]; remove: (id: number) => void }) {
  return (
    <div className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2 pointer-events-none">
      {toasts.map(t => (
        <div
          key={t.id}
          className={`pointer-events-auto px-4 py-2.5 rounded-lg shadow-lg text-sm font-medium text-white flex items-center gap-2 transition-all
            ${t.ok ? 'bg-green-600' : 'bg-destructive'}`}
          onClick={() => remove(t.id)}
        >
          {t.ok ? '✓' : '✕'} {t.message}
        </div>
      ))}
    </div>
  );
}

/* ─── Credentials Modal ──────────────────────────────────────────────────────── */

interface Credentials { name: string; email: string; password: string }

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button
      onClick={copy}
      title={`Copiar ${label}`}
      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
        copied
          ? 'bg-green-50 border-green-300 text-green-700'
          : 'bg-white border-gray-200 text-gray-600 hover:border-amber-400 hover:text-amber-700 hover:bg-amber-50'
      }`}
    >
      {copied ? (
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
        </svg>
      ) : (
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
        </svg>
      )}
      {copied ? 'Copiado!' : label}
    </button>
  );
}

function CredentialsModal({ creds, onClose }: { creds: Credentials; onClose: () => void }) {
  const videosUrl = `${window.location.origin}/videos`;

  const message = `Olá, ${creds.name.split(' ')[0]}! 🎬

Seu acesso aos *Vídeos Exclusivos Interhair Look* foi criado com sucesso!

*Seus dados de acesso:*
📧 E-mail: ${creds.email}
🔑 Senha: ${creds.password}

*Link para assistir:*
${videosUrl}

Clique no link, entre com seus dados e aproveite todo o conteúdo exclusivo!

Em caso de dúvidas, estamos à disposição. 😊
— Equipe Interhair Look`;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <div className="w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden" style={{ background: '#fff' }}>

        {/* Header */}
        <div className="px-6 py-5 flex items-center justify-between"
          style={{ background: 'linear-gradient(135deg, #1a3a2a 0%, #2d5c42 100%)' }}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full flex items-center justify-center"
              style={{ background: 'rgba(201,162,39,0.2)', border: '2px solid #c9a227' }}>
              <svg className="w-5 h-5" style={{ color: '#c9a227' }} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: '#c9a227' }}>Acesso Criado</p>
              <h2 className="text-lg font-bold text-white leading-tight">Credenciais Prontas</h2>
            </div>
          </div>
          <button onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full text-white/50 hover:text-white hover:bg-white/10 transition-colors">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-6 space-y-5">

          {/* User info */}
          <div className="flex items-center gap-3 pb-4 border-b border-gray-100">
            <div className="w-12 h-12 rounded-full flex items-center justify-center text-lg font-bold text-white shrink-0"
              style={{ background: 'linear-gradient(135deg, #c9a227, #f0d060)' }}>
              {creds.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <p className="font-bold text-gray-900">{creds.name}</p>
              <p className="text-sm text-gray-500">{creds.email}</p>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full mt-1"
                style={{ background: 'rgba(201,162,39,0.12)', color: '#b8860b', border: '1px solid rgba(201,162,39,0.3)' }}>
                🎬 Acesso a Vídeos Exclusivos
              </span>
            </div>
          </div>

          {/* Credentials fields */}
          <div className="space-y-3">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Credenciais de Acesso</p>

            <div className="rounded-xl border border-gray-200 overflow-hidden">
              {/* Email row */}
              <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
                <div>
                  <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide mb-0.5">E-mail</p>
                  <p className="font-mono text-sm font-semibold text-gray-800">{creds.email}</p>
                </div>
                <CopyButton text={creds.email} label="E-mail" />
              </div>

              {/* Password row */}
              <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
                <div>
                  <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide mb-0.5">Senha</p>
                  <p className="font-mono text-sm font-bold tracking-widest text-gray-800">{creds.password}</p>
                </div>
                <CopyButton text={creds.password} label="Senha" />
              </div>

              {/* Link row */}
              <div className="flex items-center justify-between px-4 py-3">
                <div>
                  <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide mb-0.5">Link dos Vídeos</p>
                  <p className="text-sm text-gray-600 truncate max-w-[200px]">{videosUrl}</p>
                </div>
                <CopyButton text={videosUrl} label="Link" />
              </div>
            </div>
          </div>

          {/* Message to send */}
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Mensagem Pronta (WhatsApp / E-mail)</p>
            <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 relative">
              <pre className="text-xs text-gray-700 whitespace-pre-wrap leading-relaxed font-sans">{message}</pre>
              <div className="absolute top-3 right-3">
                <CopyButton text={message} label="Mensagem" />
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex justify-end pt-1">
            <button onClick={onClose}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90"
              style={{ background: '#c9a227' }}>
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Permission Toggle (inline pill) ───────────────────────────────────────── */

function PermissionPill({
  userId,
  permission,
  label,
  icon,
  hasIt,
  canToggle,
  onToggled,
}: {
  userId:     string;
  permission: string;
  label:      string;
  icon:       string;
  hasIt:      boolean;
  canToggle:  boolean;
  onToggled:  (updatedUser: User) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [optimistic, setOptimistic] = useState<boolean | null>(null);

  const current = optimistic !== null ? optimistic : hasIt;

  const toggle = async () => {
    if (!canToggle || loading) return;
    setLoading(true);
    setOptimistic(!current);
    try {
      const updated = await api.users.grantPermission(userId, permission, !current);
      onToggled(updated);
      setOptimistic(null);
    } catch (err) {
      setOptimistic(null);
      alert(err instanceof Error ? err.message : 'Erro ao alterar permissão');
    } finally {
      setLoading(false);
    }
  };

  if (!canToggle) {
    return current ? (
      <span
        title={`${label} (concedido pelo perfil)`}
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold
          bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 border border-amber-200 dark:border-amber-700"
      >
        {icon} Sim
      </span>
    ) : null;
  }

  return (
    <button
      onClick={toggle}
      disabled={loading}
      title={current ? `Revogar: ${label}` : `Conceder: ${label}`}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all
        border cursor-pointer select-none
        ${loading ? 'opacity-50 cursor-wait' : ''}
        ${current
          ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 border-amber-300 dark:border-amber-700 hover:bg-amber-200'
          : 'bg-muted text-muted-foreground border-border hover:bg-accent hover:text-foreground'
        }`}
    >
      {loading ? (
        <span className="animate-spin inline-block w-3 h-3 border border-current rounded-full border-t-transparent" />
      ) : (
        <span>{icon}</span>
      )}
      {current ? 'Sim' : 'Não'}
    </button>
  );
}

/* ─── Main page ─────────────────────────────────────────────────────────────── */

export default function UsersPage() {
  const { hasPermission, syncUser, user: currentUser } = useAuth();
  const canManage  = hasPermission('users:manage');
  const isSuperAdmin = currentUser?.role === 'super_admin';
  const isAdmin      = currentUser?.role === 'admin';
  const canGrant     = isSuperAdmin || isAdmin;

  const [users, setUsers]     = useState<User[]>([]);
  const [total, setTotal]     = useState(0);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts]   = useState<Toast[]>([]);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm]             = useState(emptyForm);
  const [saving, setSaving]         = useState(false);
  const [formError, setFormError]   = useState('');

  /* ── video access wizard ── */
  const [vaOpen, setVaOpen]           = useState(false);
  const [vaAutoGen, setVaAutoGen]     = useState(true);
  const [vaGenPwd, setVaGenPwd]       = useState(() => generatePassword());
  const [vaForm, setVaForm]           = useState({ fullName: '', email: '', customPwd: '' });
  const [vaSaving, setVaSaving]       = useState(false);
  const [vaError, setVaError]         = useState('');
  const [credentials, setCredentials] = useState<Credentials | null>(null);

  const [editOpen, setEditOpen]       = useState(false);
  const [editTarget, setEditTarget]   = useState<User | null>(null);
  const [editForm, setEditForm]       = useState(emptyEdit);
  const [editError, setEditError]     = useState('');
  const [editSaving, setEditSaving]   = useState(false);

  /* toast helpers */
  const addToast = (message: string, ok = true) => {
    const id = ++_toastId;
    setToasts(t => [...t, { id, message, ok }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3500);
  };
  const removeToast = (id: number) => setToasts(t => t.filter(x => x.id !== id));

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.users.list({ limit: 100 });
      setUsers(res.data);
      setTotal(res.total);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  /* ── create ── */
  const openCreate = () => { setForm(emptyForm); setFormError(''); setCreateOpen(true); };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      await api.users.create(form);
      setCreateOpen(false);
      addToast('Usuário criado com sucesso!');
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao criar usuário');
    } finally {
      setSaving(false);
    }
  };

  /* ── video access wizard ── */
  const openVA = () => {
    setVaForm({ fullName: '', email: '', customPwd: '' });
    setVaAutoGen(true);
    setVaGenPwd(generatePassword());
    setVaError('');
    setVaOpen(true);
  };

  const handleCreateVideoAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    setVaSaving(true);
    setVaError('');
    const pwd = vaAutoGen ? vaGenPwd : vaForm.customPwd;
    try {
      const newUser = await api.users.create({
        email: vaForm.email.trim(),
        fullName: vaForm.fullName.trim(),
        password: pwd,
        role: 'viewer',
      });
      await api.users.grantPermission(newUser.id, 'videos:exclusive', true);
      setVaOpen(false);
      setCredentials({ name: vaForm.fullName.trim(), email: vaForm.email.trim(), password: pwd });
      addToast('Acesso criado! Envie as credenciais ao cliente.');
      await load();
    } catch (err) {
      setVaError(err instanceof Error ? err.message : 'Erro ao criar acesso');
    } finally {
      setVaSaving(false);
    }
  };

  /* ── edit ── */
  const openEdit = (u: User) => {
    setEditTarget(u);
    setEditForm({ fullName: u.fullName, email: u.email, role: u.role, newPassword: '' });
    setEditError('');
    setEditOpen(true);
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setEditSaving(true);
    setEditError('');
    try {
      const updated = await api.users.update(editTarget.id, {
        fullName: editForm.fullName  || undefined,
        email:    editForm.email     || undefined,
        role:     editForm.role !== editTarget.role ? editForm.role : undefined,
        password: editForm.newPassword || undefined,
      });
      /* If role changed, permissions were reset server-side — sync back */
      setUsers(prev => prev.map(u => u.id === updated.id ? updated : u));
      if (updated.id === currentUser?.userId) {
        syncUser(updated);
      }
      setEditOpen(false);
      addToast(updated.id === currentUser?.userId ? 'Usuário atualizado! Meu Perfil sincronizado.' : 'Usuário atualizado!');
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Erro ao salvar');
    } finally {
      setEditSaving(false);
    }
  };

  /* ── status toggle ── */
  const handleToggleStatus = async (u: User) => {
    try {
      const updated = u.status === 'active'
        ? await api.users.deactivate(u.id)
        : await api.users.activate(u.id);
      setUsers(prev => prev.map(x => x.id === updated.id ? updated : x));
      addToast(updated.status === 'active' ? 'Usuário ativado.' : 'Usuário desativado.');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Erro', false);
    }
  };

  /* ── permission toggled callback ── */
  const handlePermToggled = (updated: User) => {
    setUsers(prev => prev.map(u => u.id === updated.id ? updated : u));
    addToast('Permissão atualizada!');
  };

  /* ── helpers ── */
  const isSelf      = (u: User) => u.id === currentUser?.userId;
  const isProtected = (u: User) => u.role === 'super_admin';
  const canEditUser = (u: User) => !(isProtected(u) && !isSuperAdmin);
  const canToggleUser = (u: User) => !isProtected(u) && !isSelf(u) && canManage;

  /** Does the user have a specific permission (either from role or individual grant)? */
  const hasPerm = (u: User, perm: string) => u.permissions.includes(perm);

  /** Can this actor toggle a grantable permission for a target user?
   *  - Actor must be super_admin or admin
   *  - Cannot touch own permissions
   *  - Cannot touch super_admin's permissions
   */
  const canTogglePerm = (u: User) =>
    canGrant && !isSelf(u) && !isProtected(u);

  return (
    <AdminLayout>
      <ToastBar toasts={toasts} remove={removeToast} />

      <div className="max-w-6xl mx-auto space-y-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold" style={{ fontFamily: 'var(--app-font-serif)' }}>Usuários</h1>
            <p className="text-muted-foreground text-sm">{total} usuário{total !== 1 ? 's' : ''} no total</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {canGrant && (
              <button
                onClick={openVA}
                className="flex items-center gap-2 text-white font-medium px-4 py-2 rounded-lg text-sm shadow hover:opacity-90 transition-opacity"
                style={{ background: 'linear-gradient(135deg, #1a3a2a, #2d5c42)', border: '1px solid rgba(201,162,39,0.4)' }}
              >
                <span>🎬</span> Criar Acesso a Vídeos
              </button>
            )}
            {canManage && (
              <button
                onClick={openCreate}
                className="gold-gradient text-white font-medium px-4 py-2 rounded-lg text-sm shadow hover:opacity-90 transition-opacity"
              >
                + Novo Usuário
              </button>
            )}
          </div>
        </div>

        {/* ── Table ─────────────────────────────────────────────────────────── */}
        <div className="bg-card border border-card-border rounded-xl overflow-hidden shadow-sm">
          {loading ? (
            <div className="p-8 text-center text-muted-foreground text-sm">Carregando...</div>
          ) : users.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground text-sm">Nenhum usuário encontrado.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/50">
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Usuário</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Perfil</th>
                    <th className="text-center px-4 py-3 font-medium text-muted-foreground">Status</th>
                    <th className="text-center px-4 py-3 font-medium text-muted-foreground whitespace-nowrap">
                      🎬 Vídeos
                    </th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Criado em</th>
                    {canManage && <th className="px-4 py-3 w-36"></th>}
                  </tr>
                </thead>
                <tbody>
                  {users.map(u => (
                    <tr key={u.id} className="border-b border-border hover:bg-muted/30 transition-colors">
                      {/* name + email */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full gold-gradient flex items-center justify-center text-xs font-bold text-white shrink-0">
                            {u.fullName.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-medium flex items-center gap-2">
                              {u.fullName}
                              {isSelf(u) && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary/10 text-primary font-medium">você</span>
                              )}
                              {isProtected(u) && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300 font-medium flex items-center gap-0.5">
                                  <svg className="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
                                  </svg>
                                  protegido
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-muted-foreground">{u.email}</div>
                          </div>
                        </div>
                      </td>

                      {/* role */}
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${ROLE_COLORS[u.role] ?? 'bg-muted'}`}>
                          {u.roleLabel}
                        </span>
                      </td>

                      {/* status */}
                      <td className="px-4 py-3 text-center">
                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${STATUS_COLORS[u.status] ?? ''}`}>
                          {u.status === 'active' ? 'Ativo' : 'Inativo'}
                        </span>
                      </td>

                      {/* 🎬 video access inline toggle */}
                      <td className="px-4 py-3 text-center">
                        <PermissionPill
                          userId={u.id}
                          permission="videos:exclusive"
                          label="Acesso a Vídeos Exclusivos"
                          icon="🎬"
                          hasIt={hasPerm(u, 'videos:exclusive')}
                          canToggle={canTogglePerm(u)}
                          onToggled={handlePermToggled}
                        />
                        {!hasPerm(u, 'videos:exclusive') && !canTogglePerm(u) && (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>

                      {/* created */}
                      <td className="px-4 py-3 text-muted-foreground">{formatDate(u.createdAt)}</td>

                      {/* actions */}
                      {canManage && (
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {canEditUser(u) && (
                              <button
                                onClick={() => openEdit(u)}
                                className="text-xs px-2 py-1 border border-border rounded hover:bg-accent transition-colors"
                                title="Editar usuário"
                              >
                                Editar
                              </button>
                            )}
                            {canToggleUser(u) ? (
                              <button
                                onClick={() => handleToggleStatus(u)}
                                className="text-xs px-2 py-1 border border-border rounded hover:bg-accent transition-colors"
                              >
                                {u.status === 'active' ? 'Desativar' : 'Ativar'}
                              </button>
                            ) : (
                              <span className="text-xs text-muted-foreground px-2 py-1">—</span>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* ── Create modal ──────────────────────────────────────────────────────── */}
      {createOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-card border border-card-border rounded-xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between px-5 py-4 border-b border-border">
              <h2 className="font-semibold">Novo Usuário</h2>
              <button onClick={() => setCreateOpen(false)} className="text-muted-foreground hover:text-foreground">✕</button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-4">
              {formError && (
                <div className="bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-lg p-3">
                  {formError}
                </div>
              )}
              <div>
                <label className="block text-sm font-medium mb-1">Nome completo *</label>
                <input value={form.fullName} onChange={e => setForm(f => ({ ...f, fullName: e.target.value }))}
                  className="w-full px-3 py-2 border border-input rounded-lg bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  required />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">E-mail *</label>
                <input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                  className="w-full px-3 py-2 border border-input rounded-lg bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  required />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Senha *</label>
                <input type="password" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                  className="w-full px-3 py-2 border border-input rounded-lg bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  required minLength={6} />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Perfil *</label>
                <select value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))}
                  className="w-full px-3 py-2 border border-input rounded-lg bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring">
                  {ROLES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
                </select>
                <p className="text-xs text-muted-foreground mt-1">
                  Após criar, acesse <strong>Editar</strong> para conceder permissões individuais (ex: Vídeos Exclusivos).
                </p>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 border border-border rounded-lg text-sm hover:bg-accent transition-colors">
                  Cancelar
                </button>
                <button type="submit" disabled={saving}
                  className="gold-gradient text-white font-medium px-4 py-2 rounded-lg text-sm shadow hover:opacity-90 transition-opacity disabled:opacity-60">
                  {saving ? 'Criando...' : 'Criar Usuário'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Edit modal ────────────────────────────────────────────────────────── */}
      {editOpen && editTarget && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-card border border-card-border rounded-xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-border sticky top-0 bg-card z-10">
              <h2 className="font-semibold">Editar Usuário</h2>
              <button onClick={() => setEditOpen(false)} className="text-muted-foreground hover:text-foreground">✕</button>
            </div>
            <form onSubmit={handleEdit} className="p-5 space-y-4">
              {editError && (
                <div className="bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-lg p-3">
                  {editError}
                </div>
              )}

              {/* ── basic fields ── */}
              <div>
                <label className="block text-sm font-medium mb-1">Nome completo</label>
                <input value={editForm.fullName}
                  onChange={e => setEditForm(f => ({ ...f, fullName: e.target.value }))}
                  className="w-full px-3 py-2 border border-input rounded-lg bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">E-mail</label>
                <input type="email" value={editForm.email}
                  onChange={e => setEditForm(f => ({ ...f, email: e.target.value }))}
                  className="w-full px-3 py-2 border border-input rounded-lg bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Perfil</label>
                {isProtected(editTarget) ? (
                  <div className="px-3 py-2 border border-input rounded-lg bg-muted text-sm text-muted-foreground flex items-center gap-2">
                    <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
                    </svg>
                    {editTarget.roleLabel} — não pode ser alterado
                  </div>
                ) : isSelf(editTarget) ? (
                  <div className="px-3 py-2 border border-input rounded-lg bg-muted text-sm text-muted-foreground">
                    {editTarget.roleLabel} — você não pode alterar o seu próprio perfil
                  </div>
                ) : (
                  <>
                    <select value={editForm.role}
                      onChange={e => setEditForm(f => ({ ...f, role: e.target.value }))}
                      className="w-full px-3 py-2 border border-input rounded-lg bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring">
                      {ROLES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
                    </select>
                    {editForm.role !== editTarget.role && (
                      <p className="text-xs text-amber-600 dark:text-amber-400 mt-1 flex items-start gap-1">
                        <span className="mt-0.5">⚠️</span>
                        Alterar o perfil <strong>reinicia</strong> as permissões para as padrões do novo perfil.
                        Permissões especiais concedidas individualmente serão removidas.
                      </p>
                    )}
                  </>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  Nova senha <span className="text-muted-foreground font-normal">(deixe em branco para manter)</span>
                </label>
                <input type="password" value={editForm.newPassword}
                  onChange={e => setEditForm(f => ({ ...f, newPassword: e.target.value }))}
                  minLength={editForm.newPassword ? 6 : undefined}
                  placeholder="Mínimo 6 caracteres"
                  className="w-full px-3 py-2 border border-input rounded-lg bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
              </div>

              {/* ── Permissões Especiais ── */}
              {canGrant && !isProtected(editTarget) && !isSelf(editTarget) && (
                <div className="border border-border rounded-lg overflow-hidden">
                  <div className="px-3 py-2 bg-muted/50 border-b border-border">
                    <p className="text-xs font-semibold text-foreground uppercase tracking-wide">
                      Permissões Especiais
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Concedidas individualmente, independente do perfil.
                    </p>
                  </div>
                  <div className="divide-y divide-border">
                    {GRANTABLE_PERMS.map(({ key, label, description, icon }) => {
                      const hasIt = hasPerm(editTarget, key);
                      return (
                        <div key={key} className="flex items-center justify-between gap-3 px-3 py-3">
                          <div>
                            <p className="text-sm font-medium flex items-center gap-1.5">
                              <span>{icon}</span> {label}
                            </p>
                            <p className="text-xs text-muted-foreground">{description}</p>
                          </div>
                          <PermissionPill
                            userId={editTarget.id}
                            permission={key}
                            label={label}
                            icon={icon}
                            hasIt={hasIt}
                            canToggle={true}
                            onToggled={updated => {
                              setEditTarget(updated);
                              setUsers(prev => prev.map(u => u.id === updated.id ? updated : u));
                              addToast(`${label}: ${updated.permissions.includes(key) ? 'concedida' : 'revogada'}`);
                            }}
                          />
                        </div>
                      );
                    })}
                  </div>
                  {editForm.role !== editTarget.role && (
                    <div className="px-3 py-2 bg-amber-50 dark:bg-amber-900/10 border-t border-amber-200 dark:border-amber-800">
                      <p className="text-[11px] text-amber-700 dark:text-amber-400">
                        ⚠️ Salvar com novo perfil reiniciará estas permissões.
                      </p>
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setEditOpen(false)}
                  className="px-4 py-2 border border-border rounded-lg text-sm hover:bg-accent transition-colors">
                  Cancelar
                </button>
                <button type="submit" disabled={editSaving}
                  className="gold-gradient text-white font-medium px-4 py-2 rounded-lg text-sm shadow hover:opacity-90 transition-opacity disabled:opacity-60">
                  {editSaving ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* ── Video Access Wizard ──────────────────────────────────────────────── */}
      {vaOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
          onClick={e => e.target === e.currentTarget && setVaOpen(false)}>
          <div className="bg-card border border-card-border rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">

            {/* Header */}
            <div className="px-6 py-5 flex items-center justify-between"
              style={{ background: 'linear-gradient(135deg, #1a3a2a 0%, #2d5c42 100%)' }}>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full flex items-center justify-center"
                  style={{ background: 'rgba(201,162,39,0.2)', border: '2px solid #c9a227' }}>
                  <svg className="w-4.5 h-4.5" style={{ color: '#c9a227' }} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M4 8h8a2 2 0 012 2v4a2 2 0 01-2 2H4a2 2 0 01-2-2v-4a2 2 0 012-2z" />
                  </svg>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: '#c9a227' }}>Novo Acesso</p>
                  <h2 className="text-base font-bold text-white leading-tight">Criar Acesso a Vídeos</h2>
                </div>
              </div>
              <button onClick={() => setVaOpen(false)}
                className="w-8 h-8 flex items-center justify-center rounded-full text-white/50 hover:text-white hover:bg-white/10 transition-colors">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleCreateVideoAccess} className="p-6 space-y-4">
              {vaError && (
                <div className="bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-lg p-3">
                  {vaError}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium mb-1">Nome completo do cliente *</label>
                <input
                  value={vaForm.fullName}
                  onChange={e => setVaForm(f => ({ ...f, fullName: e.target.value }))}
                  placeholder="Ex: Maria da Silva"
                  required
                  className="w-full px-3 py-2 border border-input rounded-lg bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">E-mail do cliente *</label>
                <input
                  type="email"
                  value={vaForm.email}
                  onChange={e => setVaForm(f => ({ ...f, email: e.target.value }))}
                  placeholder="cliente@email.com"
                  required
                  className="w-full px-3 py-2 border border-input rounded-lg bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              {/* Password section */}
              <div className="rounded-xl border border-border overflow-hidden">
                <div className="px-4 py-3 bg-muted/40 border-b border-border">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <div
                      onClick={() => setVaAutoGen(v => !v)}
                      className={`w-9 h-5 rounded-full transition-colors flex items-center px-0.5 ${vaAutoGen ? '' : 'bg-gray-200'}`}
                      style={vaAutoGen ? { background: '#c9a227' } : {}}
                    >
                      <div className={`w-4 h-4 bg-white rounded-full shadow transition-transform ${vaAutoGen ? 'translate-x-4' : ''}`} />
                    </div>
                    <span className="text-sm font-medium">Gerar senha automaticamente</span>
                  </label>
                </div>

                {vaAutoGen ? (
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] text-muted-foreground uppercase tracking-wide font-semibold mb-0.5">Senha gerada</p>
                      <p className="font-mono font-bold text-sm tracking-wider">{vaGenPwd}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setVaGenPwd(generatePassword())}
                      className="text-xs px-3 py-1.5 rounded-lg border border-border hover:bg-accent transition-colors flex items-center gap-1.5"
                    >
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                      Gerar nova
                    </button>
                  </div>
                ) : (
                  <div className="px-4 py-3">
                    <label className="block text-xs text-muted-foreground mb-1">Digite a senha *</label>
                    <input
                      type="text"
                      value={vaForm.customPwd}
                      onChange={e => setVaForm(f => ({ ...f, customPwd: e.target.value }))}
                      minLength={6}
                      required={!vaAutoGen}
                      placeholder="Mínimo 6 caracteres"
                      className="w-full px-3 py-2 border border-input rounded-lg bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring font-mono"
                    />
                  </div>
                )}
              </div>

              {/* Summary */}
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3">
                <p className="text-xs font-semibold text-amber-800 mb-1">O que será criado automaticamente:</p>
                <ul className="text-xs text-amber-700 space-y-0.5">
                  <li>✓ Conta com perfil <strong>Visualizador</strong></li>
                  <li>✓ Permissão <strong>🎬 Vídeos Exclusivos</strong> ativada</li>
                  <li>✓ Credenciais prontas para envio</li>
                </ul>
              </div>

              <div className="flex justify-end gap-3 pt-1">
                <button type="button" onClick={() => setVaOpen(false)}
                  className="px-4 py-2 border border-border rounded-lg text-sm hover:bg-accent transition-colors">
                  Cancelar
                </button>
                <button type="submit" disabled={vaSaving}
                  className="flex items-center gap-2 text-white font-medium px-5 py-2 rounded-lg text-sm shadow hover:opacity-90 transition-opacity disabled:opacity-60"
                  style={{ background: 'linear-gradient(135deg, #1a3a2a, #2d5c42)' }}>
                  {vaSaving ? (
                    <>
                      <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                      </svg>
                      Criando…
                    </>
                  ) : (
                    <>🎬 Criar e Ver Credenciais</>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Credentials Modal ────────────────────────────────────────────────── */}
      {credentials && (
        <CredentialsModal
          creds={credentials}
          onClose={() => setCredentials(null)}
        />
      )}

    </AdminLayout>
  );
}

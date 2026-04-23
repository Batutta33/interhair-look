import { useState, useEffect, useRef } from 'react';
import AdminLayout from '@/components/admin-layout';
import { settingsApi, SiteSettings, contactApi } from '@/lib/api';
import { useSettings } from '@/lib/settings-context';
import { useToast } from '@/hooks/use-toast';

type TabId = 'empresa' | 'whatsapp' | 'redes' | 'seo' | 'mapa' | 'smtp' | 'media' | 'manutencao';

interface Tab { id: TabId; label: string; icon: string }

const TABS: Tab[] = [
  { id: 'empresa',    label: 'Empresa',       icon: '🏢' },
  { id: 'media',      label: 'Logo & Ícone',  icon: '🖼️' },
  { id: 'whatsapp',   label: 'WhatsApp',      icon: '💬' },
  { id: 'redes',      label: 'Redes Sociais', icon: '📱' },
  { id: 'seo',        label: 'SEO',           icon: '🔍' },
  { id: 'mapa',       label: 'Mapa',          icon: '🗺️' },
  { id: 'smtp',       label: 'E-mail',        icon: '✉️' },
  { id: 'manutencao', label: 'Manutenção',    icon: '🔧' },
];

function generateToken(): string {
  const arr = new Uint8Array(18);
  crypto.getRandomValues(arr);
  return Array.from(arr).map(b => b.toString(16).padStart(2, '0')).join('');
}

function Field({
  label, name, value, onChange, type = 'text', placeholder, hint, textarea,
}: {
  label: string; name: string; value: string;
  onChange: (k: string, v: string) => void;
  type?: string; placeholder?: string; hint?: string; textarea?: boolean;
}) {
  const cls = 'w-full px-3 py-2 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 transition';
  return (
    <div className="space-y-1">
      <label className="block text-sm font-medium text-foreground">{label}</label>
      {textarea ? (
        <textarea rows={3} className={cls} placeholder={placeholder} value={value}
          onChange={e => onChange(name, e.target.value)} />
      ) : (
        <input type={type} className={cls} placeholder={placeholder} value={value}
          onChange={e => onChange(name, e.target.value)} />
      )}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/* ─── MediaTab Component ─────────────────────────────────────────────────── */

type UploadType = 'logo' | 'favicon';

function UploadCard({
  type, label, hint, currentUrl, accept, onDone,
}: {
  type: UploadType;
  label: string;
  hint: string;
  currentUrl: string;
  accept: string;
  onDone: () => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [removing,  setRemoving]  = useState(false);
  const [preview,   setPreview]   = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const base     = import.meta.env.BASE_URL?.replace(/\/$/, '') ?? '';
  const apiProxy = `${base}/api-proxy`;

  const imgSrc = preview ?? (
    currentUrl
      ? (currentUrl.startsWith('http') ? currentUrl : `${base}${currentUrl}`)
      : null
  );

  const handleFile = async (file: File) => {
    setUploading(true);
    setPreview(URL.createObjectURL(file));
    try {
      const token = localStorage.getItem('interhair_token');
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(`${apiProxy}/admin/upload/${type}`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message ?? 'Erro no upload');
      toast({ title: `${label} atualizada com sucesso!` });
      onDone();
    } catch (e: unknown) {
      toast({ title: (e as Error).message, variant: 'destructive' });
      setPreview(null);
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = async () => {
    if (!confirm(`Remover ${label.toLowerCase()}?`)) return;
    setRemoving(true);
    try {
      const token = localStorage.getItem('interhair_token');
      await fetch(`${apiProxy}/admin/upload/${type}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      setPreview(null);
      toast({ title: `${label} removida.` });
      onDone();
    } catch {
      toast({ title: 'Erro ao remover', variant: 'destructive' });
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div className="border border-border rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 bg-muted/30 border-b border-border">
        <p className="font-semibold text-foreground text-sm">{label}</p>
        <p className="text-xs text-muted-foreground mt-0.5">{hint}</p>
      </div>

      {/* Body */}
      <div className="p-5 flex flex-col sm:flex-row items-start gap-6">
        {/* Preview */}
        <div
          className={`shrink-0 flex items-center justify-center rounded-xl border-2 border-dashed border-border bg-muted/20 transition-colors hover:border-primary/40 cursor-pointer relative overflow-hidden
            ${type === 'favicon' ? 'w-24 h-24' : 'w-48 h-24'}`}
          onClick={() => inputRef.current?.click()}
          title="Clique para enviar"
        >
          {imgSrc ? (
            <img
              src={imgSrc}
              alt={label}
              className={`object-contain ${type === 'favicon' ? 'max-w-16 max-h-16' : 'max-w-44 max-h-20'}`}
            />
          ) : (
            <div className="flex flex-col items-center gap-1 text-muted-foreground/60">
              <span className="text-3xl">{type === 'favicon' ? '⭐' : '🖼️'}</span>
              <span className="text-xs">Sem imagem</span>
            </div>
          )}
          {uploading && (
            <div className="absolute inset-0 bg-background/70 flex items-center justify-center">
              <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="flex-1 space-y-3">
          <div>
            <p className="text-xs font-medium text-foreground mb-1">Arquivo atual</p>
            {currentUrl ? (
              <p className="text-xs font-mono bg-muted rounded-lg px-3 py-1.5 text-muted-foreground break-all">
                {currentUrl.split('?')[0]}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground italic">Nenhum arquivo enviado</p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-xl bg-foreground text-background hover:opacity-90 disabled:opacity-50 transition-all"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
              {uploading ? 'Enviando…' : 'Enviar arquivo'}
            </button>

            {currentUrl && (
              <button
                onClick={handleRemove}
                disabled={removing}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm rounded-xl border border-border text-muted-foreground hover:text-destructive hover:border-destructive transition-colors"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
                {removing ? 'Removendo…' : 'Remover'}
              </button>
            )}
          </div>

          <p className="text-xs text-muted-foreground">
            Formatos aceitos: {accept.replace(/image\//g, '').toUpperCase().replace(/,/g, ', ')} · Máx. 5 MB
          </p>
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={e => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
          e.target.value = '';
        }}
      />
    </div>
  );
}

function MediaTab({ form, onRefresh }: { form: Partial<SiteSettings>; onRefresh: () => void }) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-bold text-foreground flex items-center gap-2">🖼️ Logo & Favicon</h2>
        <p className="text-sm text-muted-foreground mt-1">
          A logo aparece no cabeçalho da loja e em e-mails. O favicon é o ícone exibido na aba do navegador.
        </p>
      </div>

      <UploadCard
        type="logo"
        label="Logo do Site"
        hint="Recomendado: PNG ou SVG com fundo transparente, proporção 3:1 (ex: 300×100px)"
        currentUrl={form['site.logo_url'] ?? ''}
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        onDone={onRefresh}
      />

      <UploadCard
        type="favicon"
        label="Favicon (Ícone da Aba)"
        hint="Recomendado: PNG quadrado 64×64px ou ICO 32×32px"
        currentUrl={form['site.favicon_url'] ?? ''}
        accept="image/png,image/x-icon,image/vnd.microsoft.icon,image/svg+xml,image/webp"
        onDone={onRefresh}
      />

      <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-3 text-sm text-blue-800 flex items-start gap-2">
        <span className="text-base shrink-0">💡</span>
        <div>
          <p className="font-medium">Dica</p>
          <p className="text-xs mt-0.5 text-blue-700">
            Após enviar o favicon, a aba do navegador será atualizada automaticamente.
            A logo aparecerá no cabeçalho da loja se estiver configurada.
          </p>
        </div>
      </div>
    </div>
  );
}

export default function AdminSettingsPage() {
  const { settings: ctxSettings, refresh } = useSettings();
  const [tab, setTab] = useState<TabId>('empresa');
  const [form, setForm] = useState<Partial<SiteSettings>>({});
  const [loadingAdmin, setLoadingAdmin] = useState(true);
  const [saving, setSaving] = useState(false);
  const [mapPreview, setMapPreview] = useState<string | null>(null);
  const [smtpTesting, setSmtpTesting] = useState(false);
  const [smtpTestResult, setSmtpTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    let active = true;
    setLoadingAdmin(true);

    void settingsApi.getAdmin()
      .then((data) => {
        if (!active) return;
        setForm({ ...ctxSettings, ...data });
      })
      .catch(() => {
        if (!active) return;
        setForm({ ...ctxSettings });
        toast({
          title: 'Falha ao carregar configuracoes privadas',
          description: 'Alguns campos podem nao refletir os valores salvos.',
          variant: 'destructive',
        });
      })
      .finally(() => {
        if (!active) return;
        setLoadingAdmin(false);
      });

    return () => {
      active = false;
    };
  }, [ctxSettings, toast]);

  useEffect(() => { setMapPreview(form['map.embed_url'] || null); }, [tab]);

  const set = (key: string, val: string) => setForm(f => ({ ...f, [key]: val }));

  const testSmtp = async () => {
    setSmtpTesting(true);
    setSmtpTestResult(null);
    try {
      await settingsApi.update(form as Partial<SiteSettings>);
      const adminData = await settingsApi.getAdmin();
      setForm({ ...ctxSettings, ...adminData });
      await refresh();
      const data = await contactApi.testSmtp();
      if (data.sent) {
        setSmtpTestResult({ ok: true, message: data.message ?? `E-mail de teste enviado para ${form['smtp.from_email'] ?? ''}!` });
      } else {
        setSmtpTestResult({ ok: false, message: data.error ?? 'Falha no envio. Verifique as credenciais.' });
      }
    } catch (err: unknown) {
      const e = err as Error;
      setSmtpTestResult({ ok: false, message: e.message || 'Erro de rede ou servidor.' });
    } finally {
      setSmtpTesting(false);
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      await settingsApi.update(form as Partial<SiteSettings>);
      const adminData = await settingsApi.getAdmin();
      setForm({ ...ctxSettings, ...adminData });
      await refresh();
      toast({ title: 'Configurações salvas!', description: 'As alterações já estão ativas no site.' });
    } catch (err: unknown) {
      toast({
        title: 'Erro ao salvar',
        description: (err as Error).message || 'Verifique sua conexao e tente novamente.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  if (loadingAdmin) {
    return (
      <AdminLayout>
        <div className="max-w-3xl mx-auto py-20 flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Configurações do Site</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Gerencie informações da empresa, contato, redes sociais, SEO e mapa.
            </p>
          </div>
          <button
            onClick={save}
            disabled={saving}
            className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white shadow-sm gold-gradient hover:opacity-90 transition disabled:opacity-60"
          >
            {saving ? 'Salvando…' : '💾 Salvar Alterações'}
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 flex-wrap border-b border-border pb-0">
          {TABS.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-4 py-2.5 text-sm font-medium rounded-t-lg transition-colors ${
                tab === t.id
                  ? 'bg-card border border-b-card border-border text-foreground shadow-sm -mb-px'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
              }`}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>

        {/* Panel */}
        <div className="bg-card border border-border rounded-2xl p-6 space-y-5">

          {/* ── Empresa ──────────────────────────────────────────────────── */}
          {tab === 'empresa' && (
            <>
              <SectionTitle icon="🏢" title="Informações da Empresa" />
              <Field label="Nome da Empresa"    name="company.name"    value={form['company.name']    ?? ''} onChange={set} placeholder="Interhair Look" />
              <Field label="E-mail de Contato"  name="company.email"   value={form['company.email']   ?? ''} onChange={set} type="email" placeholder="contato@empresa.com.br" />
              <Field label="Telefone / Celular" name="company.phone"   value={form['company.phone']   ?? ''} onChange={set} placeholder="(11) 9 9999-9999" />
              <Field label="Endereço"           name="company.address" value={form['company.address'] ?? ''} onChange={set} placeholder="Rua das Flores, 100 — São Paulo, SP" />
              <Field label="Horário de Atendimento" name="company.hours" value={form['company.hours'] ?? ''} onChange={set} placeholder="Seg – Sex, das 9h às 18h" />
            </>
          )}

          {/* ── Logo & Favicon ───────────────────────────────────────────── */}
          {tab === 'media' && (
            <MediaTab form={form} onRefresh={async () => {
              const adminData = await settingsApi.getAdmin();
              setForm({ ...ctxSettings, ...adminData });
              await refresh();
            }} />
          )}

          {/* ── WhatsApp ─────────────────────────────────────────────────── */}
          {tab === 'whatsapp' && (
            <>
              <SectionTitle icon="💬" title="WhatsApp" />
              <Field
                label="Número (com DDI e DDD, sem espaços)"
                name="contact.whatsapp"
                value={form['contact.whatsapp'] ?? ''}
                onChange={set}
                placeholder="5511999999999"
                hint="Exemplo: 5511999999999 — 55 = Brasil, 11 = São Paulo"
              />
              <Field
                label="Mensagem padrão (pré-digitada)"
                name="contact.whatsapp_message"
                value={form['contact.whatsapp_message'] ?? ''}
                onChange={set}
                textarea
                placeholder="Olá! Gostaria de saber mais sobre as próteses capilares…"
                hint="Esta mensagem aparece pré-digitada quando o cliente clica no botão do WhatsApp."
              />
              {form['contact.whatsapp'] && (
                <div className="mt-2 p-3 rounded-lg bg-muted text-xs text-muted-foreground space-y-1">
                  <p className="font-medium text-foreground">Preview do link:</p>
                  <a
                    href={`https://wa.me/${form['contact.whatsapp']}?text=${encodeURIComponent(form['contact.whatsapp_message'] ?? '')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-green-600 underline break-all"
                  >
                    {`https://wa.me/${form['contact.whatsapp']}`}
                  </a>
                </div>
              )}
            </>
          )}

          {/* ── Redes Sociais ─────────────────────────────────────────────── */}
          {tab === 'redes' && (
            <>
              <SectionTitle icon="📱" title="Redes Sociais" />
              <p className="text-xs text-muted-foreground -mt-2">
                Cole apenas o nome de usuário ou a URL completa do perfil.
              </p>
              <Field label="Instagram" name="social.instagram" value={form['social.instagram'] ?? ''} onChange={set} placeholder="@interhairlook ou URL completa" />
              <Field label="Facebook"  name="social.facebook"  value={form['social.facebook']  ?? ''} onChange={set} placeholder="URL da página no Facebook" />
              <Field label="YouTube"   name="social.youtube"   value={form['social.youtube']   ?? ''} onChange={set} placeholder="URL do canal no YouTube" />
              <Field label="TikTok"    name="social.tiktok"    value={form['social.tiktok']    ?? ''} onChange={set} placeholder="@interhairlook ou URL completa" />
              <Field label="LinkedIn"  name="social.linkedin"  value={form['social.linkedin']  ?? ''} onChange={set} placeholder="URL do perfil no LinkedIn" />
            </>
          )}

          {/* ── SEO ───────────────────────────────────────────────────────── */}
          {tab === 'seo' && (
            <>
              <SectionTitle icon="🔍" title="SEO — Mecanismos de Busca" />
              <Field
                label="Título da Página (title tag)"
                name="seo.title"
                value={form['seo.title'] ?? ''}
                onChange={set}
                placeholder="Interhair Look — Próteses Capilares Premium"
                hint="Recomendado: até 60 caracteres. Aparece na aba do navegador e no Google."
              />
              <Field
                label="Meta Description"
                name="seo.description"
                value={form['seo.description'] ?? ''}
                onChange={set}
                textarea
                placeholder="Próteses capilares de alta qualidade para devolver sua confiança…"
                hint="Recomendado: 120 – 160 caracteres. Aparece na prévia do Google."
              />
              <Field
                label="Palavras-chave (keywords)"
                name="seo.keywords"
                value={form['seo.keywords'] ?? ''}
                onChange={set}
                placeholder="prótese capilar, peruca, cabelo natural, São Paulo"
                hint="Separe por vírgula. Pouco usado pelos buscadores, mas ajuda em alguns contextos."
              />
              <Field
                label="URL da Imagem de Compartilhamento (OG Image)"
                name="seo.og_image"
                value={form['seo.og_image'] ?? ''}
                onChange={set}
                placeholder="https://seusite.com/og-image.jpg"
                hint="Imagem exibida ao compartilhar o site no WhatsApp, Instagram e Facebook. Tamanho ideal: 1200×630px."
              />
              {form['seo.og_image'] && (
                <div className="rounded-lg overflow-hidden border border-border">
                  <img src={form['seo.og_image']} alt="OG Preview" className="w-full h-40 object-cover" />
                </div>
              )}

              {/* Character counters */}
              <div className="grid grid-cols-2 gap-3 text-xs text-muted-foreground">
                <div className="p-3 rounded-lg bg-muted">
                  <span className="font-medium">Título:</span>{' '}
                  <span className={(form['seo.title']?.length ?? 0) > 60 ? 'text-destructive font-bold' : ''}>
                    {form['seo.title']?.length ?? 0} / 60
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-muted">
                  <span className="font-medium">Descrição:</span>{' '}
                  <span className={(form['seo.description']?.length ?? 0) > 160 ? 'text-destructive font-bold' : ''}>
                    {form['seo.description']?.length ?? 0} / 160
                  </span>
                </div>
              </div>
            </>
          )}

          {/* ── SMTP ─────────────────────────────────────────────────────── */}
          {tab === 'smtp' && (
            <>
              <SectionTitle icon="✉️" title="E-mail / SMTP" />
              <p className="text-sm text-muted-foreground -mt-2">
                Configure um servidor SMTP para enviar respostas por e-mail diretamente do painel de mensagens.
              </p>

              {/* Status badge */}
              {form['smtp.host'] && form['smtp.username'] ? (
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-green-50 border border-green-200 text-sm text-green-800">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  SMTP configurado — e-mails serão enviados automaticamente ao responder mensagens.
                </div>
              ) : (
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-800">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                  </svg>
                  SMTP não configurado — respostas são salvas mas não enviadas por e-mail.
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <Field label="Servidor SMTP (Host)" name="smtp.host" value={form['smtp.host'] ?? ''} onChange={set}
                    placeholder="smtp.gmail.com" hint="Ex: smtp.gmail.com · smtp.office365.com · mail.zoho.com" />
                </div>
                <Field label="Porta" name="smtp.port" value={form['smtp.port'] ?? '587'} onChange={set}
                  placeholder="587" hint="587 = TLS · 465 = SSL · 25 = sem criptografia" />
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Criptografia</label>
                  <select
                    className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 transition"
                    value={form['smtp.encryption'] ?? 'tls'}
                    onChange={e => set('smtp.encryption', e.target.value)}
                  >
                    <option value="tls">TLS (recomendado)</option>
                    <option value="ssl">SSL</option>
                    <option value="none">Nenhuma</option>
                  </select>
                </div>
                <Field label="Usuário / Login" name="smtp.username" value={form['smtp.username'] ?? ''} onChange={set}
                  placeholder="seu@email.com" />
                <Field label="Senha / App Password" name="smtp.password" value={form['smtp.password'] ?? ''} onChange={set}
                  type="password" placeholder="••••••••••••" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-border">
                <Field label="Nome do Remetente" name="smtp.from_name" value={form['smtp.from_name'] ?? ''} onChange={set}
                  placeholder="Interhair Look" hint="Nome que aparece no campo 'De:' do e-mail." />
                <Field label="E-mail do Remetente" name="smtp.from_email" value={form['smtp.from_email'] ?? ''} onChange={set}
                  type="email" placeholder="no-reply@interhairlook.com.br" hint="Endereço exibido no campo 'De:' dos e-mails enviados." />
              </div>

              {/* Providers help */}
              <div className="rounded-lg border border-border p-4 bg-muted/30 text-xs space-y-2">
                <p className="font-semibold text-foreground mb-2">⚡ Configurações rápidas por provedor:</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    { name: 'Gmail', host: 'smtp.gmail.com', port: '587', note: 'Use "Senha de app" — ative autenticação 2 etapas primeiro.' },
                    { name: 'Outlook / Hotmail', host: 'smtp.office365.com', port: '587', note: 'Use seu e-mail e senha normais.' },
                    { name: 'Zoho Mail', host: 'smtp.zoho.com', port: '587', note: 'Ideal para domínio próprio. Grátis.' },
                    { name: 'SendGrid', host: 'smtp.sendgrid.net', port: '587', note: 'User: apikey · Senha: sua API Key.' },
                  ].map(p => (
                    <div key={p.name} className="p-2 rounded bg-background border border-border">
                      <p className="font-semibold text-foreground">{p.name}</p>
                      <p className="text-muted-foreground">Host: <code className="text-xs">{p.host}</code> · Porta: {p.port}</p>
                      <p className="text-muted-foreground mt-0.5">{p.note}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Test button */}
              <div className="flex items-center gap-3 flex-wrap">
                <button
                  type="button"
                  onClick={testSmtp}
                  disabled={smtpTesting || !form['smtp.host'] || !form['smtp.username']}
                  className="px-4 py-2 rounded-lg text-sm font-medium border border-border bg-background hover:bg-muted transition disabled:opacity-40 flex items-center gap-2"
                >
                  {smtpTesting ? (
                    <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                    </svg>
                  )}
                  {smtpTesting ? 'Testando…' : '📡 Salvar e Testar Conexão'}
                </button>
                <p className="text-xs text-muted-foreground">
                  Salva as configurações e envia um e-mail de teste para o e-mail de notificações ou login SMTP.
                </p>
              </div>

              {smtpTestResult && (
                <div className={`flex items-start gap-2 px-4 py-3 rounded-lg border text-sm ${smtpTestResult.ok
                  ? 'bg-green-50 border-green-200 text-green-800'
                  : 'bg-red-50 border-red-200 text-red-800'}`}>
                  <span className="text-lg shrink-0">{smtpTestResult.ok ? '✅' : '❌'}</span>
                  <p>{smtpTestResult.message}</p>
                </div>
              )}

              {/* ── Notification Settings ── */}
              <div className="pt-4 border-t border-border space-y-4">
                <SectionTitle icon="🔔" title="Notificações de Erro Automáticas" />
                <p className="text-sm text-muted-foreground -mt-2">
                  Receba um e-mail automático sempre que ocorrer um erro no sistema.
                  Requer SMTP configurado acima.
                </p>

                {/* Toggle */}
                <label className={`flex items-center gap-4 p-4 rounded-xl border cursor-pointer transition-colors
                  ${form['notify.enabled'] === 'true' ? 'bg-green-50 border-green-200' : 'bg-muted/30 border-border'}`}>
                  <button
                    type="button"
                    onClick={() => set('notify.enabled', form['notify.enabled'] === 'true' ? 'false' : 'true')}
                    className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${
                      form['notify.enabled'] === 'true' ? 'bg-green-500' : 'bg-muted-foreground/30'
                    }`}
                  >
                    <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow-sm transition-transform ${
                      form['notify.enabled'] === 'true' ? 'translate-x-5' : 'translate-x-0'
                    }`} />
                  </button>
                  <div>
                    <p className="font-medium text-sm text-foreground">Ativar notificações de erro</p>
                    <p className="text-xs text-muted-foreground">Receber e-mail automático quando ocorrer um erro no sistema</p>
                  </div>
                </label>

                {form['notify.enabled'] === 'true' && (
                  <div className="space-y-4">
                    <Field
                      label="E-mail para receber notificações"
                      name="notify.email"
                      value={form['notify.email'] ?? ''}
                      onChange={set}
                      type="email"
                      placeholder="admin@suaempresa.com.br"
                      hint="Erros do sistema serão enviados para este endereço."
                    />
                    <div>
                      <label className="block text-sm font-medium text-foreground mb-1">Nível mínimo para notificar</label>
                      <select
                        className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 transition"
                        value={form['notify.min_level'] ?? 'error'}
                        onChange={e => set('notify.min_level', e.target.value)}
                      >
                        <option value="critical">💀 Somente Crítico</option>
                        <option value="error">🔴 Erros e acima</option>
                        <option value="warning">🟡 Avisos e acima</option>
                        <option value="info">🔵 Todos (incluindo Info)</option>
                      </select>
                      <p className="text-xs text-muted-foreground mt-1">
                        Recomendado: "Erros e acima" para não sobrecarregar a caixa de entrada.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {/* ── Mapa ─────────────────────────────────────────────────────── */}
          {tab === 'mapa' && (
            <>
              <SectionTitle icon="🗺️" title="Google Maps — Embed" />
              <Field
                label="URL do iframe do Google Maps"
                name="map.embed_url"
                value={form['map.embed_url'] ?? ''}
                onChange={set}
                textarea
                placeholder="https://www.google.com/maps/embed?pb=…"
                hint={`Acesse Google Maps, encontre seu endereço, clique em "Compartilhar" → "Incorporar um mapa" e cole a URL do atributo src aqui.`}
              />
              <button
                type="button"
                onClick={() => setMapPreview(form['map.embed_url'] || null)}
                className="text-xs px-3 py-1.5 rounded-lg bg-muted text-foreground hover:bg-muted/70 transition"
              >
                👁️ Pré-visualizar mapa
              </button>
              {mapPreview && (
                <div className="rounded-xl overflow-hidden border border-border h-72">
                  <iframe
                    src={mapPreview}
                    className="w-full h-full border-0"
                    allowFullScreen
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    title="Preview do mapa"
                  />
                </div>
              )}
            </>
          )}

          {/* ── Status do Site ──────────────────────────────────────────── */}
          {tab === 'manutencao' && (() => {
            const status = form['site.site_status'] ?? 'online';
            const token  = form['site.maintenance_bypass_token'] ?? '';
            const base   = import.meta.env.BASE_URL?.replace(/\/$/, '') ?? '';
            const bypassUrl = token ? `${window.location.origin}${base}/?preview=${token}` : '';

            const setStatus = (s: string) => {
              set('site.site_status', s);
              // keep legacy key in sync for backward compat
              set('site.maintenance_mode', s === 'maintenance' ? 'true' : 'false');
            };

            type StatusCard = { key: string; emoji: string; label: string; sub: string; activeBg: string; activeBorder: string; activeText: string };
            const cards: StatusCard[] = [
              {
                key: 'online',
                emoji: '🟢',
                label: 'Online',
                sub: 'Visitantes acessam o site normalmente.',
                activeBg: 'bg-emerald-50',
                activeBorder: 'border-emerald-400',
                activeText: 'text-emerald-700',
              },
              {
                key: 'maintenance',
                emoji: '🔴',
                label: 'Em Manutenção',
                sub: 'Exibe página de manutenção para visitantes.',
                activeBg: 'bg-red-50',
                activeBorder: 'border-red-400',
                activeText: 'text-red-700',
              },
              {
                key: 'development',
                emoji: '🔵',
                label: 'Em Desenvolvimento',
                sub: 'Exibe página de desenvolvimento para visitantes.',
                activeBg: 'bg-indigo-50',
                activeBorder: 'border-indigo-400',
                activeText: 'text-indigo-700',
              },
            ];

            return (
              <>
                <SectionTitle icon="🌐" title="Status do Site" />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {cards.map(c => {
                    const active = status === c.key;
                    return (
                      <button
                        key={c.key}
                        type="button"
                        onClick={() => setStatus(c.key)}
                        className={`relative rounded-2xl p-4 text-left transition-all duration-300 border-2 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary/30 ${
                          active
                            ? `${c.activeBg} ${c.activeBorder}`
                            : 'bg-muted/40 border-border hover:border-muted-foreground/40'
                        }`}
                      >
                        {active && (
                          <span className="absolute top-3 right-3 w-5 h-5 rounded-full bg-current flex items-center justify-center">
                            <svg className={`w-3 h-3 ${c.activeText}`} viewBox="0 0 12 12" fill="none">
                              <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                            </svg>
                          </span>
                        )}
                        <span className="text-2xl mb-2 block">{c.emoji}</span>
                        <p className={`text-sm font-bold ${active ? c.activeText : 'text-foreground'}`}>{c.label}</p>
                        <p className="text-xs mt-0.5 text-muted-foreground leading-snug">{c.sub}</p>
                      </button>
                    );
                  })}
                </div>

                {status !== 'online' && (
                  <div className={`flex items-start gap-2 px-4 py-3 rounded-xl text-sm ${
                    status === 'maintenance'
                      ? 'bg-amber-50 border border-amber-300 text-amber-800'
                      : 'bg-indigo-50 border border-indigo-300 text-indigo-800'
                  }`}>
                    <span className="text-base shrink-0">⚠️</span>
                    <p>
                      <strong>Atenção:</strong> O site está inacessível para visitantes.
                      Clique em <strong>Salvar Alterações</strong> para confirmar.
                    </p>
                  </div>
                )}

                {/* Manutenção sub-options */}
                {status === 'maintenance' && (
                  <>
                    <SectionTitle icon="💬" title="Mensagem para os Visitantes" />
                    <div className="space-y-1">
                      <label className="block text-sm font-medium text-foreground">Texto exibido na página de manutenção</label>
                      <textarea
                        rows={3}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 transition"
                        placeholder="Estamos aprimorando nossa plataforma..."
                        value={form['site.maintenance_message'] ?? ''}
                        onChange={e => set('site.maintenance_message', e.target.value)}
                      />
                    </div>

                    <SectionTitle icon="⏰" title="Previsão de Retorno (opcional)" />
                    <div className="space-y-1">
                      <label className="block text-sm font-medium text-foreground">Data e hora de retorno</label>
                      <input
                        type="datetime-local"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 transition"
                        value={form['site.maintenance_end_time'] ?? ''}
                        onChange={e => set('site.maintenance_end_time', e.target.value)}
                      />
                      <p className="text-xs text-muted-foreground">Um contador regressivo será exibido. Deixe em branco para não mostrar.</p>
                      {form['site.maintenance_end_time'] && (
                        <button type="button" onClick={() => set('site.maintenance_end_time', '')} className="text-xs text-muted-foreground underline hover:text-foreground">
                          Limpar data
                        </button>
                      )}
                    </div>

                    <SectionTitle icon="🔑" title="Token de Acesso (Bypass)" />
                    <div className="space-y-3">
                      <p className="text-sm text-muted-foreground">Com este link, você pode visualizar o site normalmente mesmo com manutenção ativa.</p>
                      <div className="flex gap-2">
                        <input readOnly className="flex-1 px-3 py-2 text-xs rounded-lg border border-border bg-muted font-mono" value={token || '(nenhum token gerado)'} />
                        <button
                          type="button"
                          onClick={() => set('site.maintenance_bypass_token', generateToken())}
                          className="px-3 py-2 rounded-lg text-xs font-medium bg-muted hover:bg-muted/70 border border-border transition whitespace-nowrap"
                        >
                          {token ? '🔄 Regenerar' : '✨ Gerar Token'}
                        </button>
                      </div>
                      {token && bypassUrl && (
                        <div className="space-y-2">
                          <div className="flex items-center gap-2 p-3 rounded-lg bg-muted border border-border">
                            <p className="flex-1 text-xs font-mono text-muted-foreground break-all">{bypassUrl}</p>
                            <button
                              type="button"
                              onClick={() => navigator.clipboard.writeText(bypassUrl)}
                              className="text-xs px-2 py-1 rounded bg-background border border-border hover:bg-muted transition whitespace-nowrap"
                            >
                              📋 Copiar
                            </button>
                          </div>
                          <p className="text-xs text-muted-foreground">💡 Salve as alterações antes de usar o link.</p>
                        </div>
                      )}
                    </div>
                  </>
                )}

                {/* Desenvolvimento sub-options */}
                {status === 'development' && (
                  <>
                    <SectionTitle icon="💬" title="Mensagem para os Visitantes" />
                    <div className="space-y-1">
                      <label className="block text-sm font-medium text-foreground">Texto exibido na página de desenvolvimento</label>
                      <textarea
                        rows={3}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 transition"
                        placeholder="Estamos construindo algo incrível..."
                        value={form['site.dev_message'] ?? ''}
                        onChange={e => set('site.dev_message', e.target.value)}
                      />
                    </div>
                    <div className="flex items-start gap-2 px-4 py-3 rounded-xl bg-indigo-50 border border-indigo-200 text-sm text-indigo-700">
                      <span className="text-base shrink-0">💡</span>
                      <p>A página de desenvolvimento exibe barras de progresso animadas e um terminal de deploy para dar uma impressão profissional aos visitantes.</p>
                    </div>
                  </>
                )}
              </>
            );
          })()}

        </div>

        {/* Floating save reminder */}
        <div className="flex justify-end">
          <button
            onClick={save}
            disabled={saving}
            className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white shadow-sm gold-gradient hover:opacity-90 transition disabled:opacity-60"
          >
            {saving ? 'Salvando…' : '💾 Salvar Alterações'}
          </button>
        </div>
      </div>
    </AdminLayout>
  );
}

function SectionTitle({ icon, title }: { icon: string; title: string }) {
  return (
    <div className="flex items-center gap-2 pb-1 border-b border-border">
      <span className="text-lg">{icon}</span>
      <h2 className="font-semibold text-foreground">{title}</h2>
    </div>
  );
}


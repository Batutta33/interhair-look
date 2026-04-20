import { useState, useEffect, useRef, useCallback } from 'react';
import { useLocation } from 'wouter';
import AdminLayout from '@/components/admin-layout';
import { settingsApi, bannersApi, heroApi, resolveImgUrl, type HomeBanner, type SiteSettings } from '@/lib/api';
import {
  ImageIcon, Upload, Trash2, Plus, GripVertical, Pencil,
  Eye, EyeOff, Save, X, ChevronUp, ChevronDown, CheckCircle2,
  AlertCircle, Loader2, Info, LayoutDashboard, RefreshCw
} from 'lucide-react';

/* ─── Notification ─────────────────────────────────────────────────────────── */
type Toast = { id: number; type: 'success' | 'error' | 'info'; msg: string };

/* ─── Banner Form Modal ────────────────────────────────────────────────────── */
interface BannerFormProps {
  banner?: HomeBanner | null;
  onSave: (data: Partial<HomeBanner>) => Promise<void>;
  onClose: () => void;
}

function BannerForm({ banner, onSave, onClose }: BannerFormProps) {
  const [form, setForm] = useState({
    badge:    banner?.badge    ?? '',
    title:    banner?.title    ?? '',
    subtitle: banner?.subtitle ?? '',
    ctaText:  banner?.ctaText  ?? '',
    ctaHref:  banner?.ctaHref  ?? '/produtos',
    align:    banner?.align    ?? 'left' as 'left' | 'right',
    active:   banner?.active   ?? true,
  });
  const [saving, setSaving] = useState(false);

  const set = (k: string, v: unknown) => setForm(f => ({ ...f, [k]: v }));

  async function handleSave() {
    if (!form.title.trim()) return;
    setSaving(true);
    try { await onSave(form); }
    finally { setSaving(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between p-6 border-b border-gray-100">
          <h2 className="text-lg font-semibold text-gray-900">
            {banner ? 'Editar Banner' : 'Novo Banner'}
          </h2>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Badge */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Badge <span className="text-gray-400 font-normal">(opcional)</span></label>
            <input
              value={form.badge}
              onChange={e => set('badge', e.target.value)}
              placeholder="ex: Novidade, Destaque, Promoção..."
              className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all"
            />
          </div>

          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Título <span className="text-red-500">*</span></label>
            <input
              value={form.title}
              onChange={e => set('title', e.target.value)}
              placeholder="Título principal do banner"
              className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all"
            />
          </div>

          {/* Subtitle */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Subtítulo</label>
            <textarea
              value={form.subtitle}
              onChange={e => set('subtitle', e.target.value)}
              placeholder="Descrição complementar do banner"
              rows={3}
              className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all resize-none"
            />
          </div>

          {/* CTA */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Texto do Botão</label>
              <input
                value={form.ctaText}
                onChange={e => set('ctaText', e.target.value)}
                placeholder="Ver Produtos"
                className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Link do Botão</label>
              <input
                value={form.ctaHref}
                onChange={e => set('ctaHref', e.target.value)}
                placeholder="/produtos"
                className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all"
              />
            </div>
          </div>

          {/* Align + Active */}
          <div className="flex items-center gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Alinhamento</label>
              <div className="flex gap-2">
                {(['left', 'right'] as const).map(a => (
                  <button
                    key={a}
                    onClick={() => set('align', a)}
                    className={`px-4 py-2 rounded-xl text-sm font-medium border transition-all ${
                      form.align === a
                        ? 'bg-amber-500 text-white border-amber-500'
                        : 'bg-white text-gray-600 border-gray-200 hover:border-amber-300'
                    }`}
                  >
                    {a === 'left' ? 'Esquerda' : 'Direita'}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-3 cursor-pointer mt-5">
              <div
                onClick={() => set('active', !form.active)}
                className={`relative w-11 h-6 rounded-full transition-colors ${form.active ? 'bg-amber-500' : 'bg-gray-300'}`}
              >
                <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${form.active ? 'translate-x-5' : ''}`} />
              </div>
              <span className="text-sm font-medium text-gray-700">Ativo</span>
            </label>
          </div>
        </div>

        <div className="flex justify-end gap-3 p-6 border-t border-gray-100">
          <button onClick={onClose} className="px-5 py-2.5 text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors">
            Cancelar
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !form.title.trim()}
            className="flex items-center gap-2 px-6 py-2.5 bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {saving ? 'Salvando...' : 'Salvar'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Image Upload Area ────────────────────────────────────────────────────── */
function ImageUploadBox({
  label, hint, currentUrl, uploading, onFile, onDelete
}: {
  label: string; hint?: string; currentUrl: string; uploading: boolean;
  onFile: (f: File) => void; onDelete: () => void;
}) {
  const ref = useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-2">
      <label className="block text-sm font-semibold text-gray-700">{label}</label>
      {hint && <p className="text-xs text-gray-400">{hint}</p>}
      <div
        className={`relative border-2 border-dashed rounded-2xl overflow-hidden transition-all ${
          currentUrl ? 'border-amber-300 bg-amber-50/30' : 'border-gray-200 bg-gray-50 hover:border-amber-300 hover:bg-amber-50/30'
        }`}
        style={{ minHeight: 160 }}
      >
        {currentUrl ? (
          <div className="relative group">
            <img src={resolveImgUrl(currentUrl)} alt={label} className="w-full object-cover rounded-xl" style={{ maxHeight: 240 }} />
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity rounded-xl flex items-center justify-center gap-3">
              <button
                onClick={() => ref.current?.click()}
                className="flex items-center gap-2 px-4 py-2 bg-white text-gray-900 text-sm font-medium rounded-xl hover:bg-gray-50 transition-colors"
              >
                <Upload className="w-4 h-4" /> Trocar imagem
              </button>
              <button
                onClick={onDelete}
                className="flex items-center gap-2 px-4 py-2 bg-red-500 text-white text-sm font-medium rounded-xl hover:bg-red-600 transition-colors"
              >
                <Trash2 className="w-4 h-4" /> Remover
              </button>
            </div>
            {uploading && (
              <div className="absolute inset-0 bg-white/80 flex items-center justify-center rounded-xl">
                <Loader2 className="w-8 h-8 animate-spin text-amber-500" />
              </div>
            )}
          </div>
        ) : (
          <button
            onClick={() => ref.current?.click()}
            disabled={uploading}
            className="absolute inset-0 w-full h-full flex flex-col items-center justify-center gap-3 text-gray-400 hover:text-amber-600 transition-colors disabled:cursor-not-allowed"
          >
            {uploading
              ? <Loader2 className="w-8 h-8 animate-spin text-amber-500" />
              : <ImageIcon className="w-10 h-10" />
            }
            <span className="text-sm font-medium">{uploading ? 'Enviando...' : 'Clique para fazer upload'}</span>
            <span className="text-xs text-gray-400">JPG, PNG, WebP — máx. 5MB</span>
          </button>
        )}
        <input
          ref={ref}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={e => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ''; }}
        />
      </div>
    </div>
  );
}

/* ─── Main Page ────────────────────────────────────────────────────────────── */
export default function AdminHomepage() {
  const [, navigate] = useLocation();

  /* ── State ── */
  const [activeTab, setActiveTab]     = useState<'hero' | 'banners'>('hero');
  const [toasts,    setToasts]        = useState<Toast[]>([]);
  const [loading,   setLoading]       = useState(true);

  /* Hero */
  const [heroSettings, setHeroSettings] = useState<Partial<SiteSettings>>({});
  const [heroSaving,   setHeroSaving]   = useState(false);
  const [heroUploading,setHeroUploading]= useState(false);

  /* Banners */
  const [banners,       setBanners]       = useState<HomeBanner[]>([]);
  const [bannersLoading,setBannersLoading]= useState(false);
  const [editingBanner, setEditingBanner] = useState<HomeBanner | null | undefined>(undefined);
  const [uploadingBanner, setUploadingBanner] = useState<string | null>(null);
  const [reordering,    setReordering]    = useState(false);

  /* ── Toasts ── */
  const toast = useCallback((type: Toast['type'], msg: string) => {
    const id = Date.now();
    setToasts(t => [...t, { id, type, msg }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 4500);
  }, []);

  /* ── Load data ── */
  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const [settings, bRes] = await Promise.all([
          settingsApi.get(),
          bannersApi.list(),
        ]);
        const heroKeys = Object.fromEntries(
          Object.entries(settings).filter(([k]) => k.startsWith('home.'))
        );
        setHeroSettings(heroKeys);
        setBanners((bRes.data ?? []).sort((a, b) => a.sortOrder - b.sortOrder));
      } catch {
        toast('error', 'Erro ao carregar dados da página inicial');
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, [toast]);

  /* ── Hero ── */
  async function saveHeroSettings() {
    setHeroSaving(true);
    try {
      await settingsApi.update(heroSettings as Partial<SiteSettings>);
      toast('success', 'Configurações do hero salvas!');
    } catch {
      toast('error', 'Erro ao salvar configurações do hero');
    } finally {
      setHeroSaving(false);
    }
  }

  async function handleHeroUpload(file: File) {
    setHeroUploading(true);
    try {
      const { url } = await heroApi.uploadImage(file);
      setHeroSettings(s => ({ ...s, 'home.hero_image_url': url }));
      await settingsApi.update({ 'home.hero_image_url': url } as Partial<SiteSettings>);
      toast('success', 'Imagem do hero atualizada!');
    } catch {
      toast('error', 'Erro ao enviar imagem do hero');
    } finally {
      setHeroUploading(false);
    }
  }

  async function handleHeroDeleteImage() {
    try {
      await heroApi.deleteImage();
      setHeroSettings(s => ({ ...s, 'home.hero_image_url': '' }));
      toast('success', 'Imagem do hero removida');
    } catch {
      toast('error', 'Erro ao remover imagem');
    }
  }

  /* ── Banners ── */
  async function reloadBanners() {
    setBannersLoading(true);
    try {
      const res = await bannersApi.list();
      setBanners((res.data ?? []).sort((a, b) => a.sortOrder - b.sortOrder));
    } finally {
      setBannersLoading(false);
    }
  }

  async function handleBannerSave(data: Partial<HomeBanner>) {
    try {
      if (editingBanner?.id) {
        const updated = await bannersApi.update(editingBanner.id, data as Parameters<typeof bannersApi.update>[1]);
        setBanners(bs => bs.map(b => b.id === updated.id ? updated : b));
        toast('success', 'Banner atualizado com sucesso!');
      } else {
        const created = await bannersApi.create(data as Parameters<typeof bannersApi.create>[0]);
        setBanners(bs => [...bs, created]);
        toast('success', 'Banner criado com sucesso!');
      }
      setEditingBanner(undefined);
    } catch {
      toast('error', 'Erro ao salvar banner');
    }
  }

  async function handleBannerDelete(id: string) {
    if (!confirm('Remover este banner?')) return;
    try {
      await bannersApi.delete(id);
      setBanners(bs => bs.filter(b => b.id !== id));
      toast('success', 'Banner removido');
    } catch {
      toast('error', 'Erro ao remover banner');
    }
  }

  async function handleBannerToggle(banner: HomeBanner) {
    try {
      const updated = await bannersApi.update(banner.id, { active: !banner.active });
      setBanners(bs => bs.map(b => b.id === updated.id ? updated : b));
    } catch {
      toast('error', 'Erro ao atualizar status do banner');
    }
  }

  async function moveBanner(idx: number, dir: -1 | 1) {
    const next = [...banners];
    const swap = idx + dir;
    if (swap < 0 || swap >= next.length) return;
    [next[idx], next[swap]] = [next[swap], next[idx]];
    setBanners(next);
    setReordering(true);
    try {
      await bannersApi.reorder(next.map(b => b.id));
    } finally {
      setReordering(false);
    }
  }

  async function handleBannerImageUpload(banner: HomeBanner, file: File) {
    setUploadingBanner(banner.id);
    try {
      const { url } = await bannersApi.uploadImage(banner.id, file);
      setBanners(bs => bs.map(b => b.id === banner.id ? { ...b, imgUrl: url } : b));
      toast('success', 'Imagem do banner atualizada!');
    } catch {
      toast('error', 'Erro ao enviar imagem do banner');
    } finally {
      setUploadingBanner(null);
    }
  }

  async function handleBannerImageDelete(banner: HomeBanner) {
    try {
      await bannersApi.deleteImage(banner.id);
      setBanners(bs => bs.map(b => b.id === banner.id ? { ...b, imgUrl: '' } : b));
      toast('success', 'Imagem removida');
    } catch {
      toast('error', 'Erro ao remover imagem');
    }
  }

  /* ── Hero field helper ── */
  function setHero(k: string, v: string) {
    setHeroSettings(s => ({ ...s, [k]: v }));
  }

  /* ── Render ── */
  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-96">
          <Loader2 className="w-10 h-10 animate-spin text-amber-500" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      {/* Toasts */}
      <div className="fixed top-5 right-5 z-[100] flex flex-col gap-2 pointer-events-none">
        {toasts.map(t => (
          <div
            key={t.id}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg text-sm font-medium pointer-events-auto animate-in slide-in-from-right-5 fade-in duration-300 ${
              t.type === 'success' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : t.type === 'error' ? 'bg-red-50 text-red-800 border border-red-200'
              : 'bg-blue-50 text-blue-800 border border-blue-200'
            }`}
          >
            {t.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-600" />
             : t.type === 'error'  ? <AlertCircle  className="w-4 h-4 text-red-600" />
             : <Info className="w-4 h-4 text-blue-600" />}
            {t.msg}
          </div>
        ))}
      </div>

      {/* Banner Form Modal */}
      {editingBanner !== undefined && (
        <BannerForm
          banner={editingBanner}
          onSave={handleBannerSave}
          onClose={() => setEditingBanner(undefined)}
        />
      )}

      <div className="max-w-5xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Página Inicial</h1>
            <p className="text-sm text-gray-500 mt-0.5">Gerencie o conteúdo que aparece na home do site</p>
          </div>
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-2 px-4 py-2 text-sm text-amber-700 bg-amber-50 hover:bg-amber-100 rounded-xl transition-colors font-medium"
          >
            <LayoutDashboard className="w-4 h-4" /> Ver site
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-200">
          {(['hero', 'banners'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-6 py-3 text-sm font-semibold border-b-2 transition-colors -mb-px ${
                activeTab === tab
                  ? 'border-amber-500 text-amber-600'
                  : 'border-transparent text-gray-500 hover:text-gray-800 hover:border-gray-300'
              }`}
            >
              {tab === 'hero' ? 'Hero Principal' : 'Banners Carrossel'}
            </button>
          ))}
        </div>

        {/* ── TAB: Hero ── */}
        {activeTab === 'hero' && (
          <div className="space-y-8">
            {/* Image */}
            <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
              <h2 className="text-base font-semibold text-gray-800 mb-4">Imagem de Fundo</h2>
              <ImageUploadBox
                label="Foto do Hero"
                hint="Recomendado: 1920×1080px, formato horizontal. Preferencialmente mostrando um homem confiante."
                currentUrl={heroSettings['home.hero_image_url'] as string ?? ''}
                uploading={heroUploading}
                onFile={handleHeroUpload}
                onDelete={handleHeroDeleteImage}
              />
              {!(heroSettings['home.hero_image_url'] as string) && (
                <div className="mt-3 flex items-start gap-2 p-3 bg-blue-50 rounded-xl text-xs text-blue-700">
                  <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  Sem imagem personalizada, será exibida a foto padrão do site.
                </div>
              )}
            </section>

            {/* Texts */}
            <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5">
              <h2 className="text-base font-semibold text-gray-800">Textos do Hero</h2>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Badge</label>
                <input
                  value={heroSettings['home.hero_badge'] as string ?? ''}
                  onChange={e => setHero('home.hero_badge', e.target.value)}
                  placeholder="Próteses Capilares Premium"
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Título Principal</label>
                <textarea
                  value={heroSettings['home.hero_title'] as string ?? ''}
                  onChange={e => setHero('home.hero_title', e.target.value)}
                  rows={2}
                  placeholder="Recupere sua confiança e naturalidade"
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all resize-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Subtítulo</label>
                <textarea
                  value={heroSettings['home.hero_subtitle'] as string ?? ''}
                  onChange={e => setHero('home.hero_subtitle', e.target.value)}
                  rows={3}
                  placeholder="Descreva brevemente os benefícios da Interhair Look..."
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all resize-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Prova social</label>
                <input
                  value={heroSettings['home.social_proof_text'] as string ?? ''}
                  onChange={e => setHero('home.social_proof_text', e.target.value)}
                  placeholder="+800 clientes satisfeitos"
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all"
                />
              </div>
            </section>

            {/* CTAs */}
            <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5">
              <h2 className="text-base font-semibold text-gray-800">Botões de Ação (CTAs)</h2>
              <div className="grid grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Botão Primário — Texto</label>
                  <input
                    value={heroSettings['home.hero_cta_primary_text'] as string ?? ''}
                    onChange={e => setHero('home.hero_cta_primary_text', e.target.value)}
                    placeholder="Ver Produtos"
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Botão Primário — Link</label>
                  <input
                    value={heroSettings['home.hero_cta_primary_href'] as string ?? ''}
                    onChange={e => setHero('home.hero_cta_primary_href', e.target.value)}
                    placeholder="/produtos"
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Botão Secundário — Texto</label>
                  <input
                    value={heroSettings['home.hero_cta_secondary_text'] as string ?? ''}
                    onChange={e => setHero('home.hero_cta_secondary_text', e.target.value)}
                    placeholder="Saiba Mais"
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Botão Secundário — Link</label>
                  <input
                    value={heroSettings['home.hero_cta_secondary_href'] as string ?? ''}
                    onChange={e => setHero('home.hero_cta_secondary_href', e.target.value)}
                    placeholder="/sobre"
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all"
                  />
                </div>
              </div>
            </section>

            {/* Save Hero */}
            <div className="flex justify-end">
              <button
                onClick={saveHeroSettings}
                disabled={heroSaving}
                className="flex items-center gap-2 px-8 py-3 bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold rounded-xl shadow-sm transition-all disabled:opacity-50"
              >
                {heroSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {heroSaving ? 'Salvando...' : 'Salvar configurações do Hero'}
              </button>
            </div>
          </div>
        )}

        {/* ── TAB: Banners ── */}
        {activeTab === 'banners' && (
          <div className="space-y-6">
            {/* Toolbar */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-500">{banners.length} banner{banners.length !== 1 ? 's' : ''} cadastrado{banners.length !== 1 ? 's' : ''}</span>
                {reordering && <span className="flex items-center gap-1 text-xs text-amber-600"><Loader2 className="w-3 h-3 animate-spin" /> Salvando ordem...</span>}
              </div>
              <div className="flex gap-3">
                <button
                  onClick={reloadBanners}
                  disabled={bannersLoading}
                  className="flex items-center gap-2 px-4 py-2 text-sm text-gray-600 hover:text-gray-900 border border-gray-200 rounded-xl hover:border-gray-300 transition-all"
                >
                  <RefreshCw className={`w-4 h-4 ${bannersLoading ? 'animate-spin' : ''}`} />
                </button>
                <button
                  onClick={() => setEditingBanner(null)}
                  className="flex items-center gap-2 px-5 py-2 bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold rounded-xl transition-all shadow-sm"
                >
                  <Plus className="w-4 h-4" /> Novo Banner
                </button>
              </div>
            </div>

            {/* Banners list */}
            {bannersLoading ? (
              <div className="flex justify-center py-20">
                <Loader2 className="w-8 h-8 animate-spin text-amber-500" />
              </div>
            ) : banners.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <ImageIcon className="w-16 h-16 text-gray-200 mb-4" />
                <h3 className="text-gray-600 font-semibold mb-1">Nenhum banner cadastrado</h3>
                <p className="text-sm text-gray-400 mb-6">Crie o primeiro banner para exibir no carrossel da home</p>
                <button
                  onClick={() => setEditingBanner(null)}
                  className="flex items-center gap-2 px-6 py-2.5 bg-amber-500 text-white text-sm font-semibold rounded-xl hover:bg-amber-600 transition-colors"
                >
                  <Plus className="w-4 h-4" /> Criar primeiro banner
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {banners.map((b, idx) => (
                  <div
                    key={b.id}
                    className={`bg-white rounded-2xl border shadow-sm transition-all ${
                      b.active ? 'border-gray-100' : 'border-dashed border-gray-200 opacity-70'
                    }`}
                  >
                    <div className="flex gap-4 p-5">
                      {/* Image thumbnail */}
                      <div className="flex-shrink-0 w-40 h-28 rounded-xl overflow-hidden bg-gradient-to-br from-gray-100 to-gray-200 relative group">
                        {b.imgUrl ? (
                          <>
                            <img src={resolveImgUrl(b.imgUrl)} alt={b.title} className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5">
                              <button
                                onClick={() => document.getElementById(`banner-img-${b.id}`)?.click()}
                                className="p-1.5 bg-white rounded-lg text-gray-800 hover:bg-gray-100"
                                title="Trocar"
                              >
                                <Upload className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleBannerImageDelete(b)}
                                className="p-1.5 bg-red-500 rounded-lg text-white hover:bg-red-600"
                                title="Remover"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </>
                        ) : (
                          <button
                            onClick={() => document.getElementById(`banner-img-${b.id}`)?.click()}
                            className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-gray-400 hover:text-amber-600 transition-colors"
                          >
                            {uploadingBanner === b.id
                              ? <Loader2 className="w-6 h-6 animate-spin text-amber-500" />
                              : <Upload className="w-6 h-6" />
                            }
                            <span className="text-[10px] font-medium">Adicionar foto</span>
                          </button>
                        )}
                        <input
                          id={`banner-img-${b.id}`}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={e => { const f = e.target.files?.[0]; if (f) handleBannerImageUpload(b, f); e.target.value = ''; }}
                        />
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div className="flex-1">
                            {b.badge && (
                              <span className="inline-block text-[10px] font-semibold uppercase tracking-widest text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full mb-1.5">
                                {b.badge}
                              </span>
                            )}
                            <h3 className="font-semibold text-gray-900 text-sm leading-snug line-clamp-2">{b.title}</h3>
                          </div>
                          <div className="flex items-center gap-1 flex-shrink-0">
                            {/* Reorder */}
                            <button
                              onClick={() => moveBanner(idx, -1)}
                              disabled={idx === 0 || reordering}
                              className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-30"
                              title="Mover para cima"
                            >
                              <ChevronUp className="w-4 h-4 text-gray-500" />
                            </button>
                            <button
                              onClick={() => moveBanner(idx, 1)}
                              disabled={idx === banners.length - 1 || reordering}
                              className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-30"
                              title="Mover para baixo"
                            >
                              <ChevronDown className="w-4 h-4 text-gray-500" />
                            </button>
                            {/* Toggle */}
                            <button
                              onClick={() => handleBannerToggle(b)}
                              className={`p-1.5 rounded-lg transition-colors ${b.active ? 'hover:bg-amber-50 text-amber-600' : 'hover:bg-gray-100 text-gray-400'}`}
                              title={b.active ? 'Desativar' : 'Ativar'}
                            >
                              {b.active ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                            </button>
                            {/* Edit */}
                            <button
                              onClick={() => setEditingBanner(b)}
                              className="p-1.5 hover:bg-blue-50 text-blue-600 rounded-lg transition-colors"
                              title="Editar"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            {/* Delete */}
                            <button
                              onClick={() => handleBannerDelete(b.id)}
                              className="p-1.5 hover:bg-red-50 text-red-500 rounded-lg transition-colors"
                              title="Excluir"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {b.subtitle && (
                          <p className="text-xs text-gray-500 line-clamp-2 mb-2">{b.subtitle}</p>
                        )}

                        <div className="flex items-center gap-3 flex-wrap">
                          {b.ctaText && (
                            <span className="text-xs text-gray-400">
                              Botão: <span className="font-medium text-gray-600">{b.ctaText}</span> → {b.ctaHref}
                            </span>
                          )}
                          <span className={`inline-flex items-center gap-1 text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full ${
                            b.active ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'
                          }`}>
                            {b.active ? 'Ativo' : 'Inativo'}
                          </span>
                          <span className="text-[10px] text-gray-400 bg-gray-50 px-2 py-0.5 rounded-full">
                            Align: {b.align === 'left' ? 'Esquerda' : 'Direita'}
                          </span>
                          <span className="text-[10px] text-gray-400 bg-gray-50 px-2 py-0.5 rounded-full">
                            #{idx + 1}
                          </span>
                        </div>
                      </div>

                      {/* Drag handle visual */}
                      <div className="flex-shrink-0 flex items-center text-gray-200 cursor-grab">
                        <GripVertical className="w-5 h-5" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-start gap-2 p-4 bg-blue-50 rounded-xl text-xs text-blue-700">
              <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>
                Os banners ativos aparecem no carrossel rotativo da home. Use as setas para reordenar.
                Banners sem imagem exibirão um gradiente de fundo.
              </span>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}

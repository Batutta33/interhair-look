import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import AdminLayout from '@/components/admin-layout';
import { api, Video } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';

const EMPTY_FORM: { title: string; youtubeId: string; description: string; accessLevel: 'free' | 'exclusive'; sortOrder: number } =
  { title: '', youtubeId: '', description: '', accessLevel: 'free', sortOrder: 0 };

function extractYoutubeId(input: string): string {
  if (!input) return '';
  const match = input.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([a-zA-Z0-9_-]{11})/);
  return match ? match[1] : input.trim();
}

export default function VideosPage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [form, setForm]             = useState<typeof EMPTY_FORM>(EMPTY_FORM);
  const [editing, setEditing]       = useState<Video | null>(null);
  const [showForm, setShowForm]     = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const { data: videos = [], isLoading } = useQuery({
    queryKey: ['admin-videos'],
    queryFn:  () => api.videos.list(),
  });

  const createMutation = useMutation({
    mutationFn: (body: typeof EMPTY_FORM) =>
      api.videos.create({ ...body, youtubeId: extractYoutubeId(body.youtubeId) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-videos'] });
      setShowForm(false);
      setForm(EMPTY_FORM);
      toast({ title: 'Vídeo adicionado com sucesso!' });
    },
    onError: (e: Error) => toast({ title: 'Erro', description: e.message, variant: 'destructive' }),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: typeof EMPTY_FORM }) =>
      api.videos.update(id, { ...body, youtubeId: extractYoutubeId(body.youtubeId) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-videos'] });
      setEditing(null);
      setForm(EMPTY_FORM);
      toast({ title: 'Vídeo atualizado!' });
    },
    onError: (e: Error) => toast({ title: 'Erro', description: e.message, variant: 'destructive' }),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      api.videos.update(id, { active } as unknown as Partial<Video>),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-videos'] }),
    onError: (e: Error) => toast({ title: 'Erro', description: e.message, variant: 'destructive' }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.videos.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-videos'] });
      setDeletingId(null);
      toast({ title: 'Vídeo removido.' });
    },
    onError: (e: Error) => toast({ title: 'Erro', description: e.message, variant: 'destructive' }),
  });

  function startEdit(v: Video) {
    setEditing(v);
    setForm({
      title:       v.title,
      youtubeId:   v.youtubeId,
      description: v.description,
      accessLevel: v.accessLevel ?? 'free',
      sortOrder:   v.sortOrder,
    });
    setShowForm(false);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (editing) {
      updateMutation.mutate({ id: editing.id, body: form });
    } else {
      createMutation.mutate(form);
    }
  }

  const isSaving = createMutation.isPending || updateMutation.isPending;
  const formOpen = showForm || editing !== null;

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Vídeos</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Gerencie os vídeos exibidos na loja
            </p>
          </div>
          <button
            onClick={() => { setShowForm(true); setEditing(null); setForm(EMPTY_FORM); }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium gold-gradient text-white shadow-sm hover:opacity-90 transition-opacity"
          >
            <span>＋</span> Adicionar vídeo
          </button>
        </div>

        {/* Form panel */}
        {formOpen && (
          <form onSubmit={handleSubmit} className="border border-border rounded-xl bg-card shadow-sm p-5 space-y-4">
            <h2 className="font-semibold text-foreground">{editing ? 'Editar vídeo' : 'Novo vídeo'}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Título *</label>
                <input
                  required
                  value={form.title}
                  onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                  className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  placeholder="Ex: Como usar uma prótese capilar"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">ID ou URL do YouTube *</label>
                <input
                  required
                  value={form.youtubeId}
                  onChange={e => setForm(f => ({ ...f, youtubeId: e.target.value }))}
                  className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  placeholder="dQw4w9WgXcQ ou https://youtu.be/..."
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-muted-foreground mb-1">Descrição</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                  className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                  placeholder="Breve descrição do vídeo..."
                />
              </div>

              {/* Access level */}
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Nível de acesso</label>
                <div className="flex rounded-lg border border-border overflow-hidden">
                  {(['free', 'exclusive'] as const).map(level => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setForm(f => ({ ...f, accessLevel: level }))}
                      className={`flex-1 py-2 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                        form.accessLevel === level
                          ? level === 'exclusive'
                            ? 'text-white'
                            : 'bg-emerald-600 text-white'
                          : 'bg-background text-muted-foreground hover:bg-muted'
                      }`}
                      style={form.accessLevel === level && level === 'exclusive'
                        ? { background: '#c9a227' }
                        : {}}
                    >
                      {level === 'exclusive' && (
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                          <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0110 0v4" />
                        </svg>
                      )}
                      {level === 'free' ? 'Acesso Livre' : 'Exclusivo'}
                    </button>
                  ))}
                </div>
                {form.accessLevel === 'exclusive' && (
                  <p className="text-[11px] text-muted-foreground mt-1.5 flex items-center gap-1">
                    <svg className="w-3 h-3 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <circle cx="12" cy="12" r="10"/><path d="M12 8v4m0 4h.01"/>
                    </svg>
                    Visível apenas para usuários com permissão exclusiva (admin / manager).
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Ordem de exibição</label>
                <input
                  type="number"
                  min={0}
                  value={form.sortOrder}
                  onChange={e => setForm(f => ({ ...f, sortOrder: Number(e.target.value) }))}
                  className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
            </div>

            {form.youtubeId && (
              <div className="aspect-video w-full max-w-sm rounded-lg overflow-hidden border border-border">
                <iframe
                  src={`https://www.youtube.com/embed/${extractYoutubeId(form.youtubeId)}`}
                  className="w-full h-full"
                  allowFullScreen
                  title="Preview"
                />
              </div>
            )}

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={isSaving}
                className="px-5 py-2 rounded-lg text-sm font-medium gold-gradient text-white disabled:opacity-50"
              >
                {isSaving ? 'Salvando…' : editing ? 'Salvar alterações' : 'Adicionar vídeo'}
              </button>
              <button
                type="button"
                onClick={() => { setShowForm(false); setEditing(null); setForm(EMPTY_FORM); }}
                className="px-5 py-2 rounded-lg text-sm font-medium border border-border hover:bg-muted transition-colors"
              >
                Cancelar
              </button>
            </div>
          </form>
        )}

        {/* Video list */}
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (videos as Video[]).length === 0 ? (
          <div className="border border-dashed border-border rounded-xl text-center py-16">
            <div className="text-5xl mb-4">🎬</div>
            <p className="text-muted-foreground">Nenhum vídeo cadastrado.</p>
            <button
              onClick={() => setShowForm(true)}
              className="mt-4 text-sm text-primary hover:underline"
            >
              Adicionar o primeiro vídeo
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {(videos as Video[]).map((v: Video) => (
              <div key={v.id} className={`border rounded-xl bg-card overflow-hidden shadow-sm transition-opacity ${v.status === 'inactive' ? 'opacity-60' : ''}`}>
                <div className="aspect-video relative">
                  <img
                    src={v.thumbUrl}
                    alt={v.title}
                    className="w-full h-full object-cover"
                    onError={e => { (e.currentTarget as HTMLImageElement).src = 'https://placehold.co/480x270?text=Vídeo'; }}
                  />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                    <div className="w-12 h-12 rounded-full bg-white/90 flex items-center justify-center">
                      <svg className="w-5 h-5 text-gray-800 ml-0.5" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M8 5v14l11-7z"/>
                      </svg>
                    </div>
                  </div>

                  {/* Status badge */}
                  {v.status === 'inactive' && (
                    <div className="absolute top-2 right-2 bg-amber-500 text-white text-xs px-2 py-0.5 rounded-full font-medium">
                      Inativo
                    </div>
                  )}

                  {/* Access level badge */}
                  <div className={`absolute top-2 left-2 text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                    v.accessLevel === 'exclusive' ? 'text-white' : 'bg-emerald-600 text-white'
                  }`} style={v.accessLevel === 'exclusive' ? { background: '#c9a227' } : {}}>
                    {v.accessLevel === 'exclusive' ? (
                      <>
                        <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                          <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0110 0v4" />
                        </svg>
                        Exclusivo
                      </>
                    ) : 'Livre'}
                  </div>
                </div>
                <div className="p-4">
                  <h3 className="font-semibold text-sm text-foreground truncate">{v.title}</h3>
                  {v.description && (
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{v.description}</p>
                  )}
                  <div className="flex items-center gap-2 mt-3">
                    <button
                      onClick={() => startEdit(v)}
                      className="flex-1 py-1.5 text-xs border border-border rounded-lg hover:bg-muted transition-colors font-medium"
                    >
                      Editar
                    </button>
                    <button
                      onClick={() => toggleMutation.mutate({ id: v.id, active: v.status !== 'active' })}
                      className={`flex-1 py-1.5 text-xs border rounded-lg transition-colors font-medium ${v.status === 'active' ? 'border-amber-300 text-amber-700 hover:bg-amber-50' : 'border-emerald-300 text-emerald-700 hover:bg-emerald-50'}`}
                    >
                      {v.status === 'active' ? 'Desativar' : 'Ativar'}
                    </button>
                    <button
                      onClick={() => setDeletingId(v.id)}
                      className="py-1.5 px-2.5 text-xs border border-destructive/40 text-destructive rounded-lg hover:bg-destructive/10 transition-colors"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Delete confirm modal */}
        {deletingId && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-card rounded-2xl shadow-2xl p-6 max-w-sm w-full border border-border">
              <h3 className="font-bold text-lg text-foreground">Remover vídeo?</h3>
              <p className="text-sm text-muted-foreground mt-2">
                Esta ação não pode ser desfeita.
              </p>
              <div className="flex gap-3 mt-5">
                <button
                  onClick={() => deleteMutation.mutate(deletingId)}
                  disabled={deleteMutation.isPending}
                  className="flex-1 py-2 rounded-lg bg-destructive text-destructive-foreground text-sm font-medium disabled:opacity-50"
                >
                  {deleteMutation.isPending ? 'Removendo…' : 'Sim, remover'}
                </button>
                <button
                  onClick={() => setDeletingId(null)}
                  className="flex-1 py-2 rounded-lg border border-border text-sm hover:bg-muted transition-colors"
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}

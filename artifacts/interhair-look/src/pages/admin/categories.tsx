import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import AdminLayout from '@/components/admin-layout';
import { categoryApi, type Category } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';

const EMPTY_FORM = {
  name: '',
  slug: '',
  description: '',
  sortOrder: 0,
};

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s_]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 60);
}

export default function CategoriesPage() {
  const qc      = useQueryClient();
  const { toast } = useToast();

  const [form, setForm]             = useState<typeof EMPTY_FORM>(EMPTY_FORM);
  const [editing, setEditing]       = useState<Category | null>(null);
  const [showForm, setShowForm]     = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [autoSlug, setAutoSlug]     = useState(true);

  const { data: categories = [], isLoading } = useQuery({
    queryKey: ['admin-categories'],
    queryFn:  categoryApi.list,
  });

  const createMutation = useMutation({
    mutationFn: (body: typeof EMPTY_FORM) =>
      categoryApi.create({
        name:        body.name,
        slug:        body.slug || undefined,
        description: body.description,
        sortOrder:   body.sortOrder,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-categories'] });
      setShowForm(false);
      setForm(EMPTY_FORM);
      setAutoSlug(true);
      toast({ title: 'Categoria criada com sucesso!' });
    },
    onError: (e: Error) => toast({ title: 'Erro', description: e.message, variant: 'destructive' }),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: typeof EMPTY_FORM }) =>
      categoryApi.update(id, {
        name:        body.name,
        slug:        body.slug || undefined,
        description: body.description,
        sortOrder:   body.sortOrder,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-categories'] });
      setEditing(null);
      setForm(EMPTY_FORM);
      toast({ title: 'Categoria atualizada!' });
    },
    onError: (e: Error) => toast({ title: 'Erro', description: e.message, variant: 'destructive' }),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      categoryApi.update(id, { active }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-categories'] });
      toast({ title: 'Status da categoria atualizado.' });
    },
    onError: (e: Error) => toast({ title: 'Erro', description: e.message, variant: 'destructive' }),
  });

  const deleteMutation = useMutation({
    mutationFn: categoryApi.delete,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-categories'] });
      setDeletingId(null);
      toast({ title: 'Categoria excluída.' });
    },
    onError: (e: Error) => toast({ title: 'Erro', description: e.message, variant: 'destructive' }),
  });

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setAutoSlug(true);
    setShowForm(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setForm({
      name:        cat.name,
      slug:        cat.slug,
      description: cat.description,
      sortOrder:   cat.sortOrder,
    });
    setAutoSlug(false);
    setShowForm(true);
  };

  const handleNameChange = (name: string) => {
    if (autoSlug && !editing) {
      setForm(f => ({ ...f, name, slug: slugify(name) }));
    } else {
      setForm(f => ({ ...f, name }));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editing) {
      updateMutation.mutate({ id: editing.id, body: form });
    } else {
      createMutation.mutate(form);
    }
  };

  const isBusy = createMutation.isPending || updateMutation.isPending;

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Categorias</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Gerencie as categorias de produtos da loja
            </p>
          </div>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white gold-gradient shadow-sm hover:opacity-90 transition-all"
          >
            + Nova Categoria
          </button>
        </div>

        {/* Form modal */}
        {showForm && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
            <div className="bg-card rounded-2xl shadow-2xl border border-border w-full max-w-lg">
              <div className="px-6 py-4 border-b border-border flex items-center justify-between">
                <h2 className="font-bold text-foreground">
                  {editing ? 'Editar Categoria' : 'Nova Categoria'}
                </h2>
                <button
                  onClick={() => setShowForm(false)}
                  className="text-muted-foreground hover:text-foreground transition-colors text-lg leading-none"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-4">
                {/* Name */}
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">
                    Nome <span className="text-destructive">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={e => handleNameChange(e.target.value)}
                    placeholder="Ex: Peruca de Cabelo Humano"
                    className="w-full px-3 py-2 rounded-xl border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>

                {/* Slug */}
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">
                    Slug
                    <span className="text-xs text-muted-foreground ml-1">(auto-gerado se vazio)</span>
                  </label>
                  <input
                    type="text"
                    value={form.slug}
                    onChange={e => {
                      setAutoSlug(false);
                      setForm(f => ({ ...f, slug: e.target.value }));
                    }}
                    placeholder="peruca_cabelo_humano"
                    className="w-full px-3 py-2 rounded-xl border border-input bg-background text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Apenas letras minúsculas, dígitos e underscores
                  </p>
                </div>

                {/* Description */}
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Descrição</label>
                  <textarea
                    rows={3}
                    value={form.description}
                    onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                    placeholder="Breve descrição da categoria..."
                    className="w-full px-3 py-2 rounded-xl border border-input bg-background text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>

                {/* Sort order */}
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">
                    Ordem de exibição
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.sortOrder}
                    onChange={e => setForm(f => ({ ...f, sortOrder: parseInt(e.target.value) || 0 }))}
                    className="w-32 px-3 py-2 rounded-xl border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="flex-1 px-4 py-2 rounded-xl border border-border text-sm font-medium text-foreground hover:bg-muted/50 transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isBusy}
                    className="flex-1 px-4 py-2 rounded-xl text-sm font-semibold text-white gold-gradient shadow-sm hover:opacity-90 disabled:opacity-50 transition-all"
                  >
                    {isBusy ? 'Salvando…' : editing ? 'Salvar Alterações' : 'Criar Categoria'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Delete confirm dialog */}
        {deletingId && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
            <div className="bg-card rounded-2xl shadow-2xl border border-border p-6 w-full max-w-sm text-center space-y-4">
              <div className="text-4xl">⚠️</div>
              <h2 className="font-bold text-foreground">Excluir categoria?</h2>
              <p className="text-sm text-muted-foreground">
                Esta ação é irreversível. Produtos com esta categoria não serão afetados.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setDeletingId(null)}
                  className="flex-1 px-4 py-2 rounded-xl border border-border text-sm font-medium hover:bg-muted/50 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => deleteMutation.mutate(deletingId)}
                  disabled={deleteMutation.isPending}
                  className="flex-1 px-4 py-2 rounded-xl bg-destructive text-destructive-foreground text-sm font-semibold hover:bg-destructive/90 disabled:opacity-50 transition-colors"
                >
                  {deleteMutation.isPending ? 'Excluindo…' : 'Excluir'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Categories table / cards */}
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : categories.length === 0 ? (
          <div className="text-center py-20 text-muted-foreground">
            <div className="text-5xl mb-4">◇</div>
            <p className="text-lg font-medium">Nenhuma categoria cadastrada</p>
            <p className="text-sm mt-1">Crie sua primeira categoria para organizar os produtos</p>
          </div>
        ) : (
          <div className="bg-card rounded-2xl border border-border overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40">
                  <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Nome</th>
                  <th className="text-left px-4 py-3 font-semibold text-muted-foreground hidden md:table-cell">Slug</th>
                  <th className="text-left px-4 py-3 font-semibold text-muted-foreground hidden lg:table-cell">Descrição</th>
                  <th className="text-center px-4 py-3 font-semibold text-muted-foreground w-20">Ordem</th>
                  <th className="text-center px-4 py-3 font-semibold text-muted-foreground w-24">Status</th>
                  <th className="px-4 py-3 w-28"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {categories.map(cat => (
                  <tr key={cat.id} className="hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3 font-medium text-foreground">{cat.name}</td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      <code className="text-xs bg-muted px-1.5 py-0.5 rounded font-mono">{cat.slug}</code>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground hidden lg:table-cell max-w-xs truncate">
                      {cat.description || <span className="italic text-muted-foreground/50">—</span>}
                    </td>
                    <td className="px-4 py-3 text-center text-muted-foreground">{cat.sortOrder}</td>
                    <td className="px-4 py-3 text-center">
                      <button
                        onClick={() => toggleMutation.mutate({ id: cat.id, active: cat.status !== 'active' })}
                        disabled={toggleMutation.isPending}
                        className={[
                          'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold transition-all',
                          cat.status === 'active'
                            ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200'
                            : 'bg-gray-100 text-gray-500 hover:bg-gray-200',
                        ].join(' ')}
                        title={cat.status === 'active' ? 'Clique para desativar' : 'Clique para ativar'}
                      >
                        {cat.status === 'active' ? '● Ativo' : '○ Inativo'}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 justify-end">
                        <button
                          onClick={() => openEdit(cat)}
                          className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                          title="Editar"
                        >
                          ✏️
                        </button>
                        <button
                          onClick={() => setDeletingId(cat.id)}
                          className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                          title="Excluir"
                        >
                          🗑️
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}

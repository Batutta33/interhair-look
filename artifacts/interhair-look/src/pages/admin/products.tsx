import { useEffect, useState } from 'react';
import AdminLayout from '@/components/admin-layout';
import { api, categoryApi, Product, Category } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import ImageManager from '@/components/image-manager';

const emptyForm = {
  name: '', description: '', price: '', originalPrice: '', category: '', stock: '', images: [] as string[],
};

function formatBRL(n: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n);
}

export default function ProductsPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('products:manage');

  const [products, setProducts] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('');
  const [onlyActive, setOnlyActive] = useState(false);
  const [search, setSearch] = useState('');

  const [categories, setCategories] = useState<Category[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.products.list({ category: category || undefined, active: onlyActive });
      setProducts(res.data);
      setTotal(res.total);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    categoryApi.list().then(setCategories).catch(() => {});
  }, []);

  useEffect(() => { load(); }, [category, onlyActive]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({
      name: p.name,
      description: p.description,
      price: String(p.price),
      originalPrice: p.originalPrice != null ? String(p.originalPrice) : '',
      category: p.category,
      stock: String(p.stock),
      images: p.images,
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      const body = {
        name: form.name,
        description: form.description,
        price: parseFloat(form.price),
        originalPrice: form.originalPrice ? parseFloat(form.originalPrice) : null,
        category: form.category,
        stock: parseInt(form.stock),
        images: form.images,
      };

      if (editing) {
        await api.products.update(editing.id, body);
      } else {
        await api.products.create(body);
      }

      setModalOpen(false);
      await load();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Erro ao salvar');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (p: Product) => {
    try {
      await api.products.update(p.id, { active: p.status === 'inactive' } as Partial<Product>);
      await load();
    } catch {}
  };

  const handleDelete = async (p: Product) => {
    if (!confirm(`Deletar "${p.name}"?`)) return;
    try {
      await api.products.delete(p.id);
      await load();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Erro ao deletar');
    }
  };

  const filtered = products.filter(p =>
    !search || p.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <AdminLayout>
      <div className="max-w-6xl mx-auto space-y-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold" style={{ fontFamily: 'var(--app-font-serif)' }}>Produtos</h1>
            <p className="text-muted-foreground text-sm">{total} produtos no total</p>
          </div>
          {canManage && (
            <button
              onClick={openCreate}
              className="gold-gradient text-white font-medium px-4 py-2 rounded-lg text-sm shadow hover:opacity-90 transition-opacity"
            >
              + Novo Produto
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-3">
          <input
            type="search"
            placeholder="Buscar produto..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="px-3 py-2 border border-input rounded-lg bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring w-48"
          />
          <select
            value={category}
            onChange={e => setCategory(e.target.value)}
            className="px-3 py-2 border border-input rounded-lg bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="">Todas categorias</option>
            {categories.map(c => <option key={c.id} value={c.slug}>{c.name}</option>)}
          </select>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={onlyActive}
              onChange={e => setOnlyActive(e.target.checked)}
              className="rounded"
            />
            Só ativos
          </label>
        </div>

        <div className="bg-card border border-card-border rounded-xl overflow-hidden shadow-sm">
          {loading ? (
            <div className="p-8 text-center text-muted-foreground text-sm">Carregando...</div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground text-sm">Nenhum produto encontrado.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/50">
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Produto</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Categoria</th>
                    <th className="text-right px-4 py-3 font-medium text-muted-foreground">Preço</th>
                    <th className="text-center px-4 py-3 font-medium text-muted-foreground">Estoque</th>
                    <th className="text-center px-4 py-3 font-medium text-muted-foreground">Status</th>
                    {canManage && <th className="text-right px-4 py-3 font-medium text-muted-foreground">Ações</th>}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(p => (
                    <tr key={p.id} className="border-b border-border hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-medium">{p.name}</div>
                        <div className="text-xs text-muted-foreground line-clamp-1">{p.description}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 bg-accent text-accent-foreground rounded text-xs font-medium">
                          {p.categoryLabel}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-medium">
                        <div>{formatBRL(p.price)}</div>
                        {p.originalPrice && (
                          <div className="text-xs text-muted-foreground line-through">{formatBRL(p.originalPrice)}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`font-medium ${p.isOutOfStock ? 'text-destructive' : p.isLowStock ? 'text-yellow-600' : ''}`}>
                          {p.stock}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${p.status === 'active' ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300' : 'bg-muted text-muted-foreground'}`}>
                          {p.status === 'active' ? 'Ativo' : 'Inativo'}
                        </span>
                      </td>
                      {canManage && (
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => openEdit(p)}
                              className="text-xs px-2 py-1 border border-border rounded hover:bg-accent transition-colors"
                            >
                              Editar
                            </button>
                            <button
                              onClick={() => handleToggleStatus(p)}
                              className="text-xs px-2 py-1 border border-border rounded hover:bg-accent transition-colors"
                            >
                              {p.status === 'active' ? 'Desativar' : 'Ativar'}
                            </button>
                            <button
                              onClick={() => handleDelete(p)}
                              className="text-xs px-2 py-1 border border-destructive/40 text-destructive rounded hover:bg-destructive/10 transition-colors"
                            >
                              Excluir
                            </button>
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

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-card border border-card-border rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-border">
              <h2 className="font-semibold">{editing ? 'Editar Produto' : 'Novo Produto'}</h2>
              <button onClick={() => setModalOpen(false)} className="text-muted-foreground hover:text-foreground">✕</button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-4">
              {formError && (
                <div className="bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-lg p-3">
                  {formError}
                </div>
              )}
              <div>
                <label className="block text-sm font-medium mb-1">Nome *</label>
                <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  className="w-full px-3 py-2 border border-input rounded-lg bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  required />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Descrição</label>
                <textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                  rows={3}
                  className="w-full px-3 py-2 border border-input rounded-lg bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-none" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1">Preço (R$) *</label>
                  <input type="number" step="0.01" min="0" value={form.price}
                    onChange={e => setForm(f => ({ ...f, price: e.target.value }))}
                    className="w-full px-3 py-2 border border-input rounded-lg bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    required />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Preço Original</label>
                  <input type="number" step="0.01" min="0" value={form.originalPrice}
                    onChange={e => setForm(f => ({ ...f, originalPrice: e.target.value }))}
                    className="w-full px-3 py-2 border border-input rounded-lg bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    placeholder="Opcional" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1">Categoria *</label>
                  <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                    className="w-full px-3 py-2 border border-input rounded-lg bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    required>
                    <option value="">Selecionar...</option>
                    {categories.map(c => <option key={c.id} value={c.slug}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Estoque *</label>
                  <input type="number" min="0" value={form.stock}
                    onChange={e => setForm(f => ({ ...f, stock: e.target.value }))}
                    className="w-full px-3 py-2 border border-input rounded-lg bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    required />
                </div>
              </div>
              <ImageManager
                images={form.images}
                onChange={urls => setForm(f => ({ ...f, images: urls }))}
              />
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setModalOpen(false)}
                  className="px-4 py-2 border border-border rounded-lg text-sm hover:bg-accent transition-colors">
                  Cancelar
                </button>
                <button type="submit" disabled={saving}
                  className="gold-gradient text-white font-medium px-4 py-2 rounded-lg text-sm shadow hover:opacity-90 transition-opacity disabled:opacity-60">
                  {saving ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}

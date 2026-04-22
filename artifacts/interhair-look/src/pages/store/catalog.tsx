import { useState } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import StoreLayout from "@/components/store-layout";
import { listPublicProducts, resolveImgUrl, type Product } from "@/lib/api";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";
const pub = (path: string) => `${BASE}${path}`;

const CATEGORIES = [
  { value: "", label: "Todos" },
  { value: "peruca_natural", label: "Peruca Natural" },
  { value: "peruca_sintetica", label: "Peruca Sintética" },
  { value: "protese_capilar", label: "Prótese Capilar" },
  { value: "franja", label: "Franja" },
  { value: "aplique", label: "Aplique" },
  { value: "outros", label: "Outros" },
];

function ProductCard({ product }: { product: Product }) {
  const rawImage = product.images?.[0] ?? "";
  const img = rawImage
    ? (rawImage.startsWith("http") || rawImage.startsWith("static:") || rawImage.startsWith("/uploads/")
      ? resolveImgUrl(rawImage)
      : pub(`/${rawImage.replace(/^\/+/, "")}`))
    : null;

  return (
    <Link href={`/produtos/${product.id}`}>
      <div className="group bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 cursor-pointer border border-gray-100 hover:-translate-y-1">
        <div className="aspect-square overflow-hidden relative bg-gradient-to-br from-stone-50 to-stone-100">
          {img ? (
            <img
              src={img}
              alt={product.name}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              loading="lazy"
              decoding="async"
              onError={e => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-5xl opacity-20">👑</div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/15 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
          {product.stock === 0 && (
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
              <span className="text-white font-semibold text-sm bg-black/60 px-3 py-1 rounded-full">Esgotado</span>
            </div>
          )}
          {product.stock > 0 && product.stock <= 5 && (
            <span className="absolute top-2 left-2 text-xs font-semibold px-2 py-1 rounded-full"
              style={{ background: "rgba(201,162,39,0.9)", color: "#1a1a1a" }}>
              Últimas unidades
            </span>
          )}
        </div>
        <div className="p-5">
          <p className="text-xs font-medium mb-1 uppercase tracking-wider" style={{ color: "#1a3a2a" }}>
            {product.categoryLabel}
          </p>
          <h3 className="font-semibold text-gray-900 mb-1 line-clamp-1 group-hover:text-emerald-800 transition-colors">
            {product.name}
          </h3>
          <p className="text-sm text-gray-400 line-clamp-2 mb-4 min-h-[2.5rem]">{product.description}</p>
          <div className="flex items-end justify-between">
            <div>
              {product.originalPrice && product.originalPrice > product.price && (
                <p className="text-xs text-gray-400 line-through">
                  R$ {product.originalPrice.toFixed(2).replace(".", ",")}
                </p>
              )}
              <p className="text-xl font-bold" style={{ color: "#1a3a2a" }}>
                R$ {product.price.toFixed(2).replace(".", ",")}
              </p>
            </div>
            <span className="text-xs px-3 py-1.5 rounded-lg font-medium transition-colors"
              style={{ background: "#1a3a2a", color: "#c9a227" }}>
              Ver mais
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}

export default function CatalogPage() {
  const [selectedCategory, setSelectedCategory] = useState("");
  const [search, setSearch] = useState("");

  const { data: products = [], isLoading } = useQuery({
    queryKey: ["public-products", selectedCategory],
    queryFn: () => listPublicProducts({ category: selectedCategory || undefined }),
  });

  const filtered = products.filter((p) =>
    search === "" ||
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.description.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <StoreLayout>
      {/* Page header */}
      <div className="py-12 text-center" style={{ background: "linear-gradient(135deg, #1a3a2a, #0d2218)" }}>
        <h1 className="text-3xl md:text-4xl font-bold text-white mb-2">Nossos Produtos</h1>
        <p style={{ color: "rgba(255,255,255,0.65)" }} className="text-base">
          Encontre a prótese capilar perfeita para você
        </p>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-10">
        {/* Filters */}
        <div className="flex flex-col md:flex-row gap-4 mb-8">
          <input
            type="text"
            placeholder="Buscar produtos..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 shadow-sm"
            style={{ "--tw-ring-color": "#1a3a2a" } as React.CSSProperties}
          />
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.value}
                onClick={() => setSelectedCategory(cat.value)}
                className="px-4 py-2 rounded-xl text-sm font-medium transition-colors border"
                style={
                  selectedCategory === cat.value
                    ? { background: "#1a3a2a", color: "#c9a227", borderColor: "#1a3a2a" }
                    : { background: "white", color: "#4b5563", borderColor: "#e5e7eb" }
                }
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Results count */}
        {!isLoading && (
          <p className="text-sm text-gray-500 mb-6">
            {filtered.length} produto{filtered.length !== 1 ? "s" : ""} encontrado{filtered.length !== 1 ? "s" : ""}
          </p>
        )}

        {/* Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="rounded-2xl bg-gray-100 animate-pulse h-80" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20 text-gray-400">
            <div className="text-5xl mb-4">🔍</div>
            <p className="text-lg font-medium">Nenhum produto encontrado</p>
            <p className="text-sm mt-1">Tente outros termos ou categorias</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        )}
      </div>
    </StoreLayout>
  );
}

import { useState } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Truck, RefreshCw, ShieldCheck, ImageOff, AlertCircle } from "lucide-react";
import StoreLayout from "@/components/store-layout";
import { getPublicProduct, resolveImgUrl } from "@/lib/api";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";
const pub = (path: string) => `${BASE}${path}`;

interface Props {
  params: { id: string };
}

export default function ProductDetailPage({ params }: Props) {
  const [activeImg, setActiveImg] = useState(0);

  const { data: product, isLoading, isError } = useQuery({
    queryKey: ["product", params.id],
    queryFn: () => getPublicProduct(params.id),
    enabled: !!params.id,
  });

  if (isLoading) {
    return (
      <StoreLayout>
        <div className="max-w-4xl mx-auto px-4 py-20 flex justify-center">
          <div className="w-8 h-8 border-2 border-t-transparent rounded-full animate-spin"
            style={{ borderColor: "#1a3a2a", borderTopColor: "transparent" }} />
        </div>
      </StoreLayout>
    );
  }

  if (isError || !product) {
    return (
      <StoreLayout>
        <div className="max-w-4xl mx-auto px-4 py-20 text-center">
          <AlertCircle className="mx-auto mb-4 text-gray-300" size={56} strokeWidth={1.2} />
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Produto não encontrado</h2>
          <p className="text-gray-500 mb-6">Este produto pode ter sido removido ou o link está incorreto.</p>
          <Link href="/produtos">
            <button className="px-6 py-3 rounded-xl font-semibold text-white"
              style={{ background: "#1a3a2a" }}>
              Voltar ao Catálogo
            </button>
          </Link>
        </div>
      </StoreLayout>
    );
  }

  const hasDiscount = product.originalPrice && product.originalPrice > product.price;
  const discountPct = hasDiscount
    ? Math.round((1 - product.price / product.originalPrice!) * 100)
    : 0;

  const images: string[] = (product.images ?? []).map((img: string) => {
    if (img.startsWith("http") || img.startsWith("static:") || img.startsWith("/uploads/")) {
      return resolveImgUrl(img);
    }
    return pub(`/${img.replace(/^\/+/, "")}`);
  });

  const guarantees = [
    { icon: <Truck size={20} />, label: "Frete Grátis" },
    { icon: <RefreshCw size={20} />, label: "Troca Fácil" },
    { icon: <ShieldCheck size={20} />, label: "Compra Segura" },
  ];

  return (
    <StoreLayout>
      {/* Breadcrumb */}
      <div className="max-w-5xl mx-auto px-4 pt-6 pb-2">
        <nav className="text-sm text-gray-500 flex items-center gap-2">
          <Link href="/" className="hover:text-gray-800 transition-colors">Início</Link>
          <span>/</span>
          <Link href="/produtos" className="hover:text-gray-800 transition-colors">Produtos</Link>
          <span>/</span>
          <span className="text-gray-800 font-medium truncate max-w-xs">{product.name}</span>
        </nav>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-12">

          {/* Image gallery */}
          <div className="flex flex-col gap-3">
            <div className="aspect-square rounded-3xl overflow-hidden shadow-lg relative"
              style={{ background: "linear-gradient(135deg, #f0ede8, #e8e4dc)" }}>
              {images.length > 0 ? (
                <img
                  src={images[activeImg]}
                  alt={product.name}
                  className="w-full h-full object-cover"
                  loading="eager"
                  decoding="async"
                  fetchPriority="high"
                  onError={e => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-3 text-gray-300">
                  <ImageOff size={64} strokeWidth={1} />
                  <span className="text-sm font-medium text-gray-400">Sem imagem</span>
                </div>
              )}
              {hasDiscount && (
                <span className="absolute top-4 left-4 text-sm font-bold px-3 py-1 rounded-full text-white shadow"
                  style={{ background: "#c9a227" }}>
                  -{discountPct}%
                </span>
              )}
            </div>

            {/* Thumbnails */}
            {images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {images.map((img, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveImg(i)}
                    className={`flex-shrink-0 w-16 h-16 rounded-xl overflow-hidden border-2 transition-all ${
                      i === activeImg
                        ? "border-amber-400 shadow-md"
                        : "border-gray-200 opacity-60 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={img}
                      alt={`${product.name} ${i + 1}`}
                      className="w-full h-full object-cover"
                      loading="lazy"
                      decoding="async"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Info */}
          <div className="flex flex-col">
            <span className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: "#1a3a2a" }}>
              {product.categoryLabel}
            </span>
            <h1 className="text-3xl font-bold text-gray-900 mb-4">{product.name}</h1>
            <p className="text-gray-600 leading-relaxed mb-6">{product.description}</p>

            {/* Price */}
            <div className="mb-6">
              {hasDiscount && (
                <p className="text-sm text-gray-400 line-through">
                  R$ {product.originalPrice!.toFixed(2).replace(".", ",")}
                </p>
              )}
              <p className="text-4xl font-bold" style={{ color: "#1a3a2a" }}>
                R$ {product.price.toFixed(2).replace(".", ",")}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                ou 12x de R$ {(product.price / 12).toFixed(2).replace(".", ",")} sem juros
              </p>
            </div>

            {/* Stock */}
            <div className="mb-6">
              {product.stock === 0 ? (
                <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium"
                  style={{ background: "#f8d7da", color: "#842029" }}>
                  <span className="w-2 h-2 rounded-full bg-red-500 inline-block" /> Esgotado
                </span>
              ) : product.stock <= 5 ? (
                <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium"
                  style={{ background: "#fff3cd", color: "#856404" }}>
                  <span className="w-2 h-2 rounded-full bg-yellow-500 inline-block" /> Apenas {product.stock} em estoque
                </span>
              ) : (
                <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium"
                  style={{ background: "#d1e7dd", color: "#0f5132" }}>
                  <span className="w-2 h-2 rounded-full bg-green-500 inline-block" /> Em estoque
                </span>
              )}
            </div>

            {/* CTAs */}
            <div className="flex flex-col sm:flex-row gap-3 mt-auto">
              <a
                href={`https://wa.me/5511999999999?text=Olá! Tenho interesse no produto: ${encodeURIComponent(product.name)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-4 rounded-xl font-semibold text-center text-white shadow-md transition-all hover:opacity-90 hover:-translate-y-0.5"
                style={{ background: "linear-gradient(135deg, #1a3a2a, #2d5c42)" }}
              >
                Solicitar via WhatsApp
              </a>
              <Link href="/contato">
                <button className="flex-1 py-4 px-6 rounded-xl font-semibold border transition-all hover:bg-gray-50"
                  style={{ borderColor: "#1a3a2a", color: "#1a3a2a" }}>
                  Falar com Especialista
                </button>
              </Link>
            </div>

            {/* Guarantees */}
            <div className="mt-8 grid grid-cols-3 gap-3 border-t pt-6 border-gray-100">
              {guarantees.map((g) => (
                <div key={g.label} className="text-center text-xs text-gray-500">
                  <div className="flex justify-center mb-1.5" style={{ color: "#1a3a2a" }}>{g.icon}</div>
                  {g.label}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </StoreLayout>
  );
}

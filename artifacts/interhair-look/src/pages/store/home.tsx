import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useState, useEffect, useCallback } from "react";
import StoreLayout from "@/components/store-layout";
import { Gem, Sparkles } from "lucide-react";
import { listPublicProducts, listPublicVideos, bannersApi, resolveImgUrl, type Product, type Video, type HomeBanner } from "@/lib/api";
import { useSettings } from "@/lib/settings-context";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";
const pub = (path: string) => `${BASE}${path}`;

/* ─── Product Card ─────────────────────────────────────────────── */

function ProductCard({ product }: { product: Product }) {
  const rawImage = product.images?.[0] ?? "";
  const img = rawImage
    ? (rawImage.startsWith("http") || rawImage.startsWith("static:") || rawImage.startsWith("/uploads/")
      ? resolveImgUrl(rawImage)
      : pub(`/${rawImage.replace(/^\/+/, "")}`))
    : null;

  return (
    <Link href={`/produtos/${product.id}`}>
      <div className="group bg-white rounded-2xl overflow-hidden shadow-md hover:shadow-2xl transition-all duration-300 cursor-pointer border border-gray-100 hover:-translate-y-1">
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
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-6xl opacity-20">👑</span>
            </div>
          )}
          {/* Overlay gradient */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
          {/* Badges */}
          {product.stock <= 5 && product.stock > 0 && (
            <span className="absolute top-3 left-3 text-xs font-semibold px-2.5 py-1 rounded-full"
              style={{ background: "rgba(201,162,39,0.9)", color: "#1a1a1a" }}>
              Últimas unidades
            </span>
          )}
          {product.stock === 0 && (
            <span className="absolute top-3 left-3 text-xs font-semibold px-2.5 py-1 rounded-full bg-red-500 text-white">
              Esgotado
            </span>
          )}
        </div>
        <div className="p-5">
          <p className="text-xs font-semibold mb-1.5 uppercase tracking-widest" style={{ color: "#c9a227" }}>
            {product.categoryLabel}
          </p>
          <h3 className="font-bold text-gray-900 mb-2 line-clamp-2 group-hover:text-emerald-800 transition-colors leading-snug">
            {product.name}
          </h3>
          <p className="text-sm text-gray-500 line-clamp-2 mb-4 leading-relaxed">{product.description}</p>
          <div className="flex items-center justify-between pt-3 border-t border-gray-100">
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
            <span className="text-xs px-3 py-1.5 rounded-full font-semibold transition-all group-hover:scale-105"
              style={{ background: "linear-gradient(135deg, #1a3a2a, #2d5c42)", color: "#c9a227" }}>
              Ver detalhes →
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}

/* ─── Banner Carousel ───────────────────────────────────────────── */

const DEFAULT_BANNERS = [
  {
    id: "default-1",
    badge: "Atendimento Especializado",
    title: "Transforme sua aparência com elegância",
    subtitle: "Nossa equipe de especialistas cria próteses capilares feitas sob medida para o seu perfil único.",
    ctaText: "Agendar Consultoria",
    ctaHref: "/contato",
    imgUrl: pub("/images/banner-salon.png"),
    align: "left" as const,
    active: true,
    sortOrder: 1,
    createdAt: "", updatedAt: "",
  },
  {
    id: "default-2",
    badge: "Tecnologia Pelicular",
    title: "Película ultrafina: o estado da arte em próteses",
    subtitle: "Base invisível de poliuretano de 0,04 mm — tão fina que parece pele real. Aderência perfeita por semanas.",
    ctaText: "Explorar Produtos",
    ctaHref: "/produtos",
    imgUrl: pub("/images/banner-product.png"),
    align: "left" as const,
    active: true,
    sortOrder: 2,
    createdAt: "", updatedAt: "",
  },
  {
    id: "default-3",
    badge: "Resultados Reais",
    title: "Viva sem limitações com total confiança",
    subtitle: "Pratica esportes, nadar, dormir — sua prótese fica no lugar. Liberdade com naturalidade absoluta.",
    ctaText: "Conhecer a Interhair",
    ctaHref: "/sobre",
    imgUrl: pub("/images/banner-lifestyle.png"),
    align: "right" as const,
    active: true,
    sortOrder: 3,
    createdAt: "", updatedAt: "",
  },
] as HomeBanner[];

function BannerCarousel({ banners }: { banners: HomeBanner[] }) {
  const list = banners.length > 0 ? banners : DEFAULT_BANNERS;
  const [current, setCurrent] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);

  const go = useCallback((idx: number) => {
    if (isTransitioning) return;
    setIsTransitioning(true);
    setTimeout(() => {
      setCurrent(idx);
      setIsTransitioning(false);
    }, 300);
  }, [isTransitioning]);

  const next = useCallback(() => go((current + 1) % list.length), [current, go, list.length]);
  const prev = useCallback(() => go((current - 1 + list.length) % list.length), [current, go, list.length]);

  useEffect(() => {
    const t = setInterval(next, 5500);
    return () => clearInterval(t);
  }, [next]);

  const b = list[current];

  return (
    <section className="relative overflow-hidden" style={{ height: "min(520px, 72vw)" }}>
      {/* Background image (render only active slide to avoid downloading all banners at once) */}
      <div className="absolute inset-0 transition-opacity duration-700" style={{ opacity: isTransitioning ? 0 : 1 }}>
        {resolveImgUrl(b.imgUrl) ? (
          <img
            src={resolveImgUrl(b.imgUrl)}
            alt={b.title}
            className="w-full h-full object-cover"
            loading="eager"
            decoding="async"
            fetchPriority="high"
            onError={e => {
              (e.currentTarget as HTMLImageElement).style.display = "none";
              (e.currentTarget.parentElement as HTMLDivElement).style.background = "linear-gradient(135deg,#1a3a2a,#0d2218)";
            }}
          />
        ) : (
          <div className="w-full h-full" style={{ background: "linear-gradient(135deg,#1a3a2a,#0d2218)" }} />
        )}
        <div className="absolute inset-0" style={{
          background: b.align === "right"
            ? "linear-gradient(to left, rgba(10,30,20,0.85) 0%, rgba(10,30,20,0.5) 55%, transparent 100%)"
            : "linear-gradient(to right, rgba(10,30,20,0.88) 0%, rgba(10,30,20,0.55) 55%, transparent 100%)"
        }} />
      </div>

      {/* Content */}
      <div className="relative h-full max-w-6xl mx-auto px-6 flex items-center">
        <div
          className={`max-w-xl transition-all duration-500 ${isTransitioning ? "opacity-0 translate-y-4" : "opacity-100 translate-y-0"}`}
          style={{ marginLeft: b.align === "right" ? "auto" : 0 }}
        >
          {b.badge && (
            <span className="inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest mb-4"
              style={{ background: "rgba(201,162,39,0.25)", color: "#c9a227", border: "1px solid rgba(201,162,39,0.4)" }}>
              {b.badge}
            </span>
          )}
          <h2 className="text-3xl md:text-4xl lg:text-5xl font-extrabold leading-tight mb-4 text-white">
            {b.title}
          </h2>
          {b.subtitle && (
            <p className="text-base md:text-lg mb-6 leading-relaxed" style={{ color: "rgba(255,255,255,0.8)" }}>
              {b.subtitle}
            </p>
          )}
          {b.ctaText && (
            <Link href={b.ctaHref || "/"}>
              <button className="px-7 py-3 rounded-xl font-bold text-sm shadow-lg transition-all hover:scale-105 hover:shadow-xl"
                style={{ background: "linear-gradient(135deg, #c9a227, #f0d060)", color: "#1a1a1a" }}>
                {b.ctaText} →
              </button>
            </Link>
          )}
        </div>
      </div>

      {/* Arrows */}
      <button
        onClick={prev}
        aria-label="Banner anterior"
        className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full flex items-center justify-center transition-all hover:scale-110"
        style={{ background: "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,0.25)", backdropFilter: "blur(8px)" }}>
        <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
        </svg>
      </button>
      <button
        onClick={next}
        aria-label="Próximo banner"
        className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full flex items-center justify-center transition-all hover:scale-110"
        style={{ background: "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,0.25)", backdropFilter: "blur(8px)" }}>
        <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
        </svg>
      </button>

      {/* Dots */}
      <div className="absolute bottom-5 left-0 right-0 flex justify-center gap-2">
        {list.map((_, i) => (
          <button
            key={i}
            onClick={() => go(i)}
            aria-label={`Ir para banner ${i + 1}`}
            className="rounded-full transition-all duration-300"
            style={{
              width: i === current ? 24 : 8,
              height: 8,
              background: i === current ? "#c9a227" : "rgba(255,255,255,0.45)",
            }}
          />
        ))}
      </div>
    </section>
  );
}

/* ─── Benefits ─────────────────────────────────────────────────── */

const benefits = [
  {
    icon: (
      <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
      </svg>
    ),
    title: "Alta Fidelidade",
    desc: "Cabelos 100% naturais com aparência extremamente realista",
  },
  {
    icon: (
      <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01"/>
      </svg>
    ),
    title: "Personalização",
    desc: "Cores, cortes e texturas adaptados ao seu estilo único",
  },
  {
    icon: (
      <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z"/>
      </svg>
    ),
    title: "Durabilidade",
    desc: "Materiais premium com longa vida útil e fácil manutenção",
  },
  {
    icon: (
      <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/>
      </svg>
    ),
    title: "Conforto Total",
    desc: "Leveza e ventilação para uso confortável o dia todo",
  },
];

/* ─── Main Page ─────────────────────────────────────────────────── */

const HERO_DEFAULTS = {
  badge:            'Próteses Capilares Premium',
  title:            'Recupere sua confiança e naturalidade',
  subtitle:         'Próteses capilares de alta qualidade, feitas para se adaptar perfeitamente ao seu estilo de vida — com naturalidade, conforto e liberdade total.',
  ctaPrimaryText:   'Ver Produtos',
  ctaPrimaryHref:   '/produtos',
  ctaSecondaryText: 'Saiba Mais',
  ctaSecondaryHref: '/sobre',
  socialProof:      '+800 clientes satisfeitos',
  imageUrl:         '',
};

export default function HomePage() {
  const { settings } = useSettings();

  const { data: products, isLoading } = useQuery({
    queryKey: ["public-products"],
    queryFn: () => listPublicProducts({ limit: 6 }),
  });

  const { data: videos = [] } = useQuery<Video[]>({
    queryKey: ["public-videos"],
    queryFn: listPublicVideos,
  });

  const { data: apiBanners = [] } = useQuery<HomeBanner[]>({
    queryKey: ["public-banners"],
    queryFn:  () => bannersApi.publicList(),
    staleTime: 60_000,
  });

  const hero = {
    badge:            (settings?.['home.hero_badge'] as string)             || HERO_DEFAULTS.badge,
    title:            (settings?.['home.hero_title'] as string)             || HERO_DEFAULTS.title,
    subtitle:         (settings?.['home.hero_subtitle'] as string)          || HERO_DEFAULTS.subtitle,
    ctaPrimaryText:   (settings?.['home.hero_cta_primary_text'] as string)  || HERO_DEFAULTS.ctaPrimaryText,
    ctaPrimaryHref:   (settings?.['home.hero_cta_primary_href'] as string)  || HERO_DEFAULTS.ctaPrimaryHref,
    ctaSecondaryText: (settings?.['home.hero_cta_secondary_text'] as string)|| HERO_DEFAULTS.ctaSecondaryText,
    ctaSecondaryHref: (settings?.['home.hero_cta_secondary_href'] as string)|| HERO_DEFAULTS.ctaSecondaryHref,
    socialProof:      (settings?.['home.social_proof_text'] as string)      || HERO_DEFAULTS.socialProof,
    imageUrl:         (settings?.['home.hero_image_url'] as string)         || '',
  };

  const heroImg = resolveImgUrl(hero.imageUrl) || pub("/images/hero-main.png");

  return (
    <StoreLayout>

      {/* ── Hero ─────────────────────────────────────────────────── */}
      <section
        className="relative overflow-hidden"
        style={{ background: "linear-gradient(135deg, #1a3a2a 0%, #0d2218 60%, #1a3a2a 100%)" }}
      >
        {/* Ambient radial glows */}
        <div className="absolute inset-0 pointer-events-none"
          style={{ backgroundImage: "radial-gradient(circle at 15% 50%, rgba(201,162,39,0.12) 0%, transparent 50%), radial-gradient(circle at 85% 20%, rgba(201,162,39,0.08) 0%, transparent 40%)" }} />

        <div className="relative max-w-6xl mx-auto px-4 py-20 md:py-32 flex flex-col md:flex-row items-center gap-12">
          {/* Text */}
          <div className="flex-1 text-center md:text-left z-10">
            <span className="inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest mb-5"
              style={{ background: "rgba(201,162,39,0.18)", color: "#c9a227", border: "1px solid rgba(201,162,39,0.3)" }}>
              {hero.badge}
            </span>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold leading-tight mb-5 text-white">
              {hero.title}
            </h1>
            <p className="text-base md:text-lg mb-8 max-w-lg leading-relaxed" style={{ color: "rgba(255,255,255,0.78)" }}>
              {hero.subtitle}
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center md:justify-start">
              {hero.ctaPrimaryText && (
                <Link href={hero.ctaPrimaryHref}>
                  <button
                    className="px-8 py-4 rounded-xl font-bold text-base shadow-lg transition-all hover:scale-105 hover:shadow-xl"
                    style={{ background: "linear-gradient(135deg, #c9a227, #f0d060)", color: "#1a1a1a" }}>
                    {hero.ctaPrimaryText}
                  </button>
                </Link>
              )}
              {hero.ctaSecondaryText && (
                <Link href={hero.ctaSecondaryHref}>
                  <button
                    className="px-8 py-4 rounded-xl font-semibold text-base border transition-all hover:bg-white/10"
                    style={{ color: "rgba(255,255,255,0.88)", borderColor: "rgba(255,255,255,0.3)" }}>
                    {hero.ctaSecondaryText}
                  </button>
                </Link>
              )}
            </div>

            {/* Social proof mini-strip */}
            <div className="flex items-center gap-4 mt-10 justify-center md:justify-start">
              <div className="flex -space-x-2">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="w-8 h-8 rounded-full border-2 border-white/30 bg-gradient-to-br overflow-hidden"
                    style={{ background: `hsl(${30 + i * 20}, 50%, ${55 + i * 5}%)` }} />
                ))}
              </div>
              <p className="text-sm" style={{ color: "rgba(255,255,255,0.7)" }}>
                <span className="font-bold text-white">{hero.socialProof}</span>
              </p>
              <span className="text-yellow-400 text-sm">★★★★★</span>
            </div>
          </div>

          {/* Hero image */}
          <div className="flex-shrink-0 hidden md:block relative">
            {/* Decorative rings */}
            <div className="absolute -inset-6 rounded-full opacity-20 animate-pulse"
              style={{ background: "conic-gradient(from 0deg, #c9a227, transparent, #c9a227)", filter: "blur(2px)" }} />
            <div className="relative w-80 h-80 lg:w-96 lg:h-96 rounded-full overflow-hidden shadow-2xl"
              style={{ border: "3px solid rgba(201,162,39,0.35)" }}>
              <img
                src={heroImg}
                alt="Homem com prótese capilar natural e moderna"
                className="w-full h-full object-cover object-top"
                loading="eager"
                decoding="async"
                fetchPriority="high"
                onError={e => {
                  (e.currentTarget as HTMLImageElement).style.display = "none";
                }}
              />
              {/* Shine overlay */}
              <div className="absolute inset-0 pointer-events-none"
                style={{ background: "linear-gradient(135deg, rgba(255,255,255,0.08) 0%, transparent 60%)" }} />
            </div>
            {/* Floating badge */}
            <div className="absolute -bottom-3 -left-4 bg-white rounded-2xl shadow-xl px-4 py-2.5 flex items-center gap-2.5">
              <Gem size={18} style={{ color: "#1a3a2a" }} />
              <div>
                <p className="text-xs font-bold text-gray-900 leading-none">Película Ultrafina</p>
                <p className="text-xs text-gray-500 leading-none mt-0.5">0,04 mm de espessura</p>
              </div>
            </div>
            <div className="absolute -top-2 -right-4 bg-white rounded-2xl shadow-xl px-4 py-2.5 flex items-center gap-2.5">
              <Sparkles size={18} style={{ color: "#c9a227" }} />
              <div>
                <p className="text-xs font-bold text-gray-900 leading-none">100% Natural</p>
                <p className="text-xs text-gray-500 leading-none mt-0.5">Cabelo humano real</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Benefits Strip ────────────────────────────────────────── */}
      <section className="py-10" style={{ background: "#f9f6f0" }}>
        <div className="max-w-6xl mx-auto px-4 grid grid-cols-2 md:grid-cols-4 gap-4">
          {benefits.map((b, i) => (
            <div key={i} className="text-center p-5 bg-white rounded-2xl shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
              <div className="w-11 h-11 rounded-xl flex items-center justify-center mx-auto mb-3"
                style={{ background: "rgba(201,162,39,0.12)", color: "#8a6d10" }}>
                {b.icon}
              </div>
              <h3 className="font-bold text-gray-900 mb-1 text-sm">{b.title}</h3>
              <p className="text-xs text-gray-500 leading-relaxed">{b.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Rotating Banner Carousel ──────────────────────────────── */}
      <BannerCarousel banners={apiBanners} />

      {/* ── Featured Products ─────────────────────────────────────── */}
      <section className="py-20 bg-white">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center mb-12">
            <span className="text-xs font-bold uppercase tracking-widest" style={{ color: "#c9a227" }}>
              Nosso Catálogo
            </span>
            <h2 className="text-3xl md:text-4xl font-extrabold mt-2 text-gray-900">
              Produtos em Destaque
            </h2>
            <p className="mt-3 text-gray-500 max-w-xl mx-auto">
              Conheça nossa seleção premium de próteses capilares — peliculas, laces e sistemas personalizados para todos os estilos.
            </p>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="rounded-2xl bg-gray-100 animate-pulse h-80" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {(products ?? []).map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          )}

          <div className="text-center mt-12">
            <Link href="/produtos">
              <button className="px-8 py-3.5 rounded-xl font-bold text-white transition-all hover:opacity-90 hover:shadow-lg shadow-md"
                style={{ background: "linear-gradient(135deg, #1a3a2a, #2d5c42)" }}>
                Ver Todos os Produtos
              </button>
            </Link>
          </div>
        </div>
      </section>

      {/* ── Videos ────────────────────────────────────────────────── */}
      {(videos as Video[]).length > 0 && (
        <section className="py-20 bg-stone-50">
          <div className="max-w-6xl mx-auto px-4">
            <div className="text-center mb-12">
              <span className="text-xs font-bold uppercase tracking-widest" style={{ color: "#c9a227" }}>
                Vídeos
              </span>
              <h2 className="text-3xl md:text-4xl font-extrabold mt-2 text-gray-900">
                Veja como funciona
              </h2>
              <p className="mt-3 text-gray-500 max-w-xl mx-auto">
                Assista aos nossos vídeos educativos e veja resultados reais de clientes Interhair Look.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {(videos as Video[]).slice(0, 6).map((v) => (
                <div key={v.id} className="bg-white rounded-2xl overflow-hidden shadow-md border border-gray-100 group hover:shadow-xl transition-all duration-300 hover:-translate-y-0.5">
                  <a
                    href={`https://www.youtube.com/watch?v=${v.youtubeId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block aspect-video relative overflow-hidden"
                  >
                    <img
                      src={v.thumbUrl}
                      alt={v.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      loading="lazy"
                      decoding="async"
                      onError={e => { (e.currentTarget as HTMLImageElement).src = "https://placehold.co/480x270?text=Vídeo"; }}
                    />
                    <div className="absolute inset-0 bg-black/30 flex items-center justify-center group-hover:bg-black/40 transition-colors">
                      <div className="w-14 h-14 rounded-full bg-white/90 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                        <svg className="w-6 h-6 text-gray-800 ml-0.5" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M8 5v14l11-7z" />
                        </svg>
                      </div>
                    </div>
                  </a>
                  <div className="p-4">
                    <h3 className="font-bold text-gray-900 text-sm mb-1 line-clamp-2">{v.title}</h3>
                    {v.description && (
                      <p className="text-xs text-gray-500 line-clamp-2">{v.description}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── CTA ───────────────────────────────────────────────────── */}
      <section className="py-20 relative overflow-hidden" style={{ background: "linear-gradient(135deg, #1a3a2a, #0d2218)" }}>
        <div className="absolute inset-0 pointer-events-none"
          style={{ backgroundImage: "radial-gradient(circle at 20% 80%, rgba(201,162,39,0.1) 0%, transparent 50%), radial-gradient(circle at 80% 20%, rgba(201,162,39,0.08) 0%, transparent 40%)" }} />
        <div className="relative max-w-3xl mx-auto px-4 text-center">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest mb-5"
            style={{ background: "rgba(201,162,39,0.15)", color: "#c9a227", border: "1px solid rgba(201,162,39,0.3)" }}>
            Atendimento Personalizado
          </span>
          <h2 className="text-3xl md:text-4xl font-extrabold text-white mb-4">
            Pronto para uma{" "}
            <span style={{ color: "#c9a227" }}>nova versão</span> de você?
          </h2>
          <p className="mb-8 text-lg leading-relaxed" style={{ color: "rgba(255,255,255,0.75)" }}>
            Nossa equipe de especialistas está pronta para encontrar a solução perfeita para o seu caso. Atendimento 100% personalizado e discreto.
          </p>
          <Link href="/contato">
            <button className="px-10 py-4 rounded-xl font-bold text-base shadow-lg transition-all hover:scale-105 hover:shadow-2xl"
              style={{ background: "linear-gradient(135deg, #c9a227, #f0d060)", color: "#1a1a1a" }}>
              Falar com Especialista →
            </button>
          </Link>
        </div>
      </section>
    </StoreLayout>
  );
}

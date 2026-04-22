import { useEffect, useState, useRef } from "react";
import StoreLayout from "@/components/store-layout";
import { api, Video } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

const LOCK_PERM = "videos:exclusive";

/* ─── Login Modal ──────────────────────────────────────────────────── */
function LoginModal({
  onClose,
  onSuccess,
}: {
  onClose: () => void;
  onSuccess: (permissions: string[]) => void;
}) {
  const { login } = useAuth();
  const [email, setEmail]     = useState("");
  const [password, setPassword] = useState("");
  const [error, setError]     = useState<string | null>(null);
  const [busy, setBusy]       = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    emailRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const user = await login(email.trim(), password);
      onSuccess(user.permissions ?? []);
    } catch {
      setError("E-mail ou senha incorretos. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.65)", backdropFilter: "blur(4px)" }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden"
        style={{ background: "#fff" }}
      >
        {/* Header */}
        <div
          className="px-6 py-5 flex items-center justify-between"
          style={{ background: "linear-gradient(135deg, #1a3a2a 0%, #2d5c42 100%)" }}
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest mb-0.5" style={{ color: "#c9a227" }}>
              Conteúdo Exclusivo
            </p>
            <h2 className="text-lg font-bold text-white leading-tight">
              Acesse sua conta
            </h2>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full text-white/60 hover:text-white hover:bg-white/10 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Lock icon */}
        <div className="flex justify-center pt-6 pb-2">
          <div
            className="w-14 h-14 rounded-full flex items-center justify-center"
            style={{ background: "rgba(201,162,39,0.12)", border: "2px solid #c9a227" }}
          >
            <svg className="w-7 h-7" style={{ color: "#c9a227" }} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0110 0v4" />
            </svg>
          </div>
        </div>
        <p className="text-center text-sm text-gray-500 px-6 pb-5">
          Entre com suas credenciais para assistir este vídeo.
        </p>

        {/* Form */}
        <form onSubmit={handleSubmit} className="px-6 pb-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">E-mail</label>
            <input
              ref={emailRef}
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              autoComplete="email"
              placeholder="seu@email.com"
              className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:border-transparent transition"
              style={{ "--tw-ring-color": "#c9a227" } as React.CSSProperties}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Senha</label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              placeholder="••••••••"
              className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:border-transparent transition"
              style={{ "--tw-ring-color": "#c9a227" } as React.CSSProperties}
            />
          </div>

          {error && (
            <div className="rounded-lg px-4 py-2.5 text-sm text-red-700 border border-red-200" style={{ background: "#fef2f2" }}>
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 rounded-xl font-semibold text-sm transition-opacity hover:opacity-90 disabled:opacity-60 flex items-center justify-center gap-2"
            style={{ background: "#c9a227", color: "#fff" }}
          >
            {busy && (
              <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
              </svg>
            )}
            {busy ? "Entrando…" : "Entrar e assistir"}
          </button>
        </form>
      </div>
    </div>
  );
}

/* ─── Lock overlay on thumbnail cards ──────────────────────────────── */
function LockOverlay() {
  return (
    <div
      className="absolute inset-0 flex flex-col items-center justify-center text-center p-4"
      style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.45) 0%, rgba(26,58,42,0.90) 100%)" }}
    >
      <div
        className="w-11 h-11 rounded-full flex items-center justify-center mb-2"
        style={{ background: "rgba(201,162,39,0.15)", border: "2px solid #c9a227" }}
      >
        <svg className="w-5 h-5" style={{ color: "#c9a227" }} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0110 0v4" />
        </svg>
      </div>
      <p className="text-white font-semibold text-xs">Clique para acessar</p>
    </div>
  );
}

/* ─── Main page ─────────────────────────────────────────────────────── */
export default function VideosPage() {
  const { user, login } = useAuth();
  const isLoggedIn = !!user;

  const [videos, setVideos]   = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);
  const [active, setActive]   = useState<Video | null>(null);

  const [playerUrl, setPlayerUrl]       = useState<string | null>(null);
  const [playerLoading, setPlayerLoading] = useState(false);
  const [playerError, setPlayerError]   = useState<string | null>(null);
  const [noAccess, setNoAccess]         = useState(false);

  const [showLoginModal, setShowLoginModal] = useState(false);
  const [pendingVideo, setPendingVideo]     = useState<Video | null>(null);

  useEffect(() => {
    api.videos.listPublic()
      .then(data => {
        const published = data.filter(v => v.status === "active");
        setVideos(published);
        if (published.length > 0) loadVideo(published[0]);
      })
      .finally(() => setLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoggedIn]);

  function loadVideo(v: Video) {
    setActive(v);
    setPlayerUrl(null);
    setPlayerError(null);
    setNoAccess(false);

    if (!v.locked && v.embedUrl) {
      setPlayerUrl(v.embedUrl);
      return;
    }

    if (v.accessLevel !== "exclusive") {
      setPlayerUrl(v.embedUrl);
      return;
    }

    if (!isLoggedIn) {
      return;
    }

    // Try server-side access check (uses JWT, reflects live permissions)
    setPlayerLoading(true);
    api.videos.stream(v.id)
      .then(d => setPlayerUrl(d.embedUrl))
      .catch(() => setNoAccess(true))
      .finally(() => setPlayerLoading(false));
  }

  function handleSelectVideo(v: Video) {
    window.scrollTo({ top: 0, behavior: "smooth" });

    if (v.accessLevel === "exclusive" && !isLoggedIn) {
      setPendingVideo(v);
      setShowLoginModal(true);
      return;
    }

    loadVideo(v);
  }

  function handleLoginSuccess(permissions: string[]) {
    setShowLoginModal(false);
    const hasExclusive = permissions.includes(LOCK_PERM);

    if (pendingVideo) {
      const v = pendingVideo;
      setPendingVideo(null);
      setActive(v);
      setPlayerUrl(null);
      setPlayerError(null);
      setNoAccess(false);

      if (hasExclusive) {
        setPlayerLoading(true);
        api.videos.stream(v.id)
          .then(d => setPlayerUrl(d.embedUrl))
          .catch(() => setNoAccess(true))
          .finally(() => setPlayerLoading(false));
      } else {
        setNoAccess(true);
      }
    }
  }

  const featuredExclusive = active?.accessLevel === "exclusive";
  const featuredLocked    = featuredExclusive && !playerUrl && !playerLoading && !playerError;

  return (
    <StoreLayout>
      {showLoginModal && (
        <LoginModal
          onClose={() => { setShowLoginModal(false); setPendingVideo(null); }}
          onSuccess={handleLoginSuccess}
        />
      )}

      {/* Hero */}
      <div className="py-14 px-4 text-center" style={{ background: "linear-gradient(135deg, #1a3a2a 0%, #2d5c42 100%)" }}>
        <p className="text-xs font-semibold uppercase tracking-widest mb-3" style={{ color: "#c9a227" }}>
          Conteúdo exclusivo
        </p>
        <h1 className="text-4xl font-bold text-white mb-3">Vídeos Interhair Look</h1>
        <p className="text-white/70 max-w-xl mx-auto text-base">
          Aprenda a cuidar da sua prótese capilar e conheça mais sobre nossos produtos e técnicas de aplicação.
        </p>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-12">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map(i => (
              <div key={i} className="rounded-2xl overflow-hidden bg-gray-100 animate-pulse">
                <div className="aspect-video bg-gray-200" />
                <div className="p-4 space-y-2">
                  <div className="h-4 bg-gray-200 rounded w-3/4" />
                  <div className="h-3 bg-gray-200 rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : videos.length === 0 ? (
          <div className="text-center py-24 text-gray-400">
            <div className="text-5xl mb-4">🎬</div>
            <p className="text-lg font-medium text-gray-500">Nenhum vídeo disponível no momento.</p>
            <p className="text-sm mt-1">Volte em breve para novidades.</p>
          </div>
        ) : (
          <>
            {/* Featured player */}
            {active && (
              <div className="mb-10 rounded-2xl overflow-hidden shadow-xl border border-gray-100">
                <div className="aspect-video w-full bg-black relative">

                  {playerLoading ? (
                    <div className="w-full h-full flex items-center justify-center">
                      <div className="w-10 h-10 border-4 border-white/20 border-t-white rounded-full animate-spin" />
                    </div>

                  ) : playerError ? (
                    <div className="w-full h-full flex flex-col items-center justify-center text-white/80 gap-3 px-8 text-center">
                      <svg className="w-10 h-10 text-red-400" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <circle cx="12" cy="12" r="10" /><path d="M12 8v4m0 4h.01" />
                      </svg>
                      <p className="text-sm">{playerError}</p>
                    </div>

                  ) : playerUrl ? (
                    <iframe
                      key={active.id}
                      src={`${playerUrl}?autoplay=0&rel=0`}
                      title={active.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="w-full h-full"
                    />

                  ) : (
                    /* Lock state */
                    <>
                      <img
                        src={active.thumbUrl}
                        alt={active.title}
                        className="w-full h-full object-cover opacity-40"
                        loading="eager"
                        decoding="async"
                        onError={e => {
                          (e.target as HTMLImageElement).src =
                            "https://via.placeholder.com/1280x720/1a3a2a/ffffff?text=Exclusivo";
                        }}
                      />
                      <div
                        className="absolute inset-0 flex flex-col items-center justify-center text-center p-6"
                        style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.4) 0%, rgba(26,58,42,0.88) 100%)" }}
                      >
                        <div
                          className="w-16 h-16 rounded-full flex items-center justify-center mb-4"
                          style={{ background: "rgba(201,162,39,0.2)", border: "2px solid #c9a227" }}
                        >
                          <svg className="w-8 h-8" style={{ color: "#c9a227" }} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                            <path d="M7 11V7a5 5 0 0110 0v4" />
                          </svg>
                        </div>
                        <p className="text-white text-lg font-bold mb-1">Conteúdo Exclusivo</p>

                        {noAccess ? (
                          <p className="text-white/70 text-sm max-w-xs">
                            Sua conta não tem acesso a este vídeo exclusivo.
                          </p>
                        ) : isLoggedIn ? (
                          <p className="text-white/70 text-sm max-w-xs">
                            Verificando acesso…
                          </p>
                        ) : (
                          <>
                            <p className="text-white/70 text-sm mb-4">
                              Faça login para acessar este conteúdo exclusivo.
                            </p>
                            <button
                              onClick={() => { setPendingVideo(active); setShowLoginModal(true); }}
                              className="text-sm font-semibold px-6 py-2.5 rounded-full shadow-lg transition-opacity hover:opacity-90"
                              style={{ background: "#c9a227", color: "#fff" }}
                            >
                              Entrar para assistir
                            </button>
                          </>
                        )}
                      </div>
                    </>
                  )}
                </div>

                <div className="px-6 py-5 bg-white flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-bold text-gray-900 mb-1 flex items-center gap-2">
                      {active.title}
                      {active.accessLevel === "exclusive" && (
                        <span
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                          style={{ background: "#c9a227", color: "#fff" }}
                        >
                          EXCLUSIVO
                        </span>
                      )}
                    </h2>
                    {active.description && (
                      <p className="text-gray-500 text-sm leading-relaxed">{active.description}</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Thumbnail grid */}
            {videos.length > 1 && (
              <>
                <h3 className="text-lg font-semibold text-gray-800 mb-4">Todos os vídeos</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {videos.map(v => {
                    const isExclusive = v.accessLevel === "exclusive";
                    const isActive    = active?.id === v.id;

                    return (
                      <button
                        key={v.id}
                        onClick={() => handleSelectVideo(v)}
                        className={`text-left rounded-2xl overflow-hidden border transition-all hover:shadow-md hover:-translate-y-0.5 ${
                          isActive
                            ? "border-[#c9a227] ring-2 ring-[#c9a227]/30"
                            : "border-gray-200"
                        }`}
                      >
                        <div className="relative aspect-video bg-black">
                          <img
                            src={v.thumbUrl}
                            alt={v.title}
                            className={`w-full h-full object-cover ${isExclusive && !isActive ? "opacity-60" : ""}`}
                            loading="lazy"
                            decoding="async"
                            onError={e => {
                              (e.target as HTMLImageElement).src =
                                "https://via.placeholder.com/480x270/1a3a2a/ffffff?text=Vídeo";
                            }}
                          />

                          {isExclusive ? (
                            <LockOverlay />
                          ) : (
                            <div className={`absolute inset-0 flex items-center justify-center transition-opacity ${
                              isActive ? "opacity-0" : "opacity-100"
                            }`}>
                              <div className="w-12 h-12 rounded-full bg-black/50 flex items-center justify-center backdrop-blur-sm">
                                <svg className="w-5 h-5 text-white ml-0.5" fill="currentColor" viewBox="0 0 20 20">
                                  <path d="M6.3 2.841A1.5 1.5 0 004 4.11v11.78a1.5 1.5 0 002.3 1.269l9.344-5.89a1.5 1.5 0 000-2.538L6.3 2.84z" />
                                </svg>
                              </div>
                            </div>
                          )}

                          {isActive && playerUrl && (
                            <div
                              className="absolute top-2 right-2 text-[10px] font-bold px-2 py-0.5 rounded-full text-white"
                              style={{ background: "#c9a227" }}
                            >
                              Assistindo
                            </div>
                          )}
                          {isExclusive && (
                            <div
                              className="absolute top-2 left-2 text-[10px] font-bold px-2 py-0.5 rounded-full text-white flex items-center gap-1"
                              style={{ background: "rgba(26,58,42,0.85)", border: "1px solid #c9a227" }}
                            >
                              <svg className="w-2.5 h-2.5" style={{ color: "#c9a227" }} fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                                <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0110 0v4" />
                              </svg>
                              <span style={{ color: "#c9a227" }}>Exclusivo</span>
                            </div>
                          )}
                        </div>

                        <div className="p-4 bg-white">
                          <p className="font-medium text-gray-900 text-sm leading-snug line-clamp-2">{v.title}</p>
                          {v.description && (
                            <p className="text-xs text-gray-400 mt-1 line-clamp-2">{v.description}</p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </StoreLayout>
  );
}

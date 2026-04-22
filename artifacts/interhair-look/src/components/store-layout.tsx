import { Link, useLocation } from "wouter";
import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/lib/auth-context";
import { useSettings } from "@/lib/settings-context";
const TAWKTO_PROPERTY  = "";
const TAWKTO_WIDGET    = "";

function useTawkTo() {
  useEffect(() => {
    if (!TAWKTO_PROPERTY || !TAWKTO_WIDGET) return;
    if (typeof window === "undefined") return;
    if ((window as unknown as Record<string, unknown>).Tawk_API) return;
    const s = document.createElement("script");
    s.async = true;
    s.charset = "UTF-8";
    s.setAttribute("crossorigin", "*");
    s.src = `https://embed.tawk.to/${TAWKTO_PROPERTY}/${TAWKTO_WIDGET}`;
    document.head.appendChild(s);
  }, []);
}

const navLinks = [
  { label: "Início", href: "/" },
  { label: "Produtos", href: "/produtos" },
  { label: "Vídeos", href: "/videos" },
  { label: "Sobre", href: "/sobre" },
  { label: "Contato", href: "/contato" },
];

/** Dropdown shown when logged-in user clicks their avatar in the store nav. */
function UserMenu({ name, role, onLogout }: { name: string; role: string; onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const isAdmin = ['super_admin', 'admin', 'manager', 'operator'].includes(role);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(v => !v)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium transition-colors"
        style={{ background: 'rgba(201,162,39,0.15)', color: '#c9a227', border: '1px solid rgba(201,162,39,0.4)' }}
      >
        <span className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white"
          style={{ background: 'linear-gradient(135deg,#c9a227,#f0d060)' }}>
          {name.charAt(0).toUpperCase()}
        </span>
        <span className="max-w-[90px] truncate hidden sm:block">{name.split(' ')[0]}</span>
        <svg className={`w-3 h-3 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-48 rounded-xl shadow-xl border z-50 py-1 text-sm"
          style={{ background: '#1a3a2a', borderColor: 'rgba(201,162,39,0.25)' }}>
          <div className="px-3 py-2 border-b" style={{ borderColor: 'rgba(255,255,255,0.08)' }}>
            <p className="font-medium text-white truncate">{name}</p>
            <p className="text-xs" style={{ color: '#c9a227' }}>🎬 Membro</p>
          </div>
          {isAdmin && (
            <Link href="/admin" onClick={() => setOpen(false)}>
              <span className="flex items-center gap-2 px-3 py-2 hover:bg-white/5 cursor-pointer transition-colors" style={{ color: 'rgba(255,255,255,0.7)' }}>
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                Painel Admin
              </span>
            </Link>
          )}
          <button
            onClick={() => { onLogout(); setOpen(false); }}
            className="w-full flex items-center gap-2 px-3 py-2 hover:bg-white/5 cursor-pointer transition-colors text-left"
            style={{ color: 'rgba(255,100,100,0.85)' }}
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            Sair
          </button>
        </div>
      )}
    </div>
  );
}

function socialHref(value: string, network: string): string {
  if (value.startsWith('http')) return value;
  const bases: Record<string, string> = {
    instagram: 'https://instagram.com/',
    facebook:  'https://facebook.com/',
    youtube:   'https://youtube.com/',
    tiktok:    'https://tiktok.com/@',
    linkedin:  'https://linkedin.com/in/',
  };
  const base = bases[network] ?? 'https://';
  return base + value.replace(/^@/, '');
}

function SocialLink({ href, label, icon }: { href: string; label: string; icon: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label}
      title={label}
      className="text-xl hover:scale-110 transition-transform inline-block" style={{ color: 'rgba(255,255,255,0.7)' }}>
      {icon}
    </a>
  );
}

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const { settings } = useSettings();
  useTawkTo();

  const waNumber  = settings['contact.whatsapp'] || '5511999999999';
  const waMessage = encodeURIComponent(settings['contact.whatsapp_message'] || 'Olá! Gostaria de saber mais sobre as próteses capilares Interhair Look.');
  const basePath  = import.meta.env.BASE_URL?.replace(/\/$/, '') ?? '';
  const logoPath  = settings['site.logo_url'] || '';
  const logoUrl   = logoPath
    ? (logoPath.startsWith('http') ? logoPath : `${basePath}${logoPath}`)
    : null;
  const siteName  = settings['company.name'] || 'Interhair Look';

  return (
    <div className="min-h-screen flex flex-col" style={{ fontFamily: "var(--app-font-sans, sans-serif)" }}>
      {/* Header */}
      <header className="sticky top-0 z-50 shadow-md" style={{ background: "#1a3a2a" }}>
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-3 group shrink-0">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={siteName}
                className="h-14 w-14 object-contain drop-shadow-md"
                width={56}
                height={56}
                loading="eager"
                decoding="async"
                fetchPriority="high"
              />
            ) : (
              <>
                <div className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold text-white shadow-md"
                  style={{ background: "linear-gradient(135deg, #c9a227, #f0d060)" }}>
                  IL
                </div>
                <span className="font-bold text-lg tracking-wide" style={{ color: "#c9a227" }}>
                  {siteName}
                </span>
              </>
            )}
          </Link>

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-1 flex-1">
            {navLinks.map((link) => {
              const active = location === link.href || (link.href !== "/" && location.startsWith(link.href));
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className="px-4 py-2 rounded-md text-sm font-medium transition-colors"
                  style={{
                    color: active ? "#c9a227" : "rgba(255,255,255,0.8)",
                    background: active ? "rgba(201,162,39,0.12)" : "transparent",
                  }}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Auth area (desktop) — only shown when logged in */}
          <div className="hidden md:flex items-center">
            {user && <UserMenu name={user.fullName} role={user.role} onLogout={logout} />}
          </div>

          {/* Mobile right side: auth + hamburger */}
          <div className="flex md:hidden items-center gap-2">
            {user && <UserMenu name={user.fullName} role={user.role} onLogout={logout} />}
            <button
              className="p-2 rounded-md"
              style={{ color: "rgba(255,255,255,0.8)" }}
              onClick={() => setMenuOpen(!menuOpen)}
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                {menuOpen
                  ? <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  : <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                }
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile dropdown */}
        {menuOpen && (
          <div className="md:hidden border-t px-4 pb-4 pt-2 space-y-1"
            style={{ borderColor: "rgba(255,255,255,0.1)", background: "#1a3a2a" }}>
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="block px-3 py-2 rounded-md text-sm font-medium"
                style={{ color: "rgba(255,255,255,0.85)" }}
                onClick={() => setMenuOpen(false)}
              >
                {link.label}
              </Link>
            ))}
          </div>
        )}
      </header>

      {/* Main content */}
      <main className="flex-1">{children}</main>

      {/* WhatsApp floating button */}
      <a
        href={`https://wa.me/${waNumber}?text=${waMessage}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Falar no WhatsApp"
        className="fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full bg-[#25d366] text-white shadow-lg hover:shadow-xl hover:scale-110 transition-all duration-200 flex items-center justify-center"
      >
        <svg viewBox="0 0 24 24" className="w-7 h-7 fill-current">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
        </svg>
      </a>

      {/* Footer */}
      <footer style={{ background: "#111d16", color: "rgba(255,255,255,0.6)" }}>
        <div className="max-w-6xl mx-auto px-4 py-12 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <div className="mb-3">
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt={siteName}
                  className="h-16 w-16 object-contain"
                  width={64}
                  height={64}
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <span className="font-bold text-base" style={{ color: "#c9a227" }}>{siteName}</span>
              )}
            </div>
            <p className="text-sm leading-relaxed">
              Próteses capilares de alta qualidade para devolver sua confiança e naturalidade.
            </p>
          </div>

          <div>
            <h4 className="font-semibold text-white mb-3 text-sm uppercase tracking-wider">Navegação</h4>
            <ul className="space-y-2 text-sm">
              {navLinks.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="hover:text-white transition-colors">{l.label}</Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-white mb-3 text-sm uppercase tracking-wider">Contato</h4>
            <ul className="space-y-2 text-sm">
              {settings['company.email']   && <li>📧 {settings['company.email']}</li>}
              {settings['company.phone']   && <li>📞 {settings['company.phone']}</li>}
              {settings['company.address'] && <li>📍 {settings['company.address']}</li>}
              {settings['company.hours']   && <li>🕐 {settings['company.hours']}</li>}
            </ul>
            {/* Social links */}
            <div className="flex gap-3 mt-4 flex-wrap">
              {settings['social.instagram'] && <SocialLink href={socialHref(settings['social.instagram'], 'instagram')} label="Instagram" icon="📸" />}
              {settings['social.facebook']  && <SocialLink href={socialHref(settings['social.facebook'],  'facebook')}  label="Facebook"  icon="👍" />}
              {settings['social.youtube']   && <SocialLink href={socialHref(settings['social.youtube'],   'youtube')}   label="YouTube"   icon="▶️" />}
              {settings['social.tiktok']    && <SocialLink href={socialHref(settings['social.tiktok'],    'tiktok')}    label="TikTok"    icon="🎵" />}
            </div>
          </div>
        </div>
        <div className="border-t text-center text-xs py-4"
          style={{ borderColor: "rgba(255,255,255,0.08)" }}>
          © {new Date().getFullYear()} Interhair Look. Todos os direitos reservados.
        </div>
      </footer>
    </div>
  );
}

import { useState, useEffect, useRef } from 'react';
import { useLocation, useSearch } from 'wouter';
import { useAuth } from '@/lib/auth-context';
import { api } from '@/lib/api';
import { Link } from 'wouter';
import { ShieldAlert, Eye, EyeOff, Sparkles, ShieldCheck, LockKeyhole, Mail, Loader2, X } from 'lucide-react';

const ADMIN_ROLES = ['super_admin', 'admin', 'manager', 'operator'];

export default function LoginPage() {
  const { login } = useAuth();
  const [, navigate]  = useLocation();
  const searchStr     = useSearch();
  const params        = new URLSearchParams(searchStr);
  const redirectTo    = params.get('redirect') ?? null;
  const isStorePage   = redirectTo && !redirectTo.startsWith('/admin');

  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw]     = useState(false);
  const [error, setError]       = useState('');
  const [loading, setLoading]   = useState(false);

  // Forgot password modal
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail]         = useState('');
  const [forgotLoading, setForgotLoading]     = useState(false);
  const [forgotError, setForgotError]         = useState('');
  const [forgotSuccess, setForgotSuccess]     = useState('');

  // Rate-limit countdown
  const [blockedFor, setBlockedFor] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (blockedFor <= 0) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }
    timerRef.current = setInterval(() => {
      setBlockedFor((s) => {
        if (s <= 1) {
          clearInterval(timerRef.current!);
          setError('');
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current!);
  }, [blockedFor]);

  useEffect(() => {
    if (!showForgotModal) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowForgotModal(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showForgotModal]);

  const formatCountdown = (s: number) =>
    s >= 60
      ? `${Math.floor(s / 60)}m ${s % 60}s`
      : `${s}s`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (blockedFor > 0) return;
    setError('');
    setLoading(true);
    try {
      const user = await login(email, password);

      if (redirectTo) {
        navigate(redirectTo);
      } else if (ADMIN_ROLES.includes(user?.role ?? '')) {
        navigate('/admin');
      } else {
        navigate('/videos');
      }
    } catch (err: unknown) {
      const e = err as Error & { status?: number; retryAfter?: number };
      if (e.status === 429 && e.retryAfter) {
        setBlockedFor(e.retryAfter);
        setError(e.message);
      } else {
        setError(e.message || 'E-mail ou senha incorretos.');
      }
    } finally {
      setLoading(false);
    }
  };

  const openForgotPasswordModal = () => {
    setForgotEmail(email);
    setForgotError('');
    setForgotSuccess('');
    setShowForgotModal(true);
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedEmail = forgotEmail.trim();
    if (!normalizedEmail) {
      setForgotError('Informe o e-mail cadastrado.');
      return;
    }

    setForgotLoading(true);
    setForgotError('');
    setForgotSuccess('');

    try {
      const response = await api.auth.requestPasswordReset(normalizedEmail);
      setForgotSuccess(response.message || 'Se o e-mail existir, enviaremos o link de recuperação em instantes.');
    } catch (err: unknown) {
      const e = err as Error;
      setForgotError(e.message || 'Não foi possível enviar o link de recuperação. Tente novamente.');
    } finally {
      setForgotLoading(false);
    }
  };

  const isBlocked = blockedFor > 0;

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#0b0b0b] text-white">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(201,162,39,0.18),transparent_40%),radial-gradient(circle_at_bottom_left,rgba(201,162,39,0.15),transparent_45%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(120deg,rgba(255,255,255,0.02)_0%,rgba(255,255,255,0.01)_30%,rgba(201,162,39,0.08)_100%)]" />
      </div>

      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-6xl items-center px-4 py-10 sm:px-6 lg:grid lg:grid-cols-2 lg:gap-10">
        <section className="mb-8 hidden rounded-3xl border border-[#c9a227]/20 bg-white/[0.03] p-8 shadow-[0_20px_60px_rgba(0,0,0,0.45)] backdrop-blur-sm lg:block">
          <div className="mb-8 flex items-center gap-3">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#c9a227]/20 text-[#f0d98e]">
              <Sparkles className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.25em] text-[#c9a227]">Admin Experience</p>
              <h1 className="text-3xl font-bold leading-tight" style={{ fontFamily: 'var(--app-font-serif)' }}>
                Interhair Look
              </h1>
            </div>
          </div>

          <p className="max-w-md text-sm leading-relaxed text-zinc-300">
            Painel administrativo premium para acompanhar pedidos, clientes e conteúdos da plataforma com rapidez e segurança.
          </p>

          <div className="mt-8 space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-black/20 p-4">
              <ShieldCheck className="mt-0.5 h-5 w-5 text-[#d4af37]" />
              <div>
                <p className="text-sm font-semibold text-zinc-100">Acesso protegido</p>
                <p className="text-xs text-zinc-400">Controle de autenticação com bloqueio por tentativas inválidas.</p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-black/20 p-4">
              <LockKeyhole className="mt-0.5 h-5 w-5 text-[#d4af37]" />
              <div>
                <p className="text-sm font-semibold text-zinc-100">Sessão segura</p>
                <p className="text-xs text-zinc-400">Navegação administrativa com foco em proteção de dados.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="w-full">
          <div className="mx-auto w-full max-w-md rounded-3xl border border-[#c9a227]/30 bg-[#111111]/90 p-6 shadow-[0_24px_60px_rgba(0,0,0,0.55)] backdrop-blur-xl sm:p-8">
            <div className="mb-6 text-center">
              <Link href="/">
                <img
                  src={`${import.meta.env.BASE_URL?.replace(/\/$/, '')}/images/logo.png`}
                  alt="Interhair Look"
                  className="mx-auto mb-3 h-20 w-20 cursor-pointer object-contain drop-shadow-[0_0_12px_rgba(201,162,39,0.35)]"
                />
              </Link>
              <h2 className="text-2xl font-bold text-white" style={{ fontFamily: 'var(--app-font-serif)' }}>
                {isStorePage ? 'Área de membros' : 'Área administrativa'}
              </h2>
              <p className="mt-1 text-sm text-zinc-400">
                {isStorePage
                  ? 'Acesse seu conteúdo exclusivo com suas credenciais.'
                  : 'Acesse o painel de gestão da Interhair Look.'}
              </p>
            </div>

            {isBlocked && (
              <div className="mb-4 flex items-start gap-3 rounded-xl border border-orange-300/40 bg-orange-500/10 p-3">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-orange-300" />
                <div>
                  <p className="text-sm font-medium text-orange-100">Acesso temporariamente bloqueado</p>
                  <p className="mt-0.5 text-xs text-orange-200/90">
                    Muitas tentativas incorretas. Tente novamente em{' '}
                    <span className="font-bold tabular-nums">{formatCountdown(blockedFor)}</span>.
                  </p>
                </div>
              </div>
            )}

            {error && !isBlocked && (
              <div className="mb-4 rounded-xl border border-red-400/40 bg-red-500/10 p-3 text-sm text-red-200">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-zinc-200">E-mail</label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-900/80 px-3 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#c9a227] focus:outline-none focus:ring-2 focus:ring-[#c9a227]/30 disabled:opacity-50"
                  required
                  autoComplete="email"
                  placeholder="seu@email.com"
                  disabled={isBlocked}
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="block text-sm font-medium text-zinc-200">Senha</label>
                  <button
                    type="button"
                    onClick={openForgotPasswordModal}
                    className="text-xs font-medium text-[#d4af37] transition-colors hover:text-[#f0d98e] hover:underline"
                  >
                    Esqueci minha senha
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPw ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-zinc-700 bg-zinc-900/80 px-3 py-2.5 pr-10 text-sm text-white placeholder:text-zinc-500 focus:border-[#c9a227] focus:outline-none focus:ring-2 focus:ring-[#c9a227]/30 disabled:opacity-50"
                    required
                    autoComplete="current-password"
                    placeholder="••••••••"
                    disabled={isBlocked}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw(v => !v)}
                    tabIndex={-1}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 transition-colors hover:text-[#d4af37]"
                    aria-label={showPw ? 'Ocultar senha' : 'Mostrar senha'}
                  >
                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || isBlocked}
                className="w-full rounded-xl bg-gradient-to-r from-[#a37f12] via-[#c9a227] to-[#e2c66d] py-2.5 font-semibold text-black shadow-[0_10px_24px_rgba(201,162,39,0.35)] transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? 'Entrando...' : isBlocked ? `Bloqueado (${formatCountdown(blockedFor)})` : 'Entrar no painel'}
              </button>
            </form>

            {isStorePage && (
              <p className="mt-4 text-center text-sm text-zinc-400">
                <Link href={redirectTo!} className="text-[#d4af37] hover:underline">
                  ← Voltar sem fazer login
                </Link>
              </p>
            )}

            <p className="mt-6 text-center text-xs text-zinc-500">
              Interhair Look &copy; {new Date().getFullYear()}
            </p>
          </div>
        </section>
      </div>

      {showForgotModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px]"
          onClick={() => setShowForgotModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#c9a227]/40 bg-[#121212] p-6 shadow-[0_25px_70px_rgba(0,0,0,0.6)]"
            onClick={e => e.stopPropagation()}
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h3 className="text-xl font-bold text-white" style={{ fontFamily: 'var(--app-font-serif)' }}>
                  Recuperar senha
                </h3>
                <p className="mt-1 text-sm text-zinc-400">
                  Digite seu e-mail cadastrado para receber o link de recuperação.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowForgotModal(false)}
                className="rounded-md p-1 text-zinc-400 transition hover:bg-white/5 hover:text-zinc-200"
                aria-label="Fechar modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {forgotError && (
              <div className="mb-4 rounded-xl border border-red-400/40 bg-red-500/10 p-3 text-sm text-red-200">
                {forgotError}
              </div>
            )}

            {forgotSuccess && (
              <div className="mb-4 rounded-xl border border-emerald-400/40 bg-emerald-500/10 p-3 text-sm text-emerald-200">
                {forgotSuccess}
              </div>
            )}

            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-zinc-200">E-mail cadastrado</label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="email"
                    value={forgotEmail}
                    onChange={e => setForgotEmail(e.target.value)}
                    className="w-full rounded-xl border border-zinc-700 bg-zinc-900/80 py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#c9a227] focus:outline-none focus:ring-2 focus:ring-[#c9a227]/30"
                    placeholder="seu@email.com"
                    autoComplete="email"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={forgotLoading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#a37f12] via-[#c9a227] to-[#e2c66d] py-2.5 font-semibold text-black shadow-[0_10px_24px_rgba(201,162,39,0.35)] transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {forgotLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Enviando link...
                  </>
                ) : (
                  'Enviar link de recuperação'
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

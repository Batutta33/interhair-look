import { useState, useEffect, useRef } from 'react';
import { useLocation, useSearch } from 'wouter';
import { useAuth } from '@/lib/auth-context';
import { Link } from 'wouter';
import { ShieldAlert, Eye, EyeOff } from 'lucide-react';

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

  const isBlocked = blockedFor > 0;

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm">
        {/* Logo + title */}
        <div className="text-center mb-8">
          <Link href="/">
            <img
              src={`${import.meta.env.BASE_URL?.replace(/\/$/, '')}/images/logo.png`}
              alt="Interhair Look"
              className="w-24 h-24 object-contain mx-auto mb-2 cursor-pointer"
            />
          </Link>
          <h1 className="text-2xl font-bold" style={{ fontFamily: 'var(--app-font-serif)' }}>
            Interhair Look
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            {isStorePage ? 'Área de membros' : 'Área administrativa'}
          </p>
        </div>

        {/* Card */}
        <div className="bg-card border border-card-border rounded-xl shadow-lg p-6">
          <h2 className="text-lg font-semibold mb-1">Entrar</h2>
          {isStorePage && (
            <p className="text-sm text-muted-foreground mb-4">
              Faça login com as credenciais que recebeu para acessar o conteúdo exclusivo.
            </p>
          )}

          {/* Rate-limit banner */}
          {isBlocked && (
            <div className="flex items-start gap-3 bg-orange-50 border border-orange-200 rounded-lg p-3 mb-4">
              <ShieldAlert className="h-5 w-5 text-orange-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-orange-800">Acesso temporariamente bloqueado</p>
                <p className="text-xs text-orange-600 mt-0.5">
                  Muitas tentativas incorretas. Tente novamente em{' '}
                  <span className="font-bold tabular-nums">{formatCountdown(blockedFor)}</span>.
                </p>
              </div>
            </div>
          )}

          {/* Generic error */}
          {error && !isBlocked && (
            <div className="bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-lg p-3 mb-4">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 mt-4">
            <div>
              <label className="block text-sm font-medium mb-1">E-mail</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="w-full px-3 py-2 border border-input rounded-lg bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
                required
                autoComplete="email"
                placeholder="seu@email.com"
                disabled={isBlocked}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Senha</label>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="w-full px-3 py-2 pr-10 border border-input rounded-lg bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
                  required
                  autoComplete="current-password"
                  placeholder="••••••••"
                  disabled={isBlocked}
                />
                <button
                  type="button"
                  onClick={() => setShowPw(v => !v)}
                  tabIndex={-1}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={loading || isBlocked}
              className="w-full gold-gradient text-white font-semibold py-2.5 rounded-lg shadow hover:opacity-90 transition-opacity disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? 'Entrando...' : isBlocked ? `Bloqueado (${formatCountdown(blockedFor)})` : 'Entrar'}
            </button>
          </form>
        </div>

        {isStorePage && (
          <p className="text-center text-sm text-muted-foreground mt-4">
            <Link href={redirectTo!} className="hover:underline" style={{ color: '#c9a227' }}>
              ← Voltar sem fazer login
            </Link>
          </p>
        )}

        <p className="text-center text-xs text-muted-foreground mt-4">
          Interhair Look &copy; {new Date().getFullYear()}
        </p>
      </div>
    </div>
  );
}

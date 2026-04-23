import { useState } from 'react';
import { Link, useSearch } from 'wouter';
import { api } from '@/lib/api';
import { Eye, EyeOff, KeyRound, Loader2, LockKeyhole, ShieldCheck } from 'lucide-react';

export default function ResetPasswordPage() {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const token = params.get('token') ?? '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const passwordsMismatch = confirmPassword !== '' && newPassword !== confirmPassword;
  const canSubmit = token !== '' && newPassword !== '' && confirmPassword !== '' && !passwordsMismatch && !loading;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!token) {
      setError('Link de recuperacao invalido ou expirado.');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const response = await api.auth.resetPassword(token, newPassword, confirmPassword);
      setSuccess(response.message || 'Senha redefinida com sucesso.');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: unknown) {
      setError((err as Error).message || 'Nao foi possivel redefinir a senha.');
    } finally {
      setLoading(false);
    }
  };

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
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.25em] text-[#c9a227]">Acesso seguro</p>
              <h1 className="text-3xl font-bold leading-tight" style={{ fontFamily: 'var(--app-font-serif)' }}>
                Interhair Look
              </h1>
            </div>
          </div>

          <p className="max-w-md text-sm leading-relaxed text-zinc-300">
            Defina uma nova senha para voltar ao painel administrativo com seguranca.
          </p>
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
                Redefinir senha
              </h2>
              <p className="mt-1 text-sm text-zinc-400">
                Escolha uma senha com pelo menos 8 caracteres, uma letra maiuscula e um numero.
              </p>
            </div>

            {!token && (
              <div className="mb-4 rounded-xl border border-red-400/40 bg-red-500/10 p-3 text-sm text-red-200">
                Link de recuperacao invalido ou expirado.
              </div>
            )}

            {error && (
              <div className="mb-4 rounded-xl border border-red-400/40 bg-red-500/10 p-3 text-sm text-red-200">
                {error}
              </div>
            )}

            {success && (
              <div className="mb-4 rounded-xl border border-emerald-400/40 bg-emerald-500/10 p-3 text-sm text-emerald-200">
                {success}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <PasswordField
                label="Nova senha"
                value={newPassword}
                onChange={setNewPassword}
                visible={showPw}
                onToggle={() => setShowPw(v => !v)}
                disabled={!token || loading || success !== ''}
              />

              <PasswordField
                label="Confirmar nova senha"
                value={confirmPassword}
                onChange={setConfirmPassword}
                visible={showConfirmPw}
                onToggle={() => setShowConfirmPw(v => !v)}
                disabled={!token || loading || success !== ''}
              />

              {passwordsMismatch && (
                <p className="text-xs text-red-200">As senhas nao coincidem.</p>
              )}

              <button
                type="submit"
                disabled={!canSubmit || success !== ''}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#a37f12] via-[#c9a227] to-[#e2c66d] py-2.5 font-semibold text-black shadow-[0_10px_24px_rgba(201,162,39,0.35)] transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Redefinindo...
                  </>
                ) : (
                  <>
                    <KeyRound className="h-4 w-4" />
                    Redefinir senha
                  </>
                )}
              </button>
            </form>

            <p className="mt-5 text-center text-sm text-zinc-400">
              <Link href="/login" className="text-[#d4af37] hover:underline">
                Voltar para o login
              </Link>
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

function PasswordField({
  label,
  value,
  onChange,
  visible,
  onToggle,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  visible: boolean;
  onToggle: () => void;
  disabled: boolean;
}) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-zinc-200">{label}</label>
      <div className="relative">
        <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
        <input
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={event => onChange(event.target.value)}
          className="w-full rounded-xl border border-zinc-700 bg-zinc-900/80 py-2.5 pl-9 pr-10 text-sm text-white placeholder:text-zinc-500 focus:border-[#c9a227] focus:outline-none focus:ring-2 focus:ring-[#c9a227]/30 disabled:opacity-50"
          autoComplete="new-password"
          placeholder="Digite a nova senha"
          disabled={disabled}
          required
        />
        <button
          type="button"
          onClick={onToggle}
          tabIndex={-1}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 transition-colors hover:text-[#d4af37]"
          aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'}
          disabled={disabled}
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}

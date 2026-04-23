import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import AdminLayout from "@/components/admin-layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { CheckCircle, XCircle, ShieldCheck, User, Lock, Eye, EyeOff, RefreshCw } from "lucide-react";

function PasswordStrengthBar({ password }: { password: string }) {
  const checks = [
    { label: "8+ caracteres",      ok: password.length >= 8 },
    { label: "Letra maiúscula",    ok: /[A-Z]/.test(password) },
    { label: "Número",             ok: /[0-9]/.test(password) },
    { label: "Caractere especial", ok: /[^A-Za-z0-9]/.test(password) },
  ];
  const score = checks.filter((c) => c.ok).length;
  const labels = ["Muito fraca", "Fraca", "Razoável", "Forte", "Excelente"];
  const colors  = ["bg-red-500", "bg-orange-500", "bg-yellow-500", "bg-blue-500", "bg-green-500"];

  if (!password) return null;

  return (
    <div className="space-y-2 mt-2">
      <div className="flex gap-1">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`h-1.5 flex-1 rounded-full transition-all ${i < score ? colors[score] : "bg-gray-200"}`} />
        ))}
      </div>
      <p className="text-xs text-gray-500">Força: <span className="font-medium text-gray-700">{labels[score]}</span></p>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-1">
        {checks.map((c) => (
          <li key={c.label} className="flex items-center gap-1.5 text-xs">
            {c.ok
              ? <CheckCircle className="h-3 w-3 text-green-500 shrink-0" />
              : <XCircle className="h-3 w-3 text-gray-300 shrink-0" />}
            <span className={c.ok ? "text-gray-700" : "text-gray-400"}>{c.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PasswordField({
  id, value, onChange, placeholder, autoComplete,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  autoComplete?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={show ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 transition-colors pr-10"
        required
      />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        tabIndex={-1}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

const ROLE_LABELS: Record<string, string> = {
  super_admin: "Super Admin",
  admin:       "Administrador",
  manager:     "Gerente",
  operator:    "Operador",
  viewer:      "Visualizador",
};

export default function AdminProfilePage() {
  const { user, refreshUser } = useAuth();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword]         = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading]   = useState(false);
  const [success, setSuccess]   = useState<string | null>(null);
  const [error, setError]       = useState<string | null>(null);
  const [profileSyncing, setProfileSyncing] = useState(false);
  const [profileSynced, setProfileSynced]   = useState(false);

  const passwordsMatch    = confirmPassword.length > 0 && newPassword === confirmPassword;
  const passwordsMismatch = confirmPassword.length > 0 && newPassword !== confirmPassword;

  useEffect(() => {
    let cancelled = false;

    setProfileSyncing(true);
    refreshUser()
      .then(fresh => {
        if (!cancelled) setProfileSynced(Boolean(fresh));
      })
      .catch(() => {
        if (!cancelled) setProfileSynced(false);
      })
      .finally(() => {
        if (!cancelled) setProfileSyncing(false);
      });

    return () => { cancelled = true; };
  }, [refreshUser]);

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setSuccess(null);
    setError(null);

    if (!passwordsMatch) {
      setError("A nova senha e a confirmação não coincidem.");
      return;
    }

    setLoading(true);
    try {
      const result = await api.auth.changePassword(currentPassword, newPassword, confirmPassword);
      setSuccess(result.message ?? "Senha alterada com sucesso.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Erro ao alterar a senha.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AdminLayout>
      <div className="max-w-2xl mx-auto space-y-6 p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900">Meu Perfil</h1>
            <p className="text-sm text-gray-500 mt-1">Gerencie suas informações de conta e segurança.</p>
          </div>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
            <RefreshCw className={`h-3 w-3 ${profileSyncing ? "animate-spin" : ""}`} />
            {profileSyncing ? "Sincronizando" : profileSynced ? "Atualizado agora" : "Sessão local"}
          </span>
        </div>

        {/* Account info */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <User className="h-4 w-4 text-emerald-600" />
              Informações da Conta
            </CardTitle>
            <CardDescription>Seus dados de acesso ao painel administrativo.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-1">Nome</p>
                <p className="text-sm font-medium text-gray-900">{user?.fullName ?? "—"}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-1">E-mail</p>
                <p className="text-sm font-medium text-gray-900">{user?.email ?? "—"}</p>
              </div>
            </div>
            <div className="border-t border-gray-100 pt-4">
              <p className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-2">Papel</p>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                <ShieldCheck className="h-3 w-3" />
                {ROLE_LABELS[user?.role ?? ""] ?? user?.role ?? "—"}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Change password */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Lock className="h-4 w-4 text-emerald-600" />
              Alterar Senha
            </CardTitle>
            <CardDescription>
              Para sua segurança, informe a senha atual antes de definir uma nova.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {success && (
              <div className="mb-4 flex items-center gap-2 rounded-lg bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-700">
                <CheckCircle className="h-4 w-4 shrink-0" />
                {success}
              </div>
            )}
            {error && (
              <div className="mb-4 flex items-center gap-2 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
                <XCircle className="h-4 w-4 shrink-0" />
                {error}
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-5">
              <div className="space-y-1.5">
                <label htmlFor="current-password" className="block text-sm font-medium text-gray-700">
                  Senha atual
                </label>
                <PasswordField
                  id="current-password"
                  value={currentPassword}
                  onChange={setCurrentPassword}
                  placeholder="Sua senha atual"
                  autoComplete="current-password"
                />
              </div>

              <div className="border-t border-gray-100 pt-4 space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="new-password" className="block text-sm font-medium text-gray-700">
                    Nova senha
                  </label>
                  <PasswordField
                    id="new-password"
                    value={newPassword}
                    onChange={setNewPassword}
                    placeholder="Mínimo 8 caracteres"
                    autoComplete="new-password"
                  />
                  <PasswordStrengthBar password={newPassword} />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="confirm-password" className="block text-sm font-medium text-gray-700">
                    Confirmar nova senha
                  </label>
                  <div className="relative">
                    <PasswordField
                      id="confirm-password"
                      value={confirmPassword}
                      onChange={setConfirmPassword}
                      placeholder="Repita a nova senha"
                      autoComplete="new-password"
                    />
                  </div>
                  {passwordsMismatch && (
                    <p className="flex items-center gap-1 text-xs text-red-600">
                      <XCircle className="h-3 w-3" /> As senhas não coincidem.
                    </p>
                  )}
                  {passwordsMatch && (
                    <p className="flex items-center gap-1 text-xs text-green-600">
                      <CheckCircle className="h-3 w-3" /> As senhas coincidem.
                    </p>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || passwordsMismatch || !currentPassword || !newPassword || !confirmPassword}
                className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold text-white transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ background: "linear-gradient(135deg, #1a3a2a 0%, #2d5c42 100%)" }}
              >
                {loading ? "Alterando senha…" : "Alterar senha"}
              </button>
            </form>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}

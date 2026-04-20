import { useState, useEffect } from 'react';
import AdminLayout from '../../components/admin-layout';
import { stripeApi, type StripeSettings } from '../../lib/api';

type Mode = 'test' | 'live';

export default function AdminStripePage() {
  const [settings, setSettings]       = useState<StripeSettings | null>(null);
  const [loading, setLoading]         = useState(true);
  const [saving, setSaving]           = useState(false);
  const [error, setError]             = useState<string | null>(null);
  const [success, setSuccess]         = useState<string | null>(null);

  const [publishableKey, setPublishableKey] = useState('');
  const [secretKey, setSecretKey]           = useState('');
  const [webhookSecret, setWebhookSecret]   = useState('');
  const [mode, setMode]                     = useState<Mode>('test');
  const [enabled, setEnabled]               = useState(false);

  useEffect(() => {
    stripeApi.getSettings()
      .then(s => {
        setSettings(s);
        setMode(s.mode);
        setEnabled(s.enabled);
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);

    try {
      const updated = await stripeApi.saveSettings({
        publishableKey,
        secretKey,
        webhookSecret,
        mode,
        enabled,
      });
      setSettings(updated);
      setPublishableKey('');
      setSecretKey('');
      setWebhookSecret('');
      setSuccess('Configurações do Stripe salvas com sucesso.');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Erro ao salvar configurações.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout>
      <div className="max-w-2xl mx-auto space-y-8">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Stripe — Configuração de Pagamentos</h1>
          <p className="mt-1 text-sm text-zinc-500">
            Configure as chaves da API do Stripe para aceitar pagamentos com cartão de crédito.
          </p>
        </div>

        {/* Status card */}
        {settings && !loading && (
          <div className={`rounded-xl border p-4 flex items-center gap-3 ${
            settings.isConfigured
              ? 'bg-emerald-50 border-emerald-200'
              : 'bg-amber-50 border-amber-200'
          }`}>
            <span className={`text-2xl ${settings.isConfigured ? 'text-emerald-600' : 'text-amber-600'}`}>
              {settings.isConfigured ? '✓' : '⚠'}
            </span>
            <div>
              <p className={`text-sm font-semibold ${settings.isConfigured ? 'text-emerald-800' : 'text-amber-800'}`}>
                {settings.isConfigured
                  ? `Stripe configurado e ativo — Modo ${settings.modeLabel}`
                  : 'Stripe não configurado ou desabilitado'}
              </p>
              {settings.isConfigured && (
                <p className="text-xs text-emerald-600 mt-0.5">
                  Publishable Key: {settings.publishableKeyMasked} &nbsp;·&nbsp;
                  Secret: {settings.secretKeyMasked}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSave} className="bg-white rounded-xl border border-zinc-200 shadow-sm divide-y divide-zinc-100">
          <div className="px-6 py-5">
            <h2 className="text-base font-semibold text-zinc-800 mb-4">Chaves da API</h2>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">
                  Publishable Key
                  {settings?.publishableKeyMasked && (
                    <span className="ml-2 text-xs text-zinc-400 font-normal">
                      (atual: {settings.publishableKeyMasked})
                    </span>
                  )}
                </label>
                <input
                  type="text"
                  value={publishableKey}
                  onChange={e => setPublishableKey(e.target.value)}
                  placeholder="pk_test_... ou pk_live_..."
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent"
                />
                <p className="mt-1 text-xs text-zinc-400">Deixe em branco para manter a chave atual.</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">
                  Secret Key
                  {settings?.secretKeyMasked && (
                    <span className="ml-2 text-xs text-zinc-400 font-normal">
                      (atual: {settings.secretKeyMasked})
                    </span>
                  )}
                </label>
                <input
                  type="password"
                  value={secretKey}
                  onChange={e => setSecretKey(e.target.value)}
                  placeholder="sk_test_... ou sk_live_..."
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent"
                  autoComplete="new-password"
                />
                <p className="mt-1 text-xs text-zinc-400">Deixe em branco para manter a chave atual.</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">
                  Webhook Secret
                  {settings?.webhookSecretMasked && (
                    <span className="ml-2 text-xs text-zinc-400 font-normal">
                      (atual: {settings.webhookSecretMasked})
                    </span>
                  )}
                </label>
                <input
                  type="password"
                  value={webhookSecret}
                  onChange={e => setWebhookSecret(e.target.value)}
                  placeholder="whsec_..."
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent"
                  autoComplete="new-password"
                />
                <p className="mt-1 text-xs text-zinc-400">
                  Gerado no painel Stripe em Developers → Webhooks. Deixe em branco para manter.
                </p>
              </div>
            </div>
          </div>

          <div className="px-6 py-5">
            <h2 className="text-base font-semibold text-zinc-800 mb-4">Configurações</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Modo</label>
                <div className="flex gap-3">
                  {(['test', 'live'] as Mode[]).map(m => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMode(m)}
                      className={`flex-1 rounded-lg border py-2 text-sm font-medium transition-colors ${
                        mode === m
                          ? m === 'test'
                            ? 'bg-amber-100 border-amber-400 text-amber-800'
                            : 'bg-emerald-100 border-emerald-400 text-emerald-800'
                          : 'bg-white border-zinc-200 text-zinc-500 hover:bg-zinc-50'
                      }`}
                    >
                      {m === 'test' ? '🧪 Teste' : '🚀 Produção'}
                    </button>
                  ))}
                </div>
                {mode === 'live' && (
                  <p className="mt-2 text-xs text-red-600 font-medium">
                    Modo Produção: os pagamentos serão cobrados de verdade. Use apenas com chaves live_.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-zinc-700">Habilitar Stripe</p>
                  <p className="text-xs text-zinc-400">Ao desabilitar, o checkout via Stripe ficará indisponível.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setEnabled(v => !v)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    enabled ? 'bg-zinc-900' : 'bg-zinc-300'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      enabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          {/* Webhook URL info */}
          <div className="px-6 py-5 bg-zinc-50 rounded-b-xl">
            <p className="text-xs font-semibold text-zinc-600 mb-1">URL do Webhook (configure no painel Stripe)</p>
            <div className="flex items-center gap-2">
              <code className="flex-1 text-xs bg-white border border-zinc-200 rounded px-3 py-1.5 text-zinc-700 overflow-auto">
                {`${window.location.origin}/api-proxy/stripe/webhook`}
              </code>
              <button
                type="button"
                onClick={() => navigator.clipboard.writeText(`${window.location.origin}/api-proxy/stripe/webhook`)}
                className="text-xs text-zinc-500 hover:text-zinc-800 px-2 py-1.5 border border-zinc-200 rounded bg-white hover:bg-zinc-100 transition-colors"
              >
                Copiar
              </button>
            </div>
            <p className="mt-2 text-xs text-zinc-400">
              Eventos necessários: <code>checkout.session.completed</code>, <code>checkout.session.expired</code>,{' '}
              <code>payment_intent.payment_failed</code>, <code>charge.refunded</code>
            </p>
          </div>

          {/* Alerts */}
          {error && (
            <div className="mx-6 mb-4 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}
          {success && (
            <div className="mx-6 mb-4 rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700">
              {success}
            </div>
          )}

          {/* Submit */}
          <div className="px-6 py-4 flex justify-end">
            <button
              type="submit"
              disabled={saving || loading}
              className="inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {saving ? (
                <>
                  <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Salvando…
                </>
              ) : (
                'Salvar Configurações'
              )}
            </button>
          </div>
        </form>
      </div>
    </AdminLayout>
  );
}

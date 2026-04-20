import { useState } from 'react';
import StoreLayout from '@/components/store-layout';
import { useSettings } from '@/lib/settings-context';
import { contactApi } from '@/lib/api';

function InputField({
  label, name, type = 'text', placeholder, value, onChange, error, required,
}: {
  label: string; name: string; type?: string; placeholder: string;
  value: string; onChange: (v: string) => void; error?: string; required?: boolean;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <input
        type={type}
        name={name}
        required={required}
        placeholder={placeholder}
        value={value}
        onChange={e => onChange(e.target.value)}
        className={`w-full px-4 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 transition
          ${error ? 'border-red-400 focus:ring-red-300' : 'border-gray-200 focus:ring-emerald-800/30'}`}
      />
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

interface FormState {
  name: string; email: string; phone: string; subject: string; message: string;
}

export default function ContactPage() {
  const { settings } = useSettings();

  const waNumber  = settings['contact.whatsapp'] || '5511999999999';
  const waMessage = encodeURIComponent(settings['contact.whatsapp_message'] || 'Olá! Gostaria de saber mais sobre as próteses capilares Interhair Look.');
  const waHref    = `https://wa.me/${waNumber}?text=${waMessage}`;

  const channels = [
    settings['company.email']   && { icon: '📧', label: 'E-mail',              value: settings['company.email'],   href: `mailto:${settings['company.email']}` },
    (settings['contact.whatsapp'] || settings['company.phone']) && {
      icon: '📞', label: 'Telefone / WhatsApp',
      value: settings['company.phone'] || settings['contact.whatsapp'],
      href: waHref,
    },
    settings['company.address'] && { icon: '📍', label: 'Endereço', value: settings['company.address'], href: undefined },
    settings['company.hours']   && { icon: '🕐', label: 'Atendimento', value: settings['company.hours'], href: undefined },
  ].filter(Boolean) as { icon: string; label: string; value: string; href: string | undefined }[];

  const [form, setForm] = useState<FormState>({ name: '', email: '', phone: '', subject: '', message: '' });
  const [errors, setErrors] = useState<Partial<Record<keyof FormState | '_', string>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const set = (key: keyof FormState) => (val: string) => setForm(f => ({ ...f, [key]: val }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setSubmitting(true);
    try {
      await contactApi.submit({
        name:    form.name,
        email:   form.email,
        phone:   form.phone,
        subject: form.subject,
        message: form.message,
      });
      setSuccess(true);
      setForm({ name: '', email: '', phone: '', subject: '', message: '' });
    } catch (err: unknown) {
      const e = err as { errors?: Record<string, string>; message?: string };
      if (e?.errors) setErrors(e.errors);
      else setErrors({ _: e?.message || 'Erro ao enviar mensagem. Tente novamente.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <StoreLayout>
      <div className="py-14 text-center bg-gradient-to-br from-[#1a3a2a] to-[#0d2218]">
        <h1 className="text-3xl md:text-4xl font-bold text-white mb-2">Fale Conosco</h1>
        <p className="text-white/65">Estamos aqui para ajudar você</p>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-16 grid grid-cols-1 md:grid-cols-2 gap-12">
        {/* Contact info */}
        <div>
          <h2 className="text-2xl font-bold text-gray-900 mb-6">Nossos Canais</h2>
          <div className="space-y-5">
            {channels.map((c) => (
              <div key={c.label} className="flex items-start gap-4">
                <span className="text-2xl">{c.icon}</span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">{c.label}</p>
                  {c.href ? (
                    <a href={c.href} target="_blank" rel="noopener noreferrer" className="font-medium text-gray-900 hover:text-emerald-800 transition-colors">
                      {c.value}
                    </a>
                  ) : (
                    <p className="font-medium text-gray-900">{c.value}</p>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* WhatsApp CTA */}
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-3 mt-8 px-6 py-3 rounded-xl font-semibold text-white shadow-md hover:opacity-90 transition-all bg-[#25d366]"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
            </svg>
            Falar no WhatsApp
          </a>
        </div>

        {/* Form */}
        <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-8">
          {success ? (
            <div className="flex flex-col items-center justify-center h-full py-8 text-center">
              <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center mb-4">
                <svg className="w-8 h-8 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-2">Mensagem enviada!</h3>
              <p className="text-gray-600 text-sm leading-relaxed">
                Obrigado pelo contato. Nossa equipe responderá em breve — geralmente em até 24 horas.
              </p>
              <button
                onClick={() => setSuccess(false)}
                className="mt-6 px-5 py-2 rounded-xl text-sm font-medium border border-gray-200 hover:bg-gray-50 transition-colors"
              >
                Enviar outra mensagem
              </button>
            </div>
          ) : (
            <>
              <h2 className="text-xl font-bold text-gray-900 mb-6">Envie uma Mensagem</h2>

              {errors._ && (
                <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
                  {errors._}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <InputField label="Nome" name="name" placeholder="Seu nome completo"
                    value={form.name} onChange={set('name')} error={errors.name} required />
                  <InputField label="E-mail" name="email" type="email" placeholder="seu@email.com"
                    value={form.email} onChange={set('email')} error={errors.email} required />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <InputField label="WhatsApp / Telefone" name="phone" placeholder="(11) 9 9999-9999"
                    value={form.phone} onChange={set('phone')} error={errors.phone} />
                  <InputField label="Assunto" name="subject" placeholder="Como podemos ajudar?"
                    value={form.subject} onChange={set('subject')} error={errors.subject} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Mensagem <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    required
                    rows={5}
                    placeholder="Descreva sua dúvida, pedido ou mensagem…"
                    value={form.message}
                    onChange={e => set('message')(e.target.value)}
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 transition resize-none
                      ${errors.message ? 'border-red-400 focus:ring-red-300' : 'border-gray-200 focus:ring-emerald-800/30'}`}
                  />
                  {errors.message && <p className="mt-1 text-xs text-red-600">{errors.message}</p>}
                  <p className="mt-1 text-xs text-gray-400">{form.message.length} caracteres</p>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 rounded-xl font-semibold text-white shadow-md hover:opacity-90 transition-all bg-gradient-to-r from-[#1a3a2a] to-[#2d5c42] disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  {submitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Enviando…
                    </>
                  ) : (
                    <>
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                      </svg>
                      Enviar Mensagem
                    </>
                  )}
                </button>

                <p className="text-xs text-center text-gray-400">
                  Seus dados são tratados com segurança e não serão compartilhados.
                </p>
              </form>
            </>
          )}
        </div>
      </div>

      {/* Google Maps embed */}
      {settings['map.embed_url'] && (
        <div className="w-full h-80 grayscale hover:grayscale-0 transition-all duration-500">
          <iframe
            src={settings['map.embed_url']}
            className="w-full h-full border-0"
            allowFullScreen
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            title={`Localização ${settings['company.name'] || 'Interhair Look'}`}
          />
        </div>
      )}
    </StoreLayout>
  );
}

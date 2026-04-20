import { useEffect, useState } from 'react';
import { Link } from 'wouter';

export default function CheckoutSuccessPage() {
  const params    = new URLSearchParams(window.location.search);
  const orderId   = params.get('order_id');
  const sessionId = params.get('session_id');

  const [showConfetti, setShowConfetti] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setShowConfetti(false), 4000);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 to-white flex items-center justify-center px-4">
      {/* Simple confetti burst */}
      {showConfetti && (
        <div className="fixed inset-0 pointer-events-none overflow-hidden">
          {Array.from({ length: 20 }).map((_, i) => (
            <span
              key={i}
              className="absolute animate-bounce"
              style={{
                left:  `${Math.random() * 100}%`,
                top:   `${Math.random() * 60}%`,
                fontSize: `${Math.random() * 16 + 12}px`,
                animationDelay: `${Math.random() * 0.5}s`,
                animationDuration: `${Math.random() * 1 + 0.5}s`,
              }}
            >
              {['🎉', '✨', '💝', '🌟', '🎊'][Math.floor(Math.random() * 5)]}
            </span>
          ))}
        </div>
      )}

      <div className="max-w-md w-full text-center space-y-6">
        {/* Success Icon */}
        <div className="mx-auto w-24 h-24 rounded-full bg-emerald-100 flex items-center justify-center shadow-lg">
          <svg className="w-12 h-12 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>

        {/* Message */}
        <div>
          <h1 className="text-3xl font-bold text-zinc-900">Pagamento confirmado!</h1>
          <p className="mt-2 text-zinc-500">
            Seu pedido foi recebido com sucesso. Em breve entraremos em contato para confirmar os detalhes.
          </p>
        </div>

        {/* Order details */}
        {orderId && (
          <div className="rounded-xl bg-white border border-zinc-200 shadow-sm p-4 text-left space-y-2">
            <p className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Detalhes do Pedido</p>
            <div className="flex justify-between text-sm">
              <span className="text-zinc-500">Número do pedido</span>
              <span className="font-mono text-zinc-700 text-xs">{orderId.slice(0, 8)}…</span>
            </div>
            {sessionId && (
              <div className="flex justify-between text-sm">
                <span className="text-zinc-500">Sessão Stripe</span>
                <span className="font-mono text-zinc-700 text-xs">{sessionId.slice(0, 12)}…</span>
              </div>
            )}
          </div>
        )}

        {/* WhatsApp CTA */}
        <a
          href="https://wa.me/5511999999999?text=Olá! Acabei de realizar um pedido e gostaria de acompanhar."
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 w-full rounded-xl bg-[#25D366] px-6 py-3 text-white font-semibold hover:bg-[#1ebe5d] transition-colors"
        >
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
            <path d="M12 0C5.374 0 0 5.373 0 12c0 2.118.549 4.107 1.51 5.842L.063 23.938 6.29 22.5A11.946 11.946 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22c-1.896 0-3.668-.52-5.186-1.425l-.37-.22-3.838.999 1.02-3.735-.24-.383A9.946 9.946 0 012 12C2 6.477 6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z"/>
          </svg>
          Falar com a equipe no WhatsApp
        </a>

        {/* Back to store */}
        <Link
          to="/"
          className="block text-sm text-zinc-400 hover:text-zinc-700 transition-colors"
        >
          ← Voltar à loja
        </Link>
      </div>
    </div>
  );
}

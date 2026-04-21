import { useEffect, useState } from 'react';
import { useSettings } from '@/lib/settings-context';

export default function DevModePage() {
  const { settings } = useSettings();
  const message = settings['site.dev_message']
    || 'Estamos construindo algo incrível. Novas funcionalidades chegando em breve!';
  const whatsapp = settings['contact.whatsapp'];
  const waMsg    = encodeURIComponent(settings['contact.whatsapp_message'] ?? 'Olá! Gostaria de mais informações.');

  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), 80);
    return () => clearInterval(id);
  }, []);

  const lines = [
    '> Inicializando servidor de produção...',
    '> Compilando módulos otimizados...',
    '> Executando testes de qualidade...',
    '> Preparando deploy final...',
    '> Quase lá! ✓',
  ];
  const visibleLines = lines.slice(0, Math.min(Math.floor(tick / 18) + 1, lines.length));
  const currentLineProgress = Math.min((tick % 18) / 18, 1);

  const bars = [
    { label: 'Frontend',  pct: 94 },
    { label: 'Backend',   pct: 88 },
    { label: 'Design',    pct: 97 },
    { label: 'Testes',    pct: 76 },
  ];

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center px-4 relative overflow-hidden"
      style={{ background: 'linear-gradient(135deg, #0a0f1e 0%, #0d1b3e 50%, #080d1a 100%)' }}
    >
      <style>{`
        @keyframes logo-float { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-6px)} }
        @keyframes pulse-blue { 0%,100%{box-shadow:0 0 30px rgba(99,102,241,.25),0 8px 40px rgba(0,0,0,.5)} 50%{box-shadow:0 0 70px rgba(99,102,241,.6),0 8px 40px rgba(0,0,0,.5)} }
        @keyframes ring-spin  { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
        @keyframes bar-fill   { from{width:0} to{width:var(--w)} }
        @keyframes blink      { 0%,100%{opacity:1} 50%{opacity:0} }
        @keyframes grid-drift { 0%{background-position:0 0} 100%{background-position:40px 40px} }
        @keyframes particle   { 0%{transform:translateY(0) scale(1);opacity:.6} 100%{transform:translateY(-120px) scale(0);opacity:0} }
      `}</style>

      {/* Animated grid */}
      <div
        className="absolute inset-0 opacity-[0.04] pointer-events-none"
        style={{
          backgroundImage: 'linear-gradient(rgba(99,102,241,.5) 1px,transparent 1px),linear-gradient(90deg,rgba(99,102,241,.5) 1px,transparent 1px)',
          backgroundSize: '40px 40px',
          animation: 'grid-drift 8s linear infinite',
        }}
      />

      {/* Glow orbs */}
      <div className="absolute top-[-8%] right-[-8%] w-[500px] h-[500px] rounded-full opacity-10 pointer-events-none"
        style={{ background: 'radial-gradient(circle, #6366f1 0%, transparent 70%)' }} />
      <div className="absolute bottom-[-12%] left-[-8%] w-[500px] h-[500px] rounded-full opacity-8 pointer-events-none"
        style={{ background: 'radial-gradient(circle, #8b5cf6 0%, transparent 70%)' }} />

      {/* Floating particles */}
      {[...Array(6)].map((_, i) => (
        <div
          key={i}
          className="absolute w-1 h-1 rounded-full pointer-events-none"
          style={{
            left: `${15 + i * 14}%`,
            bottom: '10%',
            background: i % 2 === 0 ? '#6366f1' : '#c9a227',
            animation: `particle ${2.5 + i * 0.4}s ease-out ${i * 0.6}s infinite`,
          }}
        />
      ))}

      <div className="relative z-10 flex flex-col items-center text-center max-w-xl w-full gap-0">

        {/* Logo */}
        <div className="mb-7 relative">
          <div className="relative mx-auto" style={{ width: 150, height: 150 }}>
            <div className="absolute inset-0 rounded-full"
              style={{
                background: 'conic-gradient(from 0deg, transparent 55%, rgba(99,102,241,.7) 75%, transparent 100%)',
                animation: 'ring-spin 3s linear infinite',
              }}
            />
            <div className="absolute inset-[3px] rounded-full"
              style={{ background: 'linear-gradient(135deg, #0a0f1e, #0d1b3e)' }}
            />
            <img
              src="/logo-interhair.jpeg"
              alt="Interhair Look"
              className="absolute inset-[6px] rounded-full object-cover"
              style={{ animation: 'logo-float 3.5s ease-in-out infinite, pulse-blue 3s ease-in-out infinite' }}
            />
          </div>
        </div>

        {/* Status badge */}
        <div
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider mb-6"
          style={{
            background: 'rgba(99,102,241,0.15)',
            border: '1px solid rgba(99,102,241,0.5)',
            color: '#818cf8',
          }}
        >
          <span className="w-2 h-2 rounded-full" style={{ background: '#818cf8', animation: 'pulse 1.5s ease-in-out infinite' }} />
          Em Desenvolvimento
        </div>

        <h1 className="text-3xl sm:text-4xl font-bold text-white mb-3 leading-tight">
          Algo incrível está{' '}
          <span style={{ color: '#818cf8' }}>sendo criado</span>
        </h1>

        <p className="text-base leading-relaxed mb-8" style={{ color: 'rgba(255,255,255,0.6)' }}>
          {message}
        </p>

        {/* Progress bars */}
        <div className="w-full mb-8 space-y-3 text-left">
          {bars.map(({ label, pct }) => (
            <div key={label}>
              <div className="flex justify-between text-xs mb-1" style={{ color: 'rgba(255,255,255,0.5)' }}>
                <span>{label}</span>
                <span style={{ color: '#818cf8' }}>{pct}%</span>
              </div>
              <div className="w-full h-1.5 rounded-full" style={{ background: 'rgba(255,255,255,0.07)' }}>
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${pct}%`,
                    background: 'linear-gradient(90deg, #6366f1, #8b5cf6)',
                    boxShadow: '0 0 8px rgba(99,102,241,0.6)',
                    transition: 'width 1.2s ease-out',
                  }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Terminal */}
        <div
          className="w-full rounded-2xl overflow-hidden mb-8 text-left"
          style={{
            background: 'rgba(0,0,0,0.5)',
            border: '1px solid rgba(99,102,241,0.25)',
            backdropFilter: 'blur(12px)',
          }}
        >
          <div className="flex items-center gap-1.5 px-4 py-3 border-b" style={{ borderColor: 'rgba(99,102,241,0.2)' }}>
            <span className="w-3 h-3 rounded-full bg-red-500 opacity-70" />
            <span className="w-3 h-3 rounded-full bg-yellow-500 opacity-70" />
            <span className="w-3 h-3 rounded-full bg-green-500 opacity-70" />
            <span className="ml-3 text-xs font-mono" style={{ color: 'rgba(255,255,255,0.3)' }}>deploy.log</span>
          </div>
          <div className="px-4 py-3 space-y-1 min-h-[100px]">
            {visibleLines.map((line, i) => (
              <p
                key={i}
                className="text-xs font-mono"
                style={{ color: i === visibleLines.length - 1 ? '#a5b4fc' : 'rgba(165,180,252,0.5)' }}
              >
                {i === visibleLines.length - 1 && currentLineProgress < 1
                  ? line.slice(0, Math.floor(line.length * currentLineProgress))
                  : line}
                {i === visibleLines.length - 1 && currentLineProgress < 1 && (
                  <span style={{ animation: 'blink 0.8s step-end infinite' }}>█</span>
                )}
              </p>
            ))}
          </div>
        </div>

        <div className="w-24 h-px mb-7" style={{ background: 'linear-gradient(90deg,transparent,rgba(99,102,241,.5),transparent)' }} />

        <p className="text-sm mb-4" style={{ color: 'rgba(255,255,255,0.4)' }}>
          Precisa de ajuda urgente?
        </p>

        {whatsapp && (
          <a
            href={`https://wa.me/${whatsapp}?text=${waMsg}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-semibold text-sm transition-all duration-200 hover:scale-105"
            style={{
              background: 'linear-gradient(135deg, #25d366 0%, #128c7e 100%)',
              color: '#fff',
              boxShadow: '0 4px 20px rgba(37,211,102,0.3)',
            }}
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
            </svg>
            Falar no WhatsApp
          </a>
        )}

        <p className="mt-10 text-xs" style={{ color: 'rgba(255,255,255,0.2)' }}>
          © {new Date().getFullYear()} Interhair Look — Próteses Capilares Premium
        </p>
      </div>
    </div>
  );
}

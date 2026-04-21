import { useEffect, useState } from 'react';
import { useSettings } from '@/lib/settings-context';

function useCountdown(targetIso: string) {
  const [diff, setDiff] = useState<number | null>(null);

  useEffect(() => {
    if (!targetIso) { setDiff(null); return; }
    const target = new Date(targetIso).getTime();
    if (isNaN(target)) { setDiff(null); return; }

    const tick = () => {
      const d = Math.max(0, target - Date.now());
      setDiff(d);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [targetIso]);

  if (diff === null) return null;
  const totalSec = Math.floor(diff / 1000);
  const days    = Math.floor(totalSec / 86400);
  const hours   = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { days, hours, minutes, seconds, done: diff === 0 };
}

function ClockUnit({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex flex-col items-center">
      <div
        className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl flex items-center justify-center text-2xl sm:text-3xl font-mono font-bold shadow-lg"
        style={{
          background: 'rgba(255,255,255,0.1)',
          border: '1px solid rgba(201,162,39,0.4)',
          color: '#c9a227',
          backdropFilter: 'blur(8px)',
        }}
      >
        {String(value).padStart(2, '0')}
      </div>
      <span className="text-xs mt-1.5 uppercase tracking-widest" style={{ color: 'rgba(201,162,39,0.7)' }}>
        {label}
      </span>
    </div>
  );
}

export default function MaintenancePage() {
  const { settings } = useSettings();
  const countdown = useCountdown(settings['site.maintenance_end_time'] ?? '');
  const message   = settings['site.maintenance_message']
    || 'Estamos aprimorando nossa plataforma para oferecer uma experiência ainda melhor. Voltamos em breve!';
  const whatsapp  = settings['contact.whatsapp'];
  const waMsg     = encodeURIComponent(settings['contact.whatsapp_message'] ?? 'Olá! Gostaria de mais informações.');

  const [dots, setDots] = useState('');
  useEffect(() => {
    const id = setInterval(() => setDots(d => d.length >= 3 ? '' : d + '.'), 600);
    return () => clearInterval(id);
  }, []);

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center px-4 relative overflow-hidden"
      style={{
        background: 'linear-gradient(135deg, #0b1f14 0%, #1a3a2a 50%, #0f2318 100%)',
      }}
    >
      <div
        className="absolute top-[-10%] right-[-10%] w-[500px] h-[500px] rounded-full opacity-10 pointer-events-none"
        style={{ background: 'radial-gradient(circle, #c9a227 0%, transparent 70%)' }}
      />
      <div
        className="absolute bottom-[-15%] left-[-10%] w-[600px] h-[600px] rounded-full opacity-5 pointer-events-none"
        style={{ background: 'radial-gradient(circle, #4ade80 0%, transparent 70%)' }}
      />
      <div
        className="absolute inset-0 opacity-5 pointer-events-none"
        style={{
          backgroundImage: 'linear-gradient(rgba(201,162,39,0.3) 1px, transparent 1px), linear-gradient(90deg, rgba(201,162,39,0.3) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />

      <div className="relative z-10 flex flex-col items-center text-center max-w-xl w-full">
        <div className="mb-8 relative">
          <style>{`
            @keyframes pulse-glow {
              0%, 100% { box-shadow: 0 0 30px rgba(201,162,39,0.25), 0 8px 40px rgba(0,0,0,0.5); }
              50%       { box-shadow: 0 0 70px rgba(201,162,39,0.55), 0 8px 40px rgba(0,0,0,0.5); }
            }
            @keyframes logo-float {
              0%, 100% { transform: translateY(0px); }
              50%       { transform: translateY(-6px); }
            }
            @keyframes ring-spin {
              from { transform: rotate(0deg); }
              to   { transform: rotate(360deg); }
            }
          `}</style>

          <div className="relative mx-auto" style={{ width: 160, height: 160 }}>
            <div
              className="absolute inset-0 rounded-full"
              style={{
                background: 'conic-gradient(from 0deg, transparent 60%, rgba(201,162,39,0.6) 80%, transparent 100%)',
                animation: 'ring-spin 4s linear infinite',
              }}
            />
            <div
              className="absolute inset-[3px] rounded-full"
              style={{ background: 'linear-gradient(135deg, #0b1f14, #1a3a2a)' }}
            />
            <img
              src="/logo-interhair.jpeg"
              alt="Interhair Look"
              className="absolute inset-[6px] rounded-full object-cover"
              style={{
                animation: 'logo-float 3.5s ease-in-out infinite, pulse-glow 3s ease-in-out infinite',
              }}
            />
          </div>
        </div>

        <div
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider mb-6"
          style={{
            background: 'rgba(239,68,68,0.15)',
            border: '1px solid rgba(239,68,68,0.4)',
            color: '#f87171',
          }}
        >
          <span
            className="w-2 h-2 rounded-full"
            style={{ background: '#f87171', animation: 'pulse 1.5s ease-in-out infinite' }}
          />
          Em Manutenção
        </div>

        <h1 className="text-3xl sm:text-4xl font-bold text-white mb-4 leading-tight">
          Voltamos{' '}
          <span style={{ color: '#c9a227' }}>em breve{dots}</span>
        </h1>

        <p className="text-base sm:text-lg leading-relaxed mb-10" style={{ color: 'rgba(255,255,255,0.65)' }}>
          {message}
        </p>

        {countdown && !countdown.done && (
          <div className="mb-10 w-full">
            <p className="text-xs uppercase tracking-widest mb-4" style={{ color: 'rgba(201,162,39,0.6)' }}>
              Previsão de retorno
            </p>
            <div className="flex items-center justify-center gap-3 sm:gap-5">
              {countdown.days > 0 && <ClockUnit value={countdown.days}    label="dias"     />}
              <ClockUnit value={countdown.hours}   label="horas"    />
              <div className="text-2xl font-bold" style={{ color: 'rgba(201,162,39,0.5)', marginBottom: 20 }}>:</div>
              <ClockUnit value={countdown.minutes} label="minutos"  />
              <div className="text-2xl font-bold" style={{ color: 'rgba(201,162,39,0.5)', marginBottom: 20 }}>:</div>
              <ClockUnit value={countdown.seconds} label="segundos" />
            </div>
          </div>
        )}

        {countdown?.done && (
          <div
            className="mb-10 px-5 py-3 rounded-xl text-sm font-medium"
            style={{ background: 'rgba(74,222,128,0.15)', border: '1px solid rgba(74,222,128,0.3)', color: '#4ade80' }}
          >
            ✅ A manutenção foi concluída. Recarregue a página!
          </div>
        )}

        <div className="w-24 h-px mb-8" style={{ background: 'linear-gradient(90deg, transparent, rgba(201,162,39,0.5), transparent)' }} />

        <p className="text-sm mb-4" style={{ color: 'rgba(255,255,255,0.45)' }}>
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

        <p className="mt-12 text-xs" style={{ color: 'rgba(255,255,255,0.25)' }}>
          © {new Date().getFullYear()} Interhair Look — Próteses Capilares Premium
        </p>
      </div>
    </div>
  );
}

import StoreLayout from "@/components/store-layout";
import { Link } from "wouter";

export default function AboutPage() {
  return (
    <StoreLayout>
      <div className="py-14 text-center" style={{ background: "linear-gradient(135deg, #1a3a2a, #0d2218)" }}>
        <h1 className="text-3xl md:text-4xl font-bold text-white mb-2">Sobre a Interhair Look</h1>
        <p style={{ color: "rgba(255,255,255,0.65)" }}>Nossa história e missão</p>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-16 space-y-12">
        <section className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Nossa Missão</h2>
          <p className="text-gray-600 leading-relaxed text-lg">
            A Interhair Look nasceu com um propósito claro: devolver confiança, autoestima e beleza a cada pessoa que
            passa por tratamentos que afetam o cabelo. Acreditamos que toda mulher e todo homem merecem se sentir
            bonitos e seguros todos os dias.
          </p>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {[
            { title: "Qualidade Premium", desc: "Trabalhamos apenas com os melhores materiais do mercado, garantindo conforto, naturalidade e durabilidade em cada produto." },
            { title: "Atendimento Especializado", desc: "Nossa equipe é treinada para entender as necessidades únicas de cada cliente e oferecer a solução perfeita." },
            { title: "Personalização Total", desc: "Cada prótese pode ser adaptada em cor, textura e tamanho para corresponder ao seu cabelo natural." },
            { title: "Suporte Contínuo", desc: "Acompanhamos nossos clientes em toda a jornada — da escolha à manutenção do produto." },
          ].map((item) => (
            <div key={item.title} className="p-6 rounded-2xl border border-gray-100 shadow-sm bg-white">
              <h3 className="font-semibold text-lg mb-2" style={{ color: "#1a3a2a" }}>{item.title}</h3>
              <p className="text-gray-500 text-sm leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </section>

        <div className="text-center">
          <Link href="/produtos">
            <button className="px-8 py-4 rounded-xl font-semibold text-white shadow-md hover:opacity-90 transition-all"
              style={{ background: "linear-gradient(135deg, #1a3a2a, #2d5c42)" }}>
              Conhecer Produtos
            </button>
          </Link>
        </div>
      </div>
    </StoreLayout>
  );
}

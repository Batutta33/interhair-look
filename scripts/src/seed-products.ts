import pg from "pg";

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL must be set");
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const products = [
  {
    name: "Peruca Lace Front Liso Luxo",
    description: "Peruca de cabelo humano 100% com lace front invisível. Textura lisa sedosa, brilho natural, acabamento premium artesanal. Ideal para uso diário.",
    price: 2890.00,
    original_price: 3200.00,
    images: ["https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=600"],
    type: "Peruca completa",
    color: "Castanho",
    style: "Liso",
    gender: "Feminino",
    material: "Cabelo humano 100%",
    stock: 15,
    active: true,
    rating: 4.9,
    review_count: 47,
  },
  {
    name: "Peruca Full Lace Ondulada Dourada",
    description: "Peruca full lace com ondas suaves e naturais. Cabelo humano virgem, sem química. Alta fidelidade à cor e textura natural.",
    price: 3450.00,
    original_price: 3900.00,
    images: ["https://images.unsplash.com/photo-1516975080664-ed2fc6a32937?w=600"],
    type: "Peruca completa",
    color: "Loiro",
    style: "Ondulado",
    gender: "Feminino",
    material: "Cabelo humano virgem",
    stock: 8,
    active: true,
    rating: 4.8,
    review_count: 31,
  },
  {
    name: "Prótese Capilar Masculina Premium",
    description: "Prótese capilar masculina com base ultra-fina em poliuretano. Fio a fio artesanal, aparência totalmente natural. Sistema de fixação avançado.",
    price: 1890.00,
    original_price: null,
    images: ["https://images.unsplash.com/photo-1489980557514-251d61e3eeb6?w=600"],
    type: "Prótese parcial",
    color: "Preto",
    style: "Liso",
    gender: "Masculino",
    material: "Cabelo humano 100%",
    stock: 20,
    active: true,
    rating: 4.7,
    review_count: 89,
  },
  {
    name: "Topper Volumizador Castanho Escuro",
    description: "Topper para cobertura do topo da cabeça. Aumenta volume e densidade com naturalidade. Clip in de fácil aplicação.",
    price: 890.00,
    original_price: 1100.00,
    images: ["https://images.unsplash.com/photo-1595152452543-e5fc28ebc2b8?w=600"],
    type: "Topper",
    color: "Castanho",
    style: "Ondulado",
    gender: "Feminino",
    material: "Fibra premium",
    stock: 35,
    active: true,
    rating: 4.6,
    review_count: 124,
  },
  {
    name: "Peruca Cacheada Afro Luxo",
    description: "Peruca com cachos definidos e elásticos. Cabelo natural, leve e respirável. Estrutura em renda que simula o couro cabeludo real.",
    price: 2100.00,
    original_price: null,
    images: ["https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=600"],
    type: "Peruca completa",
    color: "Preto",
    style: "Cacheado",
    gender: "Feminino",
    material: "Cabelo humano 100%",
    stock: 12,
    active: true,
    rating: 4.9,
    review_count: 56,
  },
  {
    name: "Franja Francesa Natural",
    description: "Franja postiça natural com blend de fios humanos. Clip in invisível, fácil de aplicar. Estilo parisiense elegante.",
    price: 320.00,
    original_price: 420.00,
    images: ["https://images.unsplash.com/photo-1560472354-b33ff0c44a43?w=600"],
    type: "Franja",
    color: "Castanho",
    style: "Liso",
    gender: "Feminino",
    material: "Misto premium",
    stock: 50,
    active: true,
    rating: 4.5,
    review_count: 203,
  },
  {
    name: "Prótese Masculina Ruiva Artesanal",
    description: "Prótese parcial com fios em tom ruivo natural. Base em monofilamento respirável. Fixação com fita dupla face médica.",
    price: 2200.00,
    original_price: 2600.00,
    images: ["https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=600"],
    type: "Prótese parcial",
    color: "Ruivo",
    style: "Liso",
    gender: "Masculino",
    material: "Cabelo humano 100%",
    stock: 6,
    active: true,
    rating: 4.8,
    review_count: 18,
  },
  {
    name: "Peruca Grisalha Elegante Unissex",
    description: "Peruca em tons de prata e grisalho. Design moderno e sofisticado, ideal para quem abraça a naturalidade da maturidade com estilo.",
    price: 1750.00,
    original_price: null,
    images: ["https://images.unsplash.com/photo-1548142813-c348350df52b?w=600"],
    type: "Peruca completa",
    color: "Grisalho",
    style: "Ondulado",
    gender: "Unissex",
    material: "Fibra premium",
    stock: 9,
    active: true,
    rating: 4.7,
    review_count: 34,
  },
  {
    name: "Topper Volumizador Loiro Platinado",
    description: "Topper para volume com cor loiro platinado. Tons frios e luminosos para look moderno. Fixação discreta por clips.",
    price: 980.00,
    original_price: 1200.00,
    images: ["https://images.unsplash.com/photo-1619103570914-cf8eba7e9b6a?w=600"],
    type: "Topper",
    color: "Loiro",
    style: "Liso",
    gender: "Feminino",
    material: "Fibra premium",
    stock: 22,
    active: true,
    rating: 4.6,
    review_count: 77,
  },
  {
    name: "Peruca Full Lace Cacheada Ruiva",
    description: "Peruca com cachos soltos e cor ruiva vibrante. Cabelo humano 100%, altamente estilizável. Lace front invisível.",
    price: 3100.00,
    original_price: 3500.00,
    images: ["https://images.unsplash.com/photo-1584466977773-e625c37cdd50?w=600"],
    type: "Peruca completa",
    color: "Ruivo",
    style: "Cacheado",
    gender: "Feminino",
    material: "Cabelo humano 100%",
    stock: 5,
    active: true,
    rating: 4.9,
    review_count: 22,
  },
  {
    name: "Prótese Masculina Castanha Ultra-Thin",
    description: "Prótese de ultra alta fidelidade com base ultra-fina (0.04mm). Imperceptível ao toque, resistente à água. Resultado cirúrgico.",
    price: 2650.00,
    original_price: null,
    images: ["https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=600"],
    type: "Prótese parcial",
    color: "Castanho",
    style: "Liso",
    gender: "Masculino",
    material: "Cabelo humano 100%",
    stock: 11,
    active: true,
    rating: 5.0,
    review_count: 9,
  },
  {
    name: "Franja Lateral Cacheada Preta",
    description: "Franja postiça com cachos laterais. Cabelo natural com brilho intenso. Perfeita para adicionar estilo em segundos.",
    price: 280.00,
    original_price: 350.00,
    images: ["https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=600"],
    type: "Franja",
    color: "Preto",
    style: "Cacheado",
    gender: "Feminino",
    material: "Misto premium",
    stock: 40,
    active: true,
    rating: 4.4,
    review_count: 155,
  },
];

async function seedProducts() {
  const existing = await pool.query("SELECT COUNT(*) as count FROM products");
  const count = parseInt(existing.rows[0].count, 10);

  if (count >= products.length) {
    console.log(`Products already seeded (${count} products in database)`);
    await pool.end();
    return;
  }

  for (const product of products) {
    await pool.query(
      `INSERT INTO products (name, description, price, original_price, images, type, color, style, gender, material, stock, active, rating, review_count)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
      [
        product.name,
        product.description,
        product.price,
        product.original_price,
        product.images,
        product.type,
        product.color,
        product.style,
        product.gender,
        product.material,
        product.stock,
        product.active,
        product.rating,
        product.review_count,
      ]
    );
  }

  console.log(`Seeded ${products.length} products`);
  await pool.end();
}

seedProducts().catch(console.error);

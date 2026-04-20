import { Router, type IRouter } from "express";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SETTINGS_FILE = path.join(process.cwd(), "store-settings.json");

export const DEFAULT_SETTINGS = {
  storeName: "CapellaHair",
  storeTagline: "A Arte de Renascer",
  heroTitle: "Sua Confiança, Nossa Obra-Prima",
  heroSubtitle: "Próteses capilares premium confeccionadas artesanalmente para quem não aceita menos que a perfeição.",
  whatsappNumber: "5511999999999",
  whatsappMessage: "Olá! Tenho interesse nos produtos da CapellaHair.",
  contactEmail: "contato@capellahair.com",
  aboutTitle: "Nossa História",
  aboutText:
    "A CapellaHair nasceu da paixão pela transformação e pela autoestima. Fundada por especialistas em próteses capilares, a marca une tecnologia de ponta com artesanato brasileiro para entregar peças que vão além do visual — elas devolvem confiança e liberdade.",
  freeShippingThreshold: 500,
  shippingCost: 0,
  lowStockThreshold: 5,
  instagramUrl: "",
  facebookUrl: "",
  tiktokUrl: "",
  metaTitle: "CapellaHair — Próteses Capilares Premium",
  metaDescription:
    "Próteses capilares de alta qualidade feitas com cabelo humano 100%. Experiência premium, resultado natural.",
  maintenanceMode: false,
  currency: "BRL",
  orderConfirmationEmail: true,
  orderNotificationEmail: "",
};

export type StoreSettings = typeof DEFAULT_SETTINGS;

async function readSettings(): Promise<StoreSettings> {
  try {
    const content = await fs.readFile(SETTINGS_FILE, "utf-8");
    return { ...DEFAULT_SETTINGS, ...JSON.parse(content) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

async function writeSettings(settings: StoreSettings): Promise<void> {
  await fs.writeFile(SETTINGS_FILE, JSON.stringify(settings, null, 2), "utf-8");
}

const router: IRouter = Router();

router.get("/admin/settings", async (req, res): Promise<void> => {
  const settings = await readSettings();
  res.json(settings);
});

router.put("/admin/settings", async (req, res): Promise<void> => {
  const current = await readSettings();
  const updated: StoreSettings = { ...current, ...req.body };
  await writeSettings(updated);
  res.json(updated);
});

export default router;

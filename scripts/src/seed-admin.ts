import pg from "pg";
import bcrypt from "bcryptjs";

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL must be set");
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL ?? "admin@capellahair.com";
  const password = process.env.ADMIN_PASSWORD ?? "admin123";
  const name = "Administrador CapellaHair";

  const existing = await pool.query("SELECT id FROM admins WHERE email = $1", [email]);

  if (existing.rows.length > 0) {
    console.log(`Admin already exists: ${email}`);
    await pool.end();
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);

  await pool.query(
    "INSERT INTO admins (email, name, password_hash) VALUES ($1, $2, $3)",
    [email, name, passwordHash]
  );

  console.log(`Admin created: ${email} / ${password}`);
  await pool.end();
}

seedAdmin().catch(console.error);

import fs from "fs/promises";
import path from "path";

const SECRETS_FILE = path.join(process.cwd(), "server-secrets.json");

export async function readSecrets(): Promise<Record<string, string>> {
  try {
    const content = await fs.readFile(SECRETS_FILE, "utf-8");
    return JSON.parse(content);
  } catch {
    return {};
  }
}

export async function writeSecret(key: string, value: string): Promise<void> {
  const secrets = await readSecrets();
  secrets[key] = value;
  await fs.writeFile(SECRETS_FILE, JSON.stringify(secrets, null, 2), "utf-8");
  process.env[key] = value;
}

export async function getSecret(key: string): Promise<string | undefined> {
  if (process.env[key]) return process.env[key];
  const secrets = await readSecrets();
  return secrets[key] || undefined;
}

export async function deleteSecret(key: string): Promise<void> {
  const secrets = await readSecrets();
  delete secrets[key];
  delete process.env[key];
  await fs.writeFile(SECRETS_FILE, JSON.stringify(secrets, null, 2), "utf-8");
}

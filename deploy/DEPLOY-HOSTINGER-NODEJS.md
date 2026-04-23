# Deploy na Hostinger — Web App Node.js + GitHub

## Visão Geral

Este deploy usa **dois produtos da Hostinger**:

| Produto | Para quê | Custo estimado |
|---|---|---|
| **Web App Node.js** | Frontend React + API Node.js | ≈ R$ 25/mês |
| **Hospedagem Compartilhada** | API PHP (interhair-api) | ≈ R$ 10/mês |

> A Hostinger não suporta PHP dentro do Web App Node.js. Por isso, a API PHP
> precisa de hospedagem separada.

---

## Parte 1 — API PHP (Hospedagem Compartilhada)

### 1.1 Criar conta de hospedagem compartilhada
No painel Hostinger, adicione um plano de **Hospedagem Compartilhada** e
associe um subdomínio, ex: `api.seudominio.com`

### 1.2 Subir os arquivos da API PHP
Envie via SFTP (FileZilla) a pasta `artifacts/interhair-api/` para `public_html/`

```
public_html/
├── public/          ← conteúdo de interhair-api/public/
├── src/
├── vendor/
├── composer.json
└── .env             ← criar com os valores de deploy/php-api.env
```

### 1.3 Configurar o domínio PHP para apontar para public/
No Hostinger, configure o Document Root do domínio para `public_html/public`

### 1.4 Configurar variáveis da API PHP
Crie `public_html/.env` baseado em `deploy/php-api.env`.

### 1.5 Instalar dependências PHP
Via SSH no painel Hostinger:
```bash
cd ~/public_html
composer install --no-dev --optimize-autoloader
```

### 1.6 Restaurar o banco de dados
A Hostinger compartilhada oferece MySQL — você precisará adaptar a API PHP
para MySQL, **ou** usar um serviço PostgreSQL externo gratuito como:
- [Neon](https://neon.tech) — PostgreSQL gratuito, fácil de configurar
- [Supabase](https://supabase.com) — PostgreSQL gratuito

```bash
# Após criar o banco no Neon ou Supabase, restaurar o backup:
psql "postgresql://usuario:senha@host/banco" < backups/interhair_20260420_172207.sql
```

---

## Parte 2 — Node.js Web App (Frontend + API Node)

### 2.1 Subir o código para o GitHub
Certifique-se que o projeto está em um repositório GitHub (público ou privado).

```bash
git remote add origin https://github.com/seu-usuario/interhair-look.git
git push -u origin main
```

### 2.2 Criar o Web App Node.js na Hostinger
1. Painel Hostinger → **Web App** → **Criar App**
2. Conectar ao GitHub → selecionar o repositório
3. Configurar:

| Campo | Valor |
|---|---|
| **Branch** | `main` |
| **Node.js Version** | `20` |
| **Build Command** | `npm install -g pnpm && pnpm install --frozen-lockfile && pnpm run build:hostinger` |
| **Start Command** | `node artifacts/api-server/dist/index.mjs` |
| **Root Directory** | `/` (raiz do repositório) |

### 2.3 Configurar variáveis de ambiente
Na Hostinger → Web App → **Environment Variables**, adicione cada variável
do arquivo `.env.example`:

| Variável | Valor |
|---|---|
| `NODE_ENV` | `production` |
| `PORT` | `3000` |
| `DATABASE_URL` | URL do PostgreSQL (Neon ou Supabase) |
| `SESSION_SECRET` | Valor aleatório (veja abaixo) |
| `JWT_SECRET` | Mesmo valor configurado na API PHP (recomendado) |
| `FRONTEND_URL` | URL pública do site, ex: `https://seudominio.com` |
| `PHP_API_URL` | URL do subdomínio PHP, ex: `https://api.seudominio.com` |
| `STRIPE_SECRET_KEY` | Sua chave Stripe (se usar pagamentos) |

**Gerar SESSION_SECRET:**
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 2.4 Deploy
Clique em **Deploy** na Hostinger. O processo será:
1. Clonar o repositório GitHub
2. Executar o Build Command (instala dependências, builda TypeScript e React)
3. Iniciar o Start Command (servidor Node.js servindo o site completo)

---

## Como funciona em produção

```
Usuário
  ↓  HTTPS
seudominio.com (Node.js Web App)
  ├── /           → Serve React (arquivos estáticos em api-server/public/)
  ├── /api/       → API Node.js (Stripe, etc.)
  ├── /api-proxy/ → Proxy transparente → api.seudominio.com/api/ (PHP)
  └── /uploads/   → Proxy transparente → api.seudominio.com/uploads/ (PHP)
```

O usuário acessa apenas **um domínio**. A separação PHP/Node é invisível.

---

## Deploy automático (CI/CD)

Após o setup inicial, cada `git push main`:
1. GitHub Actions executa o build e typecheck (`.github/workflows/ci.yml`)
2. Se passar, a Hostinger detecta o push e faz redeploy automático

---

## Checklist final

- [ ] Banco PostgreSQL criado (Neon ou Supabase) e backup restaurado
- [ ] API PHP no subdomínio `.env` configurado
- [ ] `PHP_API_URL` configurado no Web App Node.js
- [ ] `SESSION_SECRET` configurado (valor aleatório único)
- [ ] `JWT_SECRET` configurado no Web App Node.js com o mesmo valor da API PHP
- [ ] `FRONTEND_URL` configurado com a URL pública do site
- [ ] Build Command e Start Command configurados na Hostinger
- [ ] Primeiro deploy realizado com sucesso
- [ ] Testado: login, listagem de produtos, upload de imagem

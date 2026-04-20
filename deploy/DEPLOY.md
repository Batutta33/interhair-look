# Guia de Deploy — Interhair Look na Hostinger VPS

## Pré-requisitos no servidor (Ubuntu 22.04)

```bash
# Atualizar sistema
apt update && apt upgrade -y

# PHP 8.4 + FPM + extensões necessárias
apt install -y php8.4 php8.4-fpm php8.4-pgsql php8.4-mbstring \
    php8.4-xml php8.4-curl php8.4-intl php8.4-zip

# Composer
curl -sS https://getcomposer.org/installer | php
mv composer.phar /usr/local/bin/composer

# Node.js 20 + pnpm
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt install -y nodejs
npm install -g pnpm pm2

# PostgreSQL
apt install -y postgresql postgresql-contrib

# Nginx + Certbot (SSL gratuito)
apt install -y nginx certbot python3-certbot-nginx
```

---

## 1. Banco de Dados

```bash
# Criar usuário e banco no PostgreSQL
sudo -u postgres psql -c "CREATE USER interhair_user WITH PASSWORD 'SUA_SENHA';"
sudo -u postgres psql -c "CREATE DATABASE interhair_db OWNER interhair_user;"

# Restaurar o backup gerado no Replit
psql -U interhair_user -d interhair_db < backups/interhair_20260420_172207.sql
```

---

## 2. Subir o código para o servidor

```bash
# Opção A — via Git (recomendado)
git clone https://github.com/seu-usuario/interhair-look.git /var/www/interhair

# Opção B — via SFTP
# Envie a pasta inteira pelo FileZilla ou WinSCP para /var/www/interhair
```

---

## 3. PHP API

```bash
cd /var/www/interhair/artifacts/interhair-api

# Instalar dependências (sem pacotes de dev)
composer install --no-dev --optimize-autoloader

# Copiar e preencher o arquivo de ambiente
cp /var/www/interhair/deploy/php-api.env .env
nano .env   # preencher DATABASE_URL, JWT_SECRET, SESSION_SECRET, domínio

# Permissão na pasta de uploads
mkdir -p public/uploads
chown -R www-data:www-data public/uploads
chmod -R 775 public/uploads
```

---

## 4. Node.js API

```bash
cd /var/www/interhair/artifacts/api-server

# Instalar dependências
pnpm install --prod

# Build TypeScript
pnpm run build

# Copiar e preencher o arquivo de ambiente
cp /var/www/interhair/deploy/node-api.env .env
nano .env   # preencher DATABASE_URL, SESSION_SECRET

# Iniciar com PM2 (mantém rodando após reiniciar o servidor)
pm2 start dist/index.js --name "interhair-node-api"
pm2 save
pm2 startup   # seguir as instruções do comando
```

---

## 5. Frontend React

```bash
cd /var/www/interhair

# Instalar dependências
pnpm install

# Gerar build de produção
BASE_PATH=/ PORT=3000 pnpm --filter @workspace/interhair-look run build

# Os arquivos ficam em:
# artifacts/interhair-look/dist/public/
```

---

## 6. Nginx

```bash
# Copiar a configuração
cp /var/www/interhair/deploy/nginx.conf /etc/nginx/sites-available/interhair
ln -s /etc/nginx/sites-available/interhair /etc/nginx/sites-enabled/

# Substituir "seudominio.com" pelo domínio real
nano /etc/nginx/sites-available/interhair

# Testar e aplicar
nginx -t && systemctl reload nginx

# Gerar certificado SSL gratuito
certbot --nginx -d seudominio.com -d www.seudominio.com
```

---

## 7. PHP-FPM como serviço (em vez do servidor embutido)

O Nginx deve se comunicar com o PHP via socket. Edite o nginx.conf e adicione
dentro do `location /api-proxy/`:

```nginx
# Substitua o proxy_pass por:
fastcgi_pass unix:/run/php/php8.4-fpm.sock;
fastcgi_index index.php;
include fastcgi_params;
fastcgi_param SCRIPT_FILENAME /var/www/interhair/artifacts/interhair-api/public/index.php;
```

---

## Verificação final

| Serviço        | Comando de status                    |
|----------------|--------------------------------------|
| Nginx          | `systemctl status nginx`             |
| PHP-FPM        | `systemctl status php8.4-fpm`        |
| Node API       | `pm2 status`                         |
| PostgreSQL     | `systemctl status postgresql`        |

Acesse `https://seudominio.com` — o site deve estar funcionando.

---

## Variáveis a substituir em todos os arquivos

| Placeholder                         | O que colocar                     |
|-------------------------------------|-----------------------------------|
| `seudominio.com`                    | Seu domínio registrado na Hostinger |
| `SUA_SENHA_AQUI`                    | Senha do usuário PostgreSQL        |
| `GERE_UM_NOVO_VALOR_COM_OPENSSL...` | Resultado de `openssl rand -hex 32` |

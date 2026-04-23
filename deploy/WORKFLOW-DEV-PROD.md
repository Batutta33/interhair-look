# Fluxo de Trabalho: Desenvolvimento → Produção

## Arquitetura de Branches

```
develop  →  ambiente de desenvolvimento (Replit / Codex)
main     →  produção automática (Hostinger deploya ao detectar push)
```

## Regras

| Branch   | Quem pode escrever    | Deploy automático |
|----------|-----------------------|-------------------|
| develop  | Replit, Codex, direto | ❌ Não            |
| main     | Apenas via PR         | ✅ Sim (Hostinger)|

---

## Fluxo Normal (dia a dia)

### 1. Desenvolvendo no Replit
Todas as alterações ficam no Replit — sem impacto na produção.

### 2. Usando o Codex (ChatGPT)
O Codex cria um branch automaticamente e abre um PR para `develop`.
Você revisa o PR no GitHub → aprova → merge em `develop`.

### 3. Subindo para Produção
Quando estiver pronto para publicar:
1. Abra o GitHub: github.com/anselmo40/interhair-look
2. Clique em **"Compare & pull request"** (de develop → main)
3. Revise as mudanças
4. Clique em **"Merge pull request"**
5. ✅ Hostinger detecta o push em main e faz o deploy automaticamente

---

## Banco de Dados — Como tratar migrations

### Se alterar o schema do banco:
1. Edite o arquivo `artifacts/interhair-api/database/migrate.php`
2. Crie um novo arquivo `.psql` em `artifacts/interhair-api/database/patches/` (prefixo com data para ordem)
3. Após o merge em main, execute as migrations incrementalmente (sem rota destrutiva):
   - Via CLI (SSH): `php public_html/interhair-api/database/migrate.php`
   - Ou via rota protegida (apenas POST + header):
     `curl -X POST https://api.interhairlook.com.br/migrate -H 'X-MAINTENANCE-TOKEN: <token>'`

### Se o Codex alterar o banco:
O PR do Codex virá com as mudanças no `migrate.php`.
Verifique o diff antes de aprovar o merge.

---

## API PHP — Como atualizar

A API PHP no Hostinger Shared Hosting pode ser atualizada automaticamente com
`.github/workflows/deploy-php.yml` (SFTP + pós-deploy por SSH).

Quando alterar arquivos em `artifacts/interhair-api/`, o workflow publica os
arquivos em `public_html/interhair-api/` e executa smoke check.

---

## GitHub Actions (CI/CD)

Para ativar os workflows automáticos, adicione os arquivos manualmente no GitHub:

### Como adicionar os workflows:
1. Acesse github.com/anselmo40/interhair-look
2. Crie a pasta `.github/workflows/` (clique em "Add file" → "Create new file" → digite `.github/workflows/ci.yml`)
3. Cole o conteúdo do arquivo `deploy/ci-workflow.yml`
4. Repita para `deploy/deploy-workflow.yml`
5. Adicione `.github/workflows/deploy-php.yml` para deploy automático da API PHP

> **Nota:** O token do Replit não tem escopo `workflow` para criar esses arquivos via API.
> Alternativa: regenere o token com o escopo `workflow` em github.com/settings/tokens

---

## Variáveis de Ambiente

### Produção (Hostinger Node.js Web App)
Configure em: Hostinger → Web App → Configurações e reimplantação

| Variável        | Descrição                        |
|-----------------|----------------------------------|
| NODE_ENV        | production                       |
| PORT            | 3000                             |
| DATABASE_URL    | Connection string do Neon        |
| SESSION_SECRET  | Segredo para sessões             |
| PHP_API_URL     | https://api.interhairlook.com.br |

### API PHP (Hostinger Shared Hosting)
Arquivo: `public_html/interhair-api/.env`

| Variável        | Descrição                        |
|-----------------|----------------------------------|
| APP_ENV         | production                       |
| DATABASE_URL    | Connection string do Neon        |
| JWT_SECRET      | Segredo para tokens JWT          |
| CORS_ORIGIN     | https://interhairlook.com.br     |

---

## Resumo Rápido

```
Editar código → branch develop → PR para main → Hostinger deploya
```

**Nunca edite direto na main** — qualquer push em main vai para produção.

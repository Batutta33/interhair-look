<?php

declare(strict_types=1);

/**
 * WARNING: Script destrutivo para bootstrap local.
 * Remove tabelas e recria schema completo. NÃO usar em produção.
 */

require_once dirname(__DIR__) . '/vendor/autoload.php';

$dotenv = Dotenv\Dotenv::createImmutable(dirname(__DIR__));
$dotenv->safeLoad();

$dsn = $_ENV['DATABASE_URL'] ?? getenv('DATABASE_URL');

if (!$dsn) {
    fwrite(STDERR, "ERROR: DATABASE_URL não configurado.\n");
    exit(1);
}

$parsed   = parse_url($dsn);
$host     = $parsed['host']            ?? 'localhost';
$port     = $parsed['port']            ?? 5432;
$dbname   = ltrim($parsed['path'] ?? '/interhair', '/');
$user     = $parsed['user']            ?? '';
$password = $parsed['pass']            ?? '';

$pdoDsn = "pgsql:host={$host};port={$port};dbname={$dbname}";

try {
    $pdo = new PDO($pdoDsn, $user, $password, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
} catch (PDOException $e) {
    fwrite(STDERR, "ERROR: " . $e->getMessage() . "\n");
    exit(1);
}

// Drop all entity tables to apply dual-key schema (id SERIAL + uuid)
$pdo->exec("DROP TABLE IF EXISTS password_reset_tokens CASCADE");
$pdo->exec("DROP TABLE IF EXISTS user_permissions CASCADE");
$pdo->exec("DROP TABLE IF EXISTS users CASCADE");
$pdo->exec("DROP TABLE IF EXISTS products CASCADE");
$pdo->exec("DROP TABLE IF EXISTS orders CASCADE");
$pdo->exec("DROP TABLE IF EXISTS store_stripe_settings CASCADE");
$pdo->exec("DROP TABLE IF EXISTS audit_logs CASCADE");
$pdo->exec("DROP TABLE IF EXISTS store_videos CASCADE");
$pdo->exec("DROP TABLE IF EXISTS store_categories CASCADE");
$pdo->exec("DROP TABLE IF EXISTS home_banners CASCADE");
echo "Old schema dropped.\n";

$schema = <<<SQL

CREATE TABLE IF NOT EXISTS users (
    id                       SERIAL       PRIMARY KEY,
    uuid                     UUID         NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    email                    VARCHAR(255) NOT NULL UNIQUE,
    full_name                VARCHAR(255) NOT NULL,
    password_hash            VARCHAR(255) NOT NULL,
    role                     VARCHAR(50)  NOT NULL DEFAULT 'viewer',
    status                   VARCHAR(20)  NOT NULL DEFAULT 'active',
    credential_access_status VARCHAR(20)  NOT NULL DEFAULT 'ENABLED',
    created_at               TIMESTAMP    NOT NULL DEFAULT NOW(),
    updated_at               TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_permissions (
    user_id    UUID         NOT NULL REFERENCES users(uuid) ON DELETE CASCADE,
    permission VARCHAR(100) NOT NULL,
    PRIMARY KEY (user_id, permission)
);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id           BIGSERIAL    PRIMARY KEY,
    user_id      UUID         NOT NULL REFERENCES users(uuid) ON DELETE CASCADE,
    token_hash   CHAR(64)     NOT NULL UNIQUE,
    expires_at   TIMESTAMP    NOT NULL,
    used_at      TIMESTAMP,
    requested_ip VARCHAR(64)  NOT NULL DEFAULT '',
    created_at   TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email  ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role   ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_status ON users(status);
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_user_open
    ON password_reset_tokens(user_id, created_at DESC)
    WHERE used_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_expires
    ON password_reset_tokens(expires_at);

CREATE TABLE IF NOT EXISTS products (
    id                   SERIAL       PRIMARY KEY,
    uuid                 UUID         NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    slug                 VARCHAR(120) NOT NULL UNIQUE,
    name                 VARCHAR(255) NOT NULL,
    description          TEXT         NOT NULL DEFAULT '',
    price_cents          INTEGER      NOT NULL DEFAULT 0,
    original_price_cents INTEGER,
    category             VARCHAR(50)  NOT NULL,
    status               VARCHAR(20)  NOT NULL DEFAULT 'active',
    stock                INTEGER      NOT NULL DEFAULT 0,
    images               JSONB        NOT NULL DEFAULT '[]',
    created_at           TIMESTAMP    NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
CREATE INDEX IF NOT EXISTS idx_products_status   ON products(status);
CREATE INDEX IF NOT EXISTS idx_products_stock    ON products(stock);
CREATE INDEX IF NOT EXISTS idx_products_status_created_at
    ON products(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_products_status_category_created_at
    ON products(status, category, created_at DESC);

CREATE TABLE IF NOT EXISTS orders (
    id                    SERIAL       PRIMARY KEY,
    uuid                  UUID         NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    customer_email        VARCHAR(255) NOT NULL,
    customer_name         VARCHAR(255) NOT NULL,
    customer_phone        VARCHAR(50),
    status                VARCHAR(30)  NOT NULL DEFAULT 'pending',
    total_cents           INTEGER      NOT NULL DEFAULT 0,
    items                 JSONB        NOT NULL DEFAULT '[]',
    notes                 TEXT,
    stripe_session_id     VARCHAR(255),
    stripe_payment_intent VARCHAR(255),
    created_at            TIMESTAMP    NOT NULL DEFAULT NOW(),
    updated_at            TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_status                ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_customer_email        ON orders(customer_email);
CREATE INDEX IF NOT EXISTS idx_orders_created_at            ON orders(created_at);
CREATE INDEX IF NOT EXISTS idx_orders_status_created_at
    ON orders(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_customer_email_created_at
    ON orders(customer_email, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_stripe_session ON orders(stripe_session_id) WHERE stripe_session_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_stripe_pi      ON orders(stripe_payment_intent) WHERE stripe_payment_intent IS NOT NULL;

CREATE TABLE IF NOT EXISTS store_stripe_settings (
    id                 SERIAL       PRIMARY KEY,
    uuid               UUID         NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    publishable_key    TEXT         NOT NULL DEFAULT '',
    secret_key_enc     TEXT         NOT NULL DEFAULT '',
    webhook_secret_enc TEXT         NOT NULL DEFAULT '',
    mode               VARCHAR(10)  NOT NULL DEFAULT 'test',
    enabled            BOOLEAN      NOT NULL DEFAULT FALSE,
    updated_at         TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id          SERIAL       PRIMARY KEY,
    uuid        UUID         NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    action      VARCHAR(50)  NOT NULL,
    resource    VARCHAR(50)  NOT NULL,
    resource_id VARCHAR(255),
    user_id     UUID,
    user_email  VARCHAR(255),
    user_name   VARCHAR(255),
    meta        JSONB        NOT NULL DEFAULT '{}',
    created_at  TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_action     ON audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_resource   ON audit_logs(resource);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id    ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);

CREATE TABLE IF NOT EXISTS store_videos (
    id           SERIAL       PRIMARY KEY,
    uuid         UUID         NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    title        VARCHAR(255) NOT NULL,
    youtube_id   VARCHAR(50)  NOT NULL,
    description  TEXT         NOT NULL DEFAULT '',
    status       VARCHAR(20)  NOT NULL DEFAULT 'active',
    access_level VARCHAR(20)  NOT NULL DEFAULT 'free',
    sort_order   INTEGER      NOT NULL DEFAULT 0,
    created_at   TIMESTAMP    NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_store_videos_status     ON store_videos(status);
CREATE INDEX IF NOT EXISTS idx_store_videos_sort_order ON store_videos(sort_order);
CREATE INDEX IF NOT EXISTS idx_store_videos_status_sort_created_at
    ON store_videos(status, sort_order, created_at ASC);
ALTER TABLE store_videos ADD COLUMN IF NOT EXISTS access_level VARCHAR(20) NOT NULL DEFAULT 'free';

CREATE TABLE IF NOT EXISTS store_categories (
    id          SERIAL       PRIMARY KEY,
    uuid        UUID         NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    name        VARCHAR(120) NOT NULL,
    slug        VARCHAR(60)  NOT NULL UNIQUE,
    description TEXT         NOT NULL DEFAULT '',
    status      VARCHAR(20)  NOT NULL DEFAULT 'active',
    sort_order  INTEGER      NOT NULL DEFAULT 0,
    created_at  TIMESTAMP    NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_store_categories_slug       ON store_categories(slug);
CREATE INDEX IF NOT EXISTS idx_store_categories_status     ON store_categories(status);
CREATE INDEX IF NOT EXISTS idx_store_categories_sort_order ON store_categories(sort_order);

CREATE TABLE IF NOT EXISTS contact_messages (
    id         SERIAL       PRIMARY KEY,
    name       VARCHAR(200) NOT NULL,
    email      VARCHAR(200) NOT NULL,
    phone      VARCHAR(50)  NOT NULL DEFAULT '',
    subject    VARCHAR(300) NOT NULL DEFAULT '',
    message    TEXT         NOT NULL,
    status     VARCHAR(20)  NOT NULL DEFAULT 'unread'
                            CHECK (status IN ('unread','read','replied','archived')),
    ip_address VARCHAR(50)  NOT NULL DEFAULT '',
    created_at TIMESTAMP    NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contact_messages_status     ON contact_messages(status);
CREATE INDEX IF NOT EXISTS idx_contact_messages_created_at ON contact_messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_contact_messages_ip_created_at
    ON contact_messages(ip_address, created_at DESC);

CREATE TABLE IF NOT EXISTS contact_replies (
    id          SERIAL       PRIMARY KEY,
    message_id  INTEGER      NOT NULL REFERENCES contact_messages(id) ON DELETE CASCADE,
    admin_name  VARCHAR(200) NOT NULL DEFAULT '',
    body        TEXT         NOT NULL,
    email_sent  BOOLEAN      NOT NULL DEFAULT FALSE,
    email_error TEXT         NOT NULL DEFAULT '',
    sent_at     TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contact_replies_message_id ON contact_replies(message_id);

CREATE TABLE IF NOT EXISTS system_errors (
    id             SERIAL       PRIMARY KEY,
    level          VARCHAR(20)  NOT NULL DEFAULT 'error',
    source         VARCHAR(200) NOT NULL DEFAULT 'php',
    message        TEXT         NOT NULL DEFAULT '',
    context        TEXT         NOT NULL DEFAULT '{}',
    stack_trace    TEXT         NOT NULL DEFAULT '',
    request_uri    VARCHAR(500) NOT NULL DEFAULT '',
    request_method VARCHAR(10)  NOT NULL DEFAULT '',
    ip             VARCHAR(100) NOT NULL DEFAULT '',
    user_agent     VARCHAR(500) NOT NULL DEFAULT '',
    created_at     TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_system_errors_level      ON system_errors(level);
CREATE INDEX IF NOT EXISTS idx_system_errors_created_at ON system_errors(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_system_errors_source     ON system_errors(source);

-- ── Brute-force / rate-limit tracking ────────────────────────────────────────
-- NEVER dropped on restart — records accumulate across deployments.
-- Rows older than 1 h are pruned automatically by LoginRateLimiterService.
CREATE TABLE IF NOT EXISTS login_attempts (
    id           SERIAL        PRIMARY KEY,
    ip           VARCHAR(64)   NOT NULL,
    email        VARCHAR(255)  NOT NULL DEFAULT '',
    attempted_at TIMESTAMP     NOT NULL DEFAULT NOW(),
    success      BOOLEAN       NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_login_attempts_ip_time
    ON login_attempts(ip, attempted_at DESC);
CREATE INDEX IF NOT EXISTS idx_login_attempts_cleanup
    ON login_attempts(attempted_at);

CREATE TABLE IF NOT EXISTS site_settings (
    key        VARCHAR(100) PRIMARY KEY,
    value      TEXT         NOT NULL DEFAULT '',
    updated_at TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS home_banners (
    id          SERIAL       PRIMARY KEY,
    uuid        UUID         NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    badge       VARCHAR(200) NOT NULL DEFAULT '',
    title       TEXT         NOT NULL DEFAULT '',
    subtitle    TEXT         NOT NULL DEFAULT '',
    cta_text    VARCHAR(200) NOT NULL DEFAULT '',
    cta_href    VARCHAR(500) NOT NULL DEFAULT '/',
    img_url     TEXT         NOT NULL DEFAULT '',
    align       VARCHAR(10)  NOT NULL DEFAULT 'left',
    sort_order  INTEGER      NOT NULL DEFAULT 0,
    active      BOOLEAN      NOT NULL DEFAULT true,
    created_at  TIMESTAMP    NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_home_banners_sort ON home_banners(sort_order);
CREATE INDEX IF NOT EXISTS idx_home_banners_active_sort_created_at
    ON home_banners(active, sort_order, created_at ASC);

SQL;

try {
    $pdo->exec($schema);
    echo "Migration executada com sucesso.\n";
} catch (PDOException $e) {
    fwrite(STDERR, "ERROR ao executar migration: " . $e->getMessage() . "\n");
    exit(1);
}

// Seed: ensure super_admin exists
// ⚠️  SECURITY: password_hash is ONLY set on initial creation.
//     On restarts the existing password is NEVER touched — user-defined
//     passwords survive API restarts, redeploys and schema migrations.
$adminId    = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890';
$adminEmail = 'anselmo@interhairlook.com.br';
$adminHash  = password_hash('admin123', PASSWORD_BCRYPT, ['cost' => 12]);
$now        = date('Y-m-d H:i:s');

$pdo->prepare(
    'INSERT INTO users (uuid, email, full_name, password_hash, role, status, credential_access_status, created_at, updated_at)
     VALUES (:uuid, :email, :full_name, :hash, :role, :status, :cas, :created_at, :updated_at)
     ON CONFLICT (email) DO UPDATE SET
       full_name  = EXCLUDED.full_name,
       role       = EXCLUDED.role,
       status     = EXCLUDED.status,
       updated_at = EXCLUDED.updated_at
       -- password_hash intentionally excluded: preserves user-set passwords across restarts'
)->execute([
    'uuid'       => $adminId,
    'email'      => $adminEmail,
    'full_name'  => 'Anselmo — Look Admin',
    'hash'       => $adminHash,
    'role'       => 'super_admin',
    'status'     => 'active',
    'cas'        => 'ENABLED',
    'created_at' => $now,
    'updated_at' => $now,
]);

$actualUuid = $pdo->query("SELECT uuid FROM users WHERE email = " . $pdo->quote($adminEmail))->fetchColumn();

$permissions = [
    'users:manage', 'users:view', 'products:manage', 'products:view',
    'orders:manage', 'orders:view', 'customers:view', 'reports:view',
    'settings:manage', 'integrations:manage', 'videos:exclusive',
];
$permStmt = $pdo->prepare(
    'INSERT INTO user_permissions (user_id, permission) VALUES (:user_id, :permission) ON CONFLICT DO NOTHING'
);
foreach ($permissions as $perm) {
    $permStmt->execute(['user_id' => $actualUuid, 'permission' => $perm]);
}

// Check whether the admin was just created (fresh DB) or already existed
$isNewAdmin = ($pdo->query(
    "SELECT created_at = updated_at FROM users WHERE email = " . $pdo->quote($adminEmail)
)->fetchColumn());
$status = $isNewAdmin ? "criado (senha padrão: admin123)" : "existente (senha preservada)";
echo "Seed: super_admin $status — $adminEmail\n";

// Seed: extra demo users
$extraUsers = [
    [
        'id'        => 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
        'email'     => 'gerente@interhairlook.com.br',
        'full_name' => 'Gerente — Look Admin',
        'role'      => 'admin',
        'perms'     => ['products:manage', 'products:view', 'orders:manage', 'orders:view', 'customers:view', 'reports:view', 'videos:exclusive'],
    ],
    [
        'id'        => 'c3d4e5f6-a7b8-9012-cdef-123456789012',
        'email'     => 'visualizador@interhairlook.com.br',
        'full_name' => 'Visualizador — Look',
        'role'      => 'viewer',
        'perms'     => ['products:view', 'orders:view', 'customers:view', 'reports:view'],
    ],
];

foreach ($extraUsers as $u) {
    $hash = password_hash('admin123', PASSWORD_BCRYPT, ['cost' => 12]);
    $pdo->prepare(
        'INSERT INTO users (uuid, email, full_name, password_hash, role, status, credential_access_status, created_at, updated_at)
         VALUES (:uuid, :email, :full_name, :hash, :role, :status, :cas, :created_at, :updated_at)
         ON CONFLICT (email) DO UPDATE SET
           full_name  = EXCLUDED.full_name,
           role       = EXCLUDED.role,
           status     = EXCLUDED.status,
           updated_at = EXCLUDED.updated_at'
    )->execute([
        'uuid'       => $u['id'],
        'email'      => $u['email'],
        'full_name'  => $u['full_name'],
        'hash'       => $hash,
        'role'       => $u['role'],
        'status'     => 'active',
        'cas'        => 'ENABLED',
        'created_at' => $now,
        'updated_at' => $now,
    ]);

    $uid = $pdo->query("SELECT uuid FROM users WHERE email = " . $pdo->quote($u['email']))->fetchColumn();
    foreach ($u['perms'] as $perm) {
        $permStmt->execute(['user_id' => $uid, 'permission' => $perm]);
    }
    echo "Seed: {$u['role']} criado — {$u['email']}\n";
}

// Seed some demo products
$productCount = (int) $pdo->query('SELECT COUNT(*) FROM products')->fetchColumn();

if ($productCount === 0) {
    $now = date('Y-m-d H:i:s');
    $products = [
        ['id' => '11111111-1111-1111-1111-111111111111', 'slug' => 'peruca-lace-full-masculina',       'name' => 'Peruca Lace Full Masculina',       'description' => 'Sistema capilar full lace 100% cabelo humano para homens, corte curto natural. Base ultra-fina invisível.', 'price' => 189000, 'original' => 210000, 'category' => 'peruca',          'stock' => 12, 'img' => 'images/prod-lace-full.png'],
        ['id' => '22222222-2222-2222-2222-222222222222', 'slug' => 'protese-capilar-pelicula-skin',    'name' => 'Prótese Capilar Película Skin',    'description' => 'Película de poliuretano ultrafina 0,04mm para calvície total ou parcial. Resultado hiper-realista.', 'price' => 350000, 'original' => null,   'category' => 'protese_full',    'stock' => 5,  'img' => 'images/prod-pelicula-skin.png'],
        ['id' => '33333333-3333-3333-3333-333333333333', 'slug' => 'protese-parcial-de-topo',          'name' => 'Prótese Parcial de Topo',          'description' => 'Prótese masculina para cobertura de topo e coroa. Base de micropele ultra-fina, fixação segura.', 'price' => 220000, 'original' => 250000, 'category' => 'protese_parcial', 'stock' => 8,  'img' => 'images/prod-toupee.png'],
        ['id' => '44444444-4444-4444-4444-444444444444', 'slug' => 'sistema-mono-masculino',           'name' => 'Sistema Mono Masculino',           'description' => 'Sistema de monofilamento premium para calvície masculina. Ventilação superior e durabilidade.', 'price' => 280000, 'original' => null,   'category' => 'microponto',      'stock' => 3,  'img' => 'images/prod-mono.png'],
        ['id' => '55555555-5555-5555-5555-555555555555', 'slug' => 'protese-custom-premium',           'name' => 'Prótese Custom Premium',           'description' => 'Sistema capilar masculino personalizado sob medida. Cor, textura e corte exatamente como você quer.', 'price' => 89000, 'original' => 110000, 'category' => 'aplique',         'stock' => 20, 'img' => 'images/prod-custom.png'],
        ['id' => '66666666-6666-6666-6666-666666666666', 'slug' => 'kit-manutencao-premium',           'name' => 'Kit Manutenção Premium',           'description' => 'Shampoo, condicionador, removedor de adesivo e fita especial para próteses capilares masculinas.', 'price' => 12000,  'original' => null,   'category' => 'acessorio',       'stock' => 50, 'img' => 'images/prod-kit.png'],
    ];

    $stmt = $pdo->prepare(
        'INSERT INTO products (uuid, slug, name, description, price_cents, original_price_cents, category, status, stock, images, created_at, updated_at)
         VALUES (:uuid, :slug, :name, :desc, :price, :original, :cat, :status, :stock, :images, :now, :now2)'
    );

    foreach ($products as $p) {
        $images = isset($p['img']) ? json_encode([$p['img']]) : '[]';
        $stmt->execute([
            'uuid'     => $p['id'],
            'slug'     => $p['slug'],
            'name'     => $p['name'],
            'desc'     => $p['description'],
            'price'    => $p['price'],
            'original' => $p['original'],
            'cat'      => $p['category'],
            'status'   => 'active',
            'stock'    => $p['stock'],
            'images'   => $images,
            'now'      => $now,
            'now2'     => $now,
        ]);
    }

    echo "Seed: " . count($products) . " produtos demo criados.\n";
}

// Seed demo videos
$videoCount = (int) $pdo->query('SELECT COUNT(*) FROM store_videos')->fetchColumn();
if ($videoCount === 0) {
    $now    = date('Y-m-d H:i:s');
    $videos = [
        ['id' => 'a1a1a1a1-b2b2-c3c3-d4d4-e5e5e5e5e5e5', 'title' => 'Como usar uma prótese capilar',      'youtube_id' => 'ZbbpMYfhLhg', 'description' => 'Aprenda a colocar e cuidar da sua prótese capilar.',             'sort' => 1],
        ['id' => 'b2b2b2b2-c3c3-d4d4-e5e5-f6f6f6f6f6f6', 'title' => 'Cuidados com perucas de cabelo humano', 'youtube_id' => 'UF8uR6Z6KLc', 'description' => 'Dicas essenciais para manter sua peruca por mais tempo.',    'sort' => 2],
        ['id' => 'c3c3c3c3-d4d4-e5e5-f6f6-a7a7a7a7a7a7', 'title' => 'Transformação com prótese capilar',  'youtube_id' => 'dQw4w9WgXcQ', 'description' => 'Veja resultados reais de clientes Interhair Look.',           'sort' => 3],
    ];

    $videoStmt = $pdo->prepare(
        'INSERT INTO store_videos (uuid, title, youtube_id, description, status, sort_order, created_at, updated_at)
         VALUES (:uuid, :title, :yt, :desc, :status, :sort, :now, :now2)'
    );
    foreach ($videos as $v) {
        $videoStmt->execute([
            'uuid'   => $v['id'],
            'title'  => $v['title'],
            'yt'     => $v['youtube_id'],
            'desc'   => $v['description'],
            'status' => 'active',
            'sort'   => $v['sort'],
            'now'    => $now,
            'now2'   => $now,
        ]);
    }
    echo "Seed: " . count($videos) . " vídeos demo criados.\n";
}

// Seed: default categories
$catCount = (int) $pdo->query('SELECT COUNT(*) FROM store_categories')->fetchColumn();

if ($catCount === 0) {
    $now = date('Y-m-d H:i:s');
    $cats = [
        ['id' => 'ca100000-0000-0000-0000-000000000001', 'name' => 'Peruca',          'slug' => 'peruca',          'description' => 'Perucas completas de cabelo humano e sintético.', 'sort' => 1],
        ['id' => 'ca100000-0000-0000-0000-000000000002', 'name' => 'Prótese Full',    'slug' => 'protese_full',    'description' => 'Próteses capilares de cobertura total.',          'sort' => 2],
        ['id' => 'ca100000-0000-0000-0000-000000000003', 'name' => 'Prótese Parcial', 'slug' => 'protese_parcial', 'description' => 'Próteses para cobertura de área específica.',    'sort' => 3],
        ['id' => 'ca100000-0000-0000-0000-000000000004', 'name' => 'Microponto',      'slug' => 'microponto',      'description' => 'Sistema de integração por microponto.',           'sort' => 4],
        ['id' => 'ca100000-0000-0000-0000-000000000005', 'name' => 'Aplique',         'slug' => 'aplique',         'description' => 'Apliques e extensões capilares.',                'sort' => 5],
        ['id' => 'ca100000-0000-0000-0000-000000000006', 'name' => 'Acessório',       'slug' => 'acessorio',       'description' => 'Produtos e acessórios para cuidados capilares.', 'sort' => 6],
    ];

    $catStmt = $pdo->prepare(
        'INSERT INTO store_categories (uuid, name, slug, description, status, sort_order, created_at, updated_at)
         VALUES (:uuid, :name, :slug, :desc, :status, :sort, :now, :now2)'
    );
    foreach ($cats as $c) {
        $catStmt->execute([
            'uuid'   => $c['id'],
            'name'   => $c['name'],
            'slug'   => $c['slug'],
            'desc'   => $c['description'],
            'status' => 'active',
            'sort'   => $c['sort'],
            'now'    => $now,
            'now2'   => $now,
        ]);
    }
    echo "Seed: " . count($cats) . " categorias criadas.\n";
}

// Seed: default site settings
$settingsDefaults = [
    'company.name'             => 'Interhair Look',
    'company.email'            => 'contato@interhairlook.com.br',
    'company.phone'            => '(11) 9 9999-9999',
    'company.address'          => 'São Paulo, SP — Brasil',
    'company.hours'            => 'Seg – Sex, das 9h às 18h',
    'contact.whatsapp'         => '5511999999999',
    'contact.whatsapp_message' => 'Olá! Gostaria de saber mais sobre as próteses capilares Interhair Look.',
    'social.instagram'         => '',
    'social.facebook'          => '',
    'social.youtube'           => '',
    'social.tiktok'            => '',
    'social.linkedin'          => '',
    'seo.title'                => 'Interhair Look — Próteses Capilares Premium',
    'seo.description'          => 'Próteses capilares de alta qualidade para devolver sua confiança e naturalidade.',
    'seo.keywords'             => 'prótese capilar, peruca, cabelo, naturalidade, São Paulo',
    'seo.og_image'             => '',
    'map.embed_url'            => 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d468069.4455736609!2d-46.9258577!3d-23.6821604!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x94ce448183a461d1%3A0x9ba94b08ff335bae!2sSão%20Paulo%2C%20SP!5e0!3m2!1spt-BR!2sbr!4v1713298000000!5m2!1spt-BR!2sbr',
    // SMTP settings (blank = email not configured)
    'smtp.host'      => '',
    'smtp.port'      => '587',
    'smtp.username'  => '',
    'smtp.password'  => '',
    'smtp.from_name' => 'Interhair Look',
    'smtp.from_email'=> 'no-reply@interhairlook.com.br',
    'smtp.encryption'=> 'tls',
    // Error notification
    'notify.enabled'   => 'false',
    'notify.email'     => '',
    'notify.min_level' => 'error',
    // Homepage Hero defaults
    'home.hero_badge'             => 'Próteses Capilares Premium',
    'home.hero_title'             => 'Recupere sua confiança e naturalidade',
    'home.hero_subtitle'          => 'Próteses capilares de alta qualidade, feitas para se adaptar perfeitamente ao seu estilo de vida — com naturalidade, conforto e liberdade total.',
    'home.hero_cta_primary_text'  => 'Ver Produtos',
    'home.hero_cta_primary_href'  => '/produtos',
    'home.hero_cta_secondary_text'=> 'Saiba Mais',
    'home.hero_cta_secondary_href'=> '/sobre',
    'home.social_proof_text'      => '+800 clientes satisfeitos',
    'home.hero_image_url'         => 'static:/images/hero-main.png',
];

$settingStmt = $pdo->prepare(
    'INSERT INTO site_settings (key, value) VALUES (:key, :value) ON CONFLICT (key) DO NOTHING'
);
foreach ($settingsDefaults as $key => $value) {
    $settingStmt->execute(['key' => $key, 'value' => $value]);
}
echo "Seed: configurações padrão criadas.\n";

// Seed: default home banners
$bannerCount = (int) $pdo->query('SELECT COUNT(*) FROM home_banners')->fetchColumn();

if ($bannerCount === 0) {
    $now = date('Y-m-d H:i:s');
    $defaultBanners = [
        [
            'id'       => 'b1111111-1111-1111-1111-111111111111',
            'badge'    => 'Atendimento Especializado',
            'title'    => 'Transforme sua aparência com elegância',
            'subtitle' => 'Nossa equipe de especialistas cria próteses capilares feitas sob medida para o seu perfil único.',
            'cta_text' => 'Agendar Consultoria',
            'cta_href' => '/contato',
            'img_url'  => 'static:/images/banner-salon.png',
            'align'    => 'left',
            'sort'     => 1,
        ],
        [
            'id'       => 'b2222222-2222-2222-2222-222222222222',
            'badge'    => 'Tecnologia Pelicular',
            'title'    => 'Película ultrafina: o estado da arte em próteses',
            'subtitle' => 'Base invisível de poliuretano de 0,04 mm — tão fina que parece pele real. Aderência perfeita por semanas.',
            'cta_text' => 'Explorar Produtos',
            'cta_href' => '/produtos',
            'img_url'  => 'static:/images/banner-product.png',
            'align'    => 'left',
            'sort'     => 2,
        ],
        [
            'id'       => 'b3333333-3333-3333-3333-333333333333',
            'badge'    => 'Resultados Reais',
            'title'    => 'Viva sem limitações com total confiança',
            'subtitle' => 'Pratica esportes, nadar, dormir — sua prótese fica no lugar. Liberdade com naturalidade absoluta.',
            'cta_text' => 'Conhecer a Interhair',
            'cta_href' => '/sobre',
            'img_url'  => 'static:/images/banner-lifestyle.png',
            'align'    => 'right',
            'sort'     => 3,
        ],
    ];

    $bStmt = $pdo->prepare(
        'INSERT INTO home_banners (uuid, badge, title, subtitle, cta_text, cta_href, img_url, align, sort_order, active, created_at, updated_at)
         VALUES (:uuid,:badge,:title,:subtitle,:cta_text,:cta_href,:img_url,:align,:sort,true,:now,:now)'
    );
    foreach ($defaultBanners as $b) {
        $bStmt->execute([
            'uuid'     => $b['id'],
            'badge'    => $b['badge'],
            'title'    => $b['title'],
            'subtitle' => $b['subtitle'],
            'cta_text' => $b['cta_text'],
            'cta_href' => $b['cta_href'],
            'img_url'  => $b['img_url'],
            'align'    => $b['align'],
            'sort'     => $b['sort'],
            'now'      => $now,
        ]);
    }
    echo "Seed: " . count($defaultBanners) . " banners padrão criados.\n";
}

echo "Pronto.\n";

<?php

declare(strict_types=1);

namespace Interhair\Shared\Infra\Http;

use Interhair\Admin\Application\QueryService\DashboardQueryService;
use Interhair\Admin\Interface\Http\DashboardController;
use Interhair\Admin\Interface\Http\UploadController;
use Interhair\Audit\Application\AppService\CreateAuditLogAppService;
use Interhair\Audit\Application\AppService\ListAuditLogsAppService;
use Interhair\Audit\Infra\Repository\PostgresAuditLogRepository;
use Interhair\Audit\Infra\Service\PostgresAuditLogger;
use Interhair\Audit\Interface\Http\AuditLogController;
use Interhair\Auth\Application\AppService\ActivateUserAppService;
use Interhair\Auth\Application\AppService\AuthenticateUserAppService;
use Interhair\Auth\Application\AppService\CreateUserAppService;
use Interhair\Auth\Application\AppService\DeactivateUserAppService;
use Interhair\Auth\Application\AppService\ListUsersAppService;
use Interhair\Auth\Application\AppService\UpdateUserAppService;
use Interhair\Auth\Infra\Repository\PostgresUserRepository;
use Interhair\Auth\Infra\Service\JwtTokenService;
use Interhair\Auth\Interface\Http\AuthController;
use Interhair\Auth\Interface\Http\UserController;
use Interhair\Auth\Infra\Service\PasswordResetService;
use Interhair\Catalog\Application\AppService\CreateProductAppService;
use Interhair\Catalog\Application\AppService\DeleteProductAppService;
use Interhair\Catalog\Application\AppService\ListProductsAppService;
use Interhair\Catalog\Application\AppService\UpdateProductAppService;
use Interhair\Catalog\Infra\Repository\PostgresProductRepository;
use Interhair\Catalog\Interface\Http\ProductController;
use Interhair\Category\Application\AppService\CreateCategoryAppService;
use Interhair\Category\Application\AppService\DeleteCategoryAppService;
use Interhair\Category\Application\AppService\ListCategoriesAppService;
use Interhair\Category\Application\AppService\UpdateCategoryAppService;
use Interhair\Category\Infra\Repository\PostgresCategoryRepository;
use Interhair\Category\Interface\Http\CategoryController;
use Interhair\Content\Application\AppService\CreateVideoAppService;
use Interhair\Content\Application\AppService\GetVideoStreamAppService;
use Interhair\Content\Application\AppService\ListVideosAppService;
use Interhair\Content\Application\AppService\UpdateVideoAppService;
use Interhair\Content\Infra\Repository\PostgresVideoRepository;
use Interhair\Content\Interface\Http\VideoController;
use Interhair\Content\Interface\Http\HomeBannerController;
use Interhair\Sales\Application\AppService\ListOrdersAppService;
use Interhair\Sales\Application\AppService\UpdateOrderStatusAppService;
use Interhair\Sales\Infra\Repository\PostgresOrderRepository;
use Interhair\Sales\Interface\Http\OrderController;
use Interhair\Stripe\Application\AppService\CreateCheckoutSessionAppService;
use Interhair\Stripe\Application\AppService\GetStripeSettingsAppService;
use Interhair\Stripe\Application\AppService\HandleWebhookAppService;
use Interhair\Stripe\Application\AppService\SaveStripeSettingsAppService;
use Interhair\Stripe\Infra\Repository\PostgresStripeSettingsRepository;
use Interhair\Stripe\Infra\Service\KeyEncryptor;
use Interhair\Stripe\Infra\Service\StripeGateway;
use Interhair\Admin\Infra\Logger\ErrorLoggerService;
use Interhair\Admin\Interface\Http\ErrorController;
use Interhair\Contact\Interface\Http\ContactController;
use Interhair\Settings\Interface\Http\SettingsController;
use Interhair\Stripe\Interface\Http\StripeController;
use Interhair\Shared\Infra\Database\PdoConnectionFactory;
use Interhair\Auth\Infra\Service\LoginRateLimiterService;
use Interhair\Shared\Infra\Http\Middleware\AuthMiddleware;
use Interhair\Shared\Infra\Http\Middleware\CorsMiddleware;
use Interhair\Shared\Infra\Http\Middleware\OptionalAuthMiddleware;
use Interhair\Shared\Infra\Http\Middleware\SecurityHeadersMiddleware;
use Throwable;

final class Kernel
{
    private Router $router;

    public function __construct()
    {
        $this->router = new Router();
        $this->boot();
    }

    private function boot(): void
    {
        $pdo = PdoConnectionFactory::create(
            $_ENV['DATABASE_URL'] ?? getenv('DATABASE_URL')
        );

        $jwtSecret    = (string) ($_ENV['JWT_SECRET'] ?? getenv('JWT_SECRET') ?: '');
        $corsOrigin   = (string) ($_ENV['CORS_ORIGIN'] ?? getenv('CORS_ORIGIN') ?: '*');
        $appSecret    = (string) ($_ENV['SESSION_SECRET'] ?? getenv('SESSION_SECRET') ?: '');
        $isProduction = ($_ENV['APP_ENV'] ?? getenv('APP_ENV') ?? 'development') === 'production';

        if ($jwtSecret === '') {
            throw new \RuntimeException('JWT_SECRET Ã© obrigatÃ³rio.');
        }
        if ($appSecret === '') {
            throw new \RuntimeException('SESSION_SECRET Ã© obrigatÃ³rio.');
        }
        if ($isProduction && ($corsOrigin === '' || $corsOrigin === '*')) {
            throw new \RuntimeException('CORS_ORIGIN deve ser definido explicitamente em produÃ§Ã£o.');
        }
        if ($corsOrigin === '') {
            $corsOrigin = '*';
        }

        $tokenService      = new JwtTokenService($jwtSecret);
        $userRepository    = new PostgresUserRepository($pdo);
        $productRepository = new PostgresProductRepository($pdo);
        $orderRepository   = new PostgresOrderRepository($pdo);
        $videoRepository    = new PostgresVideoRepository($pdo);
        $categoryRepository = new PostgresCategoryRepository($pdo);

        // â”€â”€ Audit BC â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        $auditLogRepository    = new PostgresAuditLogRepository($pdo);
        $createAuditLogService = new CreateAuditLogAppService($auditLogRepository);
        $auditLogger           = new PostgresAuditLogger($createAuditLogService);
        $listAuditLogsService  = new ListAuditLogsAppService($auditLogRepository);
        $auditLogController    = new AuditLogController($listAuditLogsService);

        // â”€â”€ Auth BC â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        $rateLimiter = new LoginRateLimiterService($pdo);
        $frontendUrlRaw = $_ENV['FRONTEND_URL'] ?? getenv('FRONTEND_URL');
        $frontendUrl = is_string($frontendUrlRaw) ? trim($frontendUrlRaw) : '';
        if ($frontendUrl === '') {
            $appUrlRaw = $_ENV['APP_URL'] ?? getenv('APP_URL');
            $frontendUrl = is_string($appUrlRaw) ? trim($appUrlRaw) : '';
        }
        if ($frontendUrl === '' && $corsOrigin !== '*') {
            $frontendUrl = $corsOrigin;
        }
        $authController = new AuthController(
            new AuthenticateUserAppService($userRepository, $tokenService, $auditLogger, $rateLimiter),
            new \Interhair\Auth\Application\AppService\ChangePasswordAppService($userRepository, $auditLogger),
            new PasswordResetService($pdo, $userRepository, $auditLogger, $frontendUrl)
        );

        $userController = new UserController(
            new CreateUserAppService($userRepository, $auditLogger),
            new ListUsersAppService($userRepository),
            new ActivateUserAppService($userRepository, $auditLogger),
            new DeactivateUserAppService($userRepository, $auditLogger),
            new UpdateUserAppService($userRepository, $auditLogger),
            new \Interhair\Auth\Application\AppService\GrantUserPermissionAppService($userRepository, $auditLogger),
            $userRepository
        );

        // â”€â”€ Catalog BC â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        $productController = new ProductController(
            new CreateProductAppService($productRepository, $auditLogger),
            new ListProductsAppService($productRepository),
            new UpdateProductAppService($productRepository, $auditLogger),
            new DeleteProductAppService($productRepository, $auditLogger),
            $productRepository
        );

        // â”€â”€ Admin BC â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        $dashboardController = new DashboardController(
            new DashboardQueryService($orderRepository, $productRepository, $userRepository)
        );

        $uploadController = new UploadController($pdo);

        // â”€â”€ Sales BC â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        $orderController = new OrderController(
            new ListOrdersAppService($orderRepository),
            new UpdateOrderStatusAppService($orderRepository, $auditLogger),
            $orderRepository
        );

        // â”€â”€ Category BC â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        $categoryController = new CategoryController(
            new CreateCategoryAppService($categoryRepository, $auditLogger),
            new UpdateCategoryAppService($categoryRepository, $auditLogger),
            new ListCategoriesAppService($categoryRepository),
            new DeleteCategoryAppService($categoryRepository, $auditLogger),
            $categoryRepository
        );

        // â”€â”€ Content BC (Home Banners) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        $homeBannerController = new HomeBannerController($pdo);

        // â”€â”€ Content BC (Videos) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        $videoController = new VideoController(
            new CreateVideoAppService($videoRepository, $auditLogger),
            new UpdateVideoAppService($videoRepository, $auditLogger),
            new ListVideosAppService($videoRepository),
            new GetVideoStreamAppService($videoRepository),
            $videoRepository
        );

        // â”€â”€ Stripe BC â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        $keyEncryptor            = new KeyEncryptor($appSecret);
        $stripeSettingsRepo      = new PostgresStripeSettingsRepository($pdo, $keyEncryptor);
        $stripeGateway           = new StripeGateway();
        $stripeController        = new StripeController(
            getSettings:     new GetStripeSettingsAppService($stripeSettingsRepo),
            saveSettings:    new SaveStripeSettingsAppService($stripeSettingsRepo, $auditLogger),
            createCheckout:  new CreateCheckoutSessionAppService($stripeSettingsRepo, $orderRepository, $productRepository, $stripeGateway),
            handleWebhook:   new HandleWebhookAppService($stripeSettingsRepo, $orderRepository, $stripeGateway)
        );

        // â”€â”€ Contact BC â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        $contactController = new ContactController($pdo);

        // â”€â”€ Site Settings BC â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        $settingsController = new SettingsController($pdo);

        // â”€â”€ Error Logger + Admin Errors BC â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        $errorLogger     = new ErrorLoggerService($pdo);
        $errorController = new ErrorController($pdo, $errorLogger);

        // Global unhandled exception â†’ log + clean 500 response
        set_exception_handler(function (\Throwable $e) use ($errorLogger): void {
            try { $errorLogger->logException($e, 'php_unhandled'); } catch (\Throwable) {}
            if (!headers_sent()) {
                header('Content-Type: application/json');
                http_response_code(500);
            }
            echo json_encode(['message' => 'Erro interno do servidor.', 'error' => true]);
        });

        set_error_handler(function (int $errno, string $errstr, string $errfile, int $errline) use ($errorLogger): bool {
            if (!(error_reporting() & $errno)) return false;
            $level = match ($errno) {
                E_ERROR, E_CORE_ERROR, E_COMPILE_ERROR, E_USER_ERROR         => 'critical',
                E_WARNING, E_CORE_WARNING, E_COMPILE_WARNING, E_USER_WARNING  => 'warning',
                default                                                        => 'info',
            };
            try {
                $errorLogger->log(
                    level:         $level,
                    source:        'php',
                    message:       "$errstr (in $errfile:$errline)",
                    context:       ['errno' => $errno, 'file' => $errfile, 'line' => $errline],
                    requestUri:    $_SERVER['REQUEST_URI']    ?? '',
                    requestMethod: $_SERVER['REQUEST_METHOD'] ?? '',
                    ip:            $_SERVER['REMOTE_ADDR']    ?? '',
                    userAgent:     $_SERVER['HTTP_USER_AGENT'] ?? '',
                );
            } catch (\Throwable) {}
            return false; // Let default error handling continue
        });

        $corsMiddleware         = new CorsMiddleware($corsOrigin);
        $authMiddleware         = new AuthMiddleware($tokenService, $userRepository);
        $optionalAuthMiddleware = new OptionalAuthMiddleware($tokenService, $userRepository);
        $securityHeaders        = new SecurityHeadersMiddleware($isProduction);

        $this->router->addMiddleware($securityHeaders);
        $this->router->addMiddleware($corsMiddleware);

        // Auth
        $this->router->post('/api/auth/login',            [$authController, 'login']);
        $this->router->post('/api/auth/forgot-password',  [$authController, 'forgotPassword']);
        $this->router->post('/api/auth/reset-password',   [$authController, 'resetPassword']);
        $this->router->get('/api/auth/me',               fn ($r) => $authMiddleware->handle($r, fn ($req) => $authController->me($req)));
        $this->router->post('/api/auth/change-password', fn ($r) => $authMiddleware->handle($r, fn ($req) => $authController->changePassword($req)));

        // Users â€” static routes must come BEFORE variable-segment routes to avoid shadowing
        $this->router->get('/api/users',                                 fn ($r) => $authMiddleware->handle($r, fn ($req) => $userController->index($req)));
        $this->router->get('/api/users/grantable-permissions',           fn ($r) => $authMiddleware->handle($r, fn ($req) => $userController->grantablePermissions($req)));
        $this->router->get('/api/users/{id}',                            fn ($r, $id) => $authMiddleware->handle($r, fn ($req) => $userController->show($req, $id)));
        $this->router->post('/api/users',                                fn ($r) => $authMiddleware->handle($r, fn ($req) => $userController->store($req)));
        $this->router->patch('/api/users/{id}',                          fn ($r, $id) => $authMiddleware->handle($r, fn ($req) => $userController->update($req, $id)));
        $this->router->patch('/api/users/{id}/activate',                 fn ($r, $id) => $authMiddleware->handle($r, fn ($req) => $userController->activate($req, $id)));
        $this->router->patch('/api/users/{id}/deactivate',               fn ($r, $id) => $authMiddleware->handle($r, fn ($req) => $userController->deactivate($req, $id)));
        $this->router->patch('/api/users/{id}/permissions/{permission}', fn ($r, $id, $perm) => $authMiddleware->handle($r, fn ($req) => $userController->togglePermission($req, $id, $perm)));

        // Products
        $this->router->get('/api/products',               fn ($r) => $productController->index($r));
        $this->router->get('/api/products/slug/{slug}',   fn ($r, $slug) => $productController->showBySlug($r, $slug));
        $this->router->get('/api/products/{id}',          fn ($r, $id) => $productController->show($r, $id));
        $this->router->post('/api/products',              fn ($r) => $authMiddleware->handle($r, fn ($req) => $productController->store($req)));
        $this->router->patch('/api/products/{id}',        fn ($r, $id) => $authMiddleware->handle($r, fn ($req) => $productController->update($req, $id)));
        $this->router->delete('/api/products/{id}',       fn ($r, $id) => $authMiddleware->handle($r, fn ($req) => $productController->destroy($req, $id)));

        // Orders
        $this->router->get('/api/orders',                fn ($r) => $authMiddleware->handle($r, fn ($req) => $orderController->index($req)));
        $this->router->get('/api/orders/{id}',           fn ($r, $id) => $authMiddleware->handle($r, fn ($req) => $orderController->show($req, $id)));
        $this->router->patch('/api/orders/{id}/status',  fn ($r, $id) => $authMiddleware->handle($r, fn ($req) => $orderController->updateStatus($req, $id)));

        // Admin
        $this->router->get('/api/admin/dashboard',  fn ($r) => $authMiddleware->handle($r, fn ($req) => $dashboardController->index($req)));
        $this->router->get('/api/admin/customers',  fn ($r) => $authMiddleware->handle($r, fn ($req) => $orderController->customers($req)));
        $this->router->post('/api/admin/upload',          fn ($r) => $authMiddleware->handle($r, fn ($req) => $uploadController->upload($req)));
        $this->router->post('/api/admin/upload/logo',     fn ($r) => $authMiddleware->handle($r, fn ($req) => $uploadController->logo($req)));
        $this->router->post('/api/admin/upload/favicon',  fn ($r) => $authMiddleware->handle($r, fn ($req) => $uploadController->favicon($req)));
        $this->router->delete('/api/admin/upload/logo',   fn ($r) => $authMiddleware->handle($r, fn ($req) => $uploadController->deleteLogo($req)));
        $this->router->delete('/api/admin/upload/favicon',fn ($r) => $authMiddleware->handle($r, fn ($req) => $uploadController->deleteFavicon($req)));
        $this->router->get('/api/admin/audit',      fn ($r) => $authMiddleware->handle($r, fn ($req) => $auditLogController->index($req)));

        // Categories (public + admin)
        $this->router->get('/api/categories',                fn ($r) => $categoryController->publicIndex($r));
        $this->router->get('/api/admin/categories',          fn ($r) => $authMiddleware->handle($r, fn ($req) => $categoryController->index($req)));
        $this->router->post('/api/admin/categories',         fn ($r) => $authMiddleware->handle($r, fn ($req) => $categoryController->store($req)));
        $this->router->patch('/api/admin/categories/{id}',   fn ($r, $id) => $authMiddleware->handle($r, fn ($req) => $categoryController->update($req, $id)));
        $this->router->delete('/api/admin/categories/{id}',  fn ($r, $id) => $authMiddleware->handle($r, fn ($req) => $categoryController->destroy($req, $id)));

        // Videos (public + optional-auth + admin)
        $this->router->get('/api/videos',                fn ($r) => $optionalAuthMiddleware->handle($r, fn ($req) => $videoController->publicIndex($req)));
        $this->router->get('/api/videos/{id}/stream',    fn ($r, $id) => $optionalAuthMiddleware->handle($r, fn ($req) => $videoController->stream($req, $id)));
        $this->router->get('/api/admin/videos',          fn ($r) => $authMiddleware->handle($r, fn ($req) => $videoController->index($req)));
        $this->router->post('/api/admin/videos',         fn ($r) => $authMiddleware->handle($r, fn ($req) => $videoController->store($req)));
        $this->router->patch('/api/admin/videos/{id}',   fn ($r, $id) => $authMiddleware->handle($r, fn ($req) => $videoController->update($req, $id)));
        $this->router->delete('/api/admin/videos/{id}',  fn ($r, $id) => $authMiddleware->handle($r, fn ($req) => $videoController->destroy($req, $id)));

        // Stripe BC â€” Admin (protegido)
        $this->router->get('/api/admin/stripe/settings', fn ($r) => $authMiddleware->handle($r, fn ($req) => $stripeController->adminGetSettings($req)));
        $this->router->put('/api/admin/stripe/settings', fn ($r) => $authMiddleware->handle($r, fn ($req) => $stripeController->adminSaveSettings($req)));

        // Stripe BC â€” Public
        $this->router->get('/api/stripe/config',         fn ($r) => $stripeController->publicConfig($r));
        $this->router->post('/api/checkout/session',     fn ($r) => $stripeController->createSession($r));

        // Stripe Webhook â€” raw body, sem auth middleware (verificaÃ§Ã£o por assinatura HMAC)
        $this->router->post('/api/stripe/webhook',       fn ($r) => $stripeController->webhook($r));

        // Contact Messages
        $this->router->post('/api/contact',                                     fn ($r) => $contactController->submit($r));
        $this->router->get('/api/contact/messages',                             fn ($r) => $authMiddleware->handle($r, fn ($req) => $contactController->index($req)));
        $this->router->get('/api/contact/unread-count',                         fn ($r) => $authMiddleware->handle($r, fn ($req) => $contactController->unreadCount($req)));
        $this->router->get('/api/contact/messages/{id}',                        fn ($r, $id) => $authMiddleware->handle($r, fn ($req) => $contactController->show($req, $id)));
        $this->router->patch('/api/contact/messages/{id}/status',               fn ($r, $id) => $authMiddleware->handle($r, fn ($req) => $contactController->updateStatus($req, $id)));
        $this->router->post('/api/contact/messages/{id}/reply',                 fn ($r, $id) => $authMiddleware->handle($r, fn ($req) => $contactController->reply($req, $id)));
        $this->router->get('/api/contact/messages/{id}/replies',                fn ($r, $id) => $authMiddleware->handle($r, fn ($req) => $contactController->replies($req, $id)));
        $this->router->post('/api/contact/test-smtp',                           fn ($r) => $authMiddleware->handle($r, fn ($req) => $contactController->testSmtp($req)));
        $this->router->delete('/api/contact/messages/{id}',                     fn ($r, $id) => $authMiddleware->handle($r, fn ($req) => $contactController->destroy($req, $id)));

        // Home Banners (public + admin)
        $this->router->get('/api/home/banners',              fn ($r) => $homeBannerController->publicIndex());
        $this->router->get('/api/admin/home/banners',        fn ($r) => $authMiddleware->handle($r, fn ($req) => $homeBannerController->index($req)));
        $this->router->post('/api/admin/home/banners',       fn ($r) => $authMiddleware->handle($r, fn ($req) => $homeBannerController->store($req)));
        $this->router->patch('/api/admin/home/banners/reorder', fn ($r) => $authMiddleware->handle($r, fn ($req) => $homeBannerController->reorder($req)));
        $this->router->patch('/api/admin/home/banners/{id}', fn ($r, $id) => $authMiddleware->handle($r, fn ($req) => $homeBannerController->update($req, $id)));
        $this->router->delete('/api/admin/home/banners/{id}',fn ($r, $id) => $authMiddleware->handle($r, fn ($req) => $homeBannerController->destroy($req, $id)));

        // Hero + Banner Image Uploads
        $this->router->post('/api/admin/upload/hero',              fn ($r) => $authMiddleware->handle($r, fn ($req) => $uploadController->heroImage($req)));
        $this->router->delete('/api/admin/upload/hero',            fn ($r) => $authMiddleware->handle($r, fn ($req) => $uploadController->deleteHeroImage($req)));
        $this->router->post('/api/admin/upload/banner/{id}',       fn ($r, $id) => $authMiddleware->handle($r, fn ($req) => $uploadController->bannerImage($req, $id)));
        $this->router->delete('/api/admin/upload/banner/{id}',     fn ($r, $id) => $authMiddleware->handle($r, fn ($req) => $uploadController->deleteBannerImage($req, $id)));

        // Site Settings
        $this->router->get('/api/settings',                 fn ($r) => $settingsController->index());
        $this->router->post('/api/settings/verify-bypass', fn ($r) => $settingsController->verifyBypass($r));
        $this->router->get('/api/admin/settings',          fn ($r) => $authMiddleware->handle($r, fn ($req) => $settingsController->adminIndex($req)));
        $this->router->patch('/api/settings',              fn ($r) => $authMiddleware->handle($r, fn ($req) => $settingsController->update($req)));

        // System Error Logs
        $this->router->get('/api/errors/count',    fn ($r) => $authMiddleware->handle($r, fn ($req) => $errorController->count($req)));
        $this->router->get('/api/errors',          fn ($r) => $authMiddleware->handle($r, fn ($req) => $errorController->index($req)));
        $this->router->get('/api/errors/{id}',     fn ($r, $id) => $authMiddleware->handle($r, fn ($req) => $errorController->show($req, $id)));
        $this->router->delete('/api/errors/{id}',  fn ($r, $id) => $authMiddleware->handle($r, fn ($req) => $errorController->destroyOne($req, $id)));
        $this->router->delete('/api/errors',       fn ($r) => $authMiddleware->handle($r, fn ($req) => $errorController->destroy($req)));
        $this->router->post('/api/errors/report',  fn ($r) => $errorController->report($r)); // public

        $this->router->get('/api/healthz', fn ($r) => JsonResponse::ok(['status' => 'ok', 'service' => 'interhair-api']));
    }

    public function handle(): void
    {
        try {
            $request  = Request::fromGlobals();
            $response = $this->router->dispatch($request);
            $response->send();
        } catch (Throwable $e) {
            $code    = $e->getCode() >= 400 && $e->getCode() < 600 ? $e->getCode() : 500;
            $message = ($_ENV['APP_DEBUG'] ?? 'false') === 'true'
                ? $e->getMessage()
                : 'Erro interno do servidor.';

            JsonResponse::serverError(['message' => $message])->send();

            error_log($e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine());
        }
    }
}




<?php

declare(strict_types=1);

namespace Interhair\Auth\Interface\Http;

use Interhair\Auth\Application\AppService\AuthenticateUserAppService;
use Interhair\Auth\Application\AppService\ChangePasswordAppService;
use Interhair\Auth\Application\DTO\AuthenticateInput;
use Interhair\Auth\Domain\Exception\RateLimitException;
use Interhair\Auth\Infra\Service\PasswordResetService;
use Interhair\Shared\Infra\Http\Request;
use Interhair\Shared\Infra\Http\JsonResponse;
use Interhair\Shared\Domain\Exception\UnauthorizedException;
use DomainException;
use InvalidArgumentException;
use Interhair\Shared\Domain\ValueObject\Email;

final class AuthController
{
    public function __construct(
        private readonly AuthenticateUserAppService $authenticateService,
        private readonly ChangePasswordAppService   $changePasswordService,
        private readonly PasswordResetService       $passwordResetService
    ) {}

    public function login(Request $request): JsonResponse
    {
        $body = $request->json();

        $email    = trim($body['email'] ?? '');
        $password = $body['password'] ?? '';

        if ($email === '' || $password === '') {
            return JsonResponse::unprocessable(['message' => 'E-mail e senha são obrigatórios.']);
        }

        $clientIp = $request->clientIp();

        try {
            $output = $this->authenticateService->execute(
                new AuthenticateInput($email, $password),
                $clientIp
            );

            return JsonResponse::ok([
                'token'       => $output->token,
                'userId'      => $output->userId,
                'email'       => $output->email,
                'fullName'    => $output->fullName,
                'role'        => $output->role,
                'roleLabel'   => $output->roleLabel,
                'permissions' => $output->permissions,
            ]);

        } catch (RateLimitException $e) {
            $retryAfter = $e->retryAfterSeconds();
            header("Retry-After: {$retryAfter}");
            return JsonResponse::tooManyRequests([
                'message'    => 'Muitas tentativas de login. Aguarde antes de tentar novamente.',
                'retryAfter' => $retryAfter,
            ]);

        } catch (UnauthorizedException $e) {
            return JsonResponse::unauthorized(['message' => $e->getMessage()]);

        } catch (\Throwable $e) {
            error_log('[AuthController::login] Unexpected error: ' . $e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine());
            return JsonResponse::error(['message' => 'Erro interno no servidor.']);
        }
    }


    public function forgotPassword(Request $request): JsonResponse
    {
        $body  = $request->json();
        $email = trim((string) ($body['email'] ?? ''));

        if ($email === '') {
            return JsonResponse::unprocessable(['message' => 'Informe o e-mail cadastrado.']);
        }

        try {
            Email::from($email);
        } catch (\Throwable) {
            return JsonResponse::unprocessable(['message' => 'Informe um e-mail válido.']);
        }

        try {
            $this->passwordResetService->requestReset(
                Email::from($email),
                $request->clientIp(),
                $request->header('origin')
            );
        } catch (\Throwable $e) {
            error_log('[AuthController::forgotPassword] Unexpected error: ' . $e->getMessage());
        }

        // Resposta neutra para evitar enumeração de contas.
        return JsonResponse::ok([
            'message' => 'Se o e-mail existir, enviaremos o link de recuperação em instantes.'
        ]);
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $body = $request->json();

        try {
            $this->passwordResetService->resetPassword(
                plainToken:      (string) ($body['token'] ?? ''),
                newPassword:     (string) ($body['newPassword'] ?? ''),
                confirmPassword: (string) ($body['confirmPassword'] ?? ''),
                clientIp:        $request->clientIp(),
            );

            return JsonResponse::ok(['message' => 'Senha redefinida com sucesso.']);
        } catch (DomainException | InvalidArgumentException $e) {
            return JsonResponse::unprocessable(['message' => $e->getMessage()]);
        } catch (\Throwable $e) {
            error_log('[AuthController::resetPassword] Unexpected error: ' . $e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine());
            return JsonResponse::error(['message' => 'Erro interno no servidor.']);
        }
    }

    public function me(Request $request): JsonResponse
    {
        $user = $request->authUser();

        if ($user === null) {
            return JsonResponse::unauthorized(['message' => 'Não autenticado.']);
        }

        return JsonResponse::ok([
            'token'       => $request->bearerToken() ?? '',
            'userId'      => $user['sub'] ?? '',
            'sub'         => $user['sub'] ?? '',
            'email'       => $user['email'] ?? '',
            'fullName'    => $user['fullName'] ?? '',
            'role'        => $user['role'] ?? '',
            'roleLabel'   => $user['roleLabel'] ?? '',
            'permissions' => $user['permissions'] ?? [],
        ]);
    }

    public function changePassword(Request $request): JsonResponse
    {
        $actor = $request->authUser();
        if ($actor === null) {
            return JsonResponse::unauthorized(['message' => 'Não autenticado.']);
        }

        $body = $request->json();
        $currentPassword = $body['currentPassword'] ?? '';
        $newPassword     = $body['newPassword']     ?? '';
        $confirmPassword = $body['confirmPassword'] ?? '';

        if ($currentPassword === '' || $newPassword === '' || $confirmPassword === '') {
            return JsonResponse::unprocessable(['message' => 'Todos os campos de senha são obrigatórios.']);
        }

        try {
            $this->changePasswordService->execute(
                userId:          $actor['sub'],
                currentPassword: $currentPassword,
                newPassword:     $newPassword,
                confirmPassword: $confirmPassword,
                actorId:         $actor['sub'],
                actorEmail:      $actor['email'],
                actorName:       $actor['fullName'] ?? null,
            );

            return JsonResponse::ok(['message' => 'Senha alterada com sucesso.']);
        } catch (DomainException | InvalidArgumentException $e) {
            return JsonResponse::unprocessable(['message' => $e->getMessage()]);
        }
    }
}

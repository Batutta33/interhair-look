<?php

declare(strict_types=1);

namespace Interhair\Shared\Infra\Http;

use FastRoute\Dispatcher;
use FastRoute\RouteCollector;
use function FastRoute\simpleDispatcher;

final class Router
{
    private array $routes     = [];
    private array $middleware = [];
    private ?Dispatcher $dispatcher = null;

    public function addMiddleware(object $middleware): void
    {
        $this->middleware[] = $middleware;
    }

    public function get(string $path, callable $handler): void
    {
        $this->routes[] = ['GET', $path, $handler];
        $this->dispatcher = null;
    }

    public function post(string $path, callable $handler): void
    {
        $this->routes[] = ['POST', $path, $handler];
        $this->dispatcher = null;
    }

    public function put(string $path, callable $handler): void
    {
        $this->routes[] = ['PUT', $path, $handler];
        $this->dispatcher = null;
    }

    public function patch(string $path, callable $handler): void
    {
        $this->routes[] = ['PATCH', $path, $handler];
        $this->dispatcher = null;
    }

    public function delete(string $path, callable $handler): void
    {
        $this->routes[] = ['DELETE', $path, $handler];
        $this->dispatcher = null;
    }

    public function dispatch(Request $request): JsonResponse
    {
        $dispatcher = $this->dispatcher ??= $this->buildDispatcher();
        $info = $dispatcher->dispatch($request->method(), $request->path());

        return match ($info[0]) {
            Dispatcher::NOT_FOUND          => JsonResponse::notFound(['message' => 'Rota não encontrada.']),
            Dispatcher::METHOD_NOT_ALLOWED => JsonResponse::badRequest(['message' => 'Método não permitido.']),
            Dispatcher::FOUND              => $this->runWithMiddleware($request, $info[1], $info[2]),
            default                        => JsonResponse::serverError(['message' => 'Erro interno.']),
        };
    }

    private function buildDispatcher(): Dispatcher
    {
        $routes = $this->routes;

        return simpleDispatcher(function (RouteCollector $r) use ($routes): void {
            foreach ($routes as [$method, $path, $handler]) {
                $r->addRoute($method, $path, $handler);
            }
        });
    }

    private function runWithMiddleware(Request $request, callable $handler, array $vars): JsonResponse
    {
        $pipeline = array_reverse($this->middleware);

        $final = fn (Request $req) => $handler($req, ...array_values($vars));

        foreach ($pipeline as $middleware) {
            $next  = $final;
            $final = fn (Request $req) => $middleware->handle($req, $next);
        }

        return $final($request);
    }
}

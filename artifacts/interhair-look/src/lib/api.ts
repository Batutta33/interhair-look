const BASE_URL = import.meta.env.BASE_URL?.replace(/\/$/, '') ?? '';
const API_BASE = `${BASE_URL}/api-proxy`;
const NODE_API_BASE = `${BASE_URL}/node-api`;
const NODE_ROOT_BASE = BASE_URL || '';

/**
 * Resolve image URLs from the database:
 * - "static:/images/..."  → local static file served by Vite (uses BASE_URL)
 * - "/uploads/..."        → file uploaded via PHP API (served via /uploads proxy)
 * - "http..."             → external URL, used as-is
 * - ""                    → returns ""
 */
export function resolveImgUrl(url: string | null | undefined): string {
  if (!url) return '';
  if (url.startsWith('static:')) return `${BASE_URL}${url.slice(7)}`;
  if (url.startsWith('/uploads/')) return `${BASE_URL}${url}`;
  return url;
}

function getToken(): string | null {
  return localStorage.getItem('interhair_token');
}

export function setToken(token: string): void {
  localStorage.setItem('interhair_token', token);
}

export function clearToken(): void {
  localStorage.removeItem('interhair_token');
  localStorage.removeItem('interhair_user');
}

export function getStoredUser(): AuthUser | null {
  const raw = localStorage.getItem('interhair_user');
  return raw ? JSON.parse(raw) : null;
}

export function setStoredUser(user: AuthUser): void {
  localStorage.setItem('interhair_user', JSON.stringify(user));
}

export interface AuthUser {
  token: string;
  userId: string;
  email: string;
  fullName: string;
  role: string;
  roleLabel: string;
  permissions: string[];
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  description: string;
  price: number;
  originalPrice: number | null;
  category: string;
  categoryLabel: string;
  status: string;
  stock: number;
  images: string[];
  isLowStock: boolean;
  isOutOfStock: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Order {
  id: string;
  customerEmail: string;
  customerName: string;
  customerPhone: string | null;
  status: string;
  statusLabel: string;
  total: number;
  items: OrderItem[];
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrderItem {
  productId: string;
  productName: string;
  unitPrice: number;
  quantity: number;
  subtotal: number;
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: string;
  roleLabel: string;
  status: string;
  permissions: string[];
  createdAt: string;
  updatedAt: string;
}

export interface DashboardMetrics {
  totalRevenue: number;
  totalOrders: number;
  pendingOrders: number;
  totalProducts: number;
  activeProducts: number;
  totalUsers: number;
  countByStatus: { status: string; count: number }[];
  topProducts: { productId: string; productName: string; totalSold: number; totalRevenue: number }[];
  revenueByMonth: { month: string; revenue: number; orders: number }[];
  lowStockCount: number;
}

export interface Video {
  id: string;
  title: string;
  youtubeId: string;
  embedUrl: string | null;
  thumbUrl: string;
  description: string;
  status: string;
  statusLabel: string;
  accessLevel: 'free' | 'exclusive';
  accessLevelLabel: string;
  locked: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  action: string;
  actionLabel: string;
  resource: string;
  resourceLabel: string;
  resourceId: string | null;
  userId: string | null;
  userEmail: string | null;
  userName: string | null;
  meta: Record<string, unknown>;
  createdAt: string;
}

/**
 * Fired on any 401 response (token expired/invalid).
 * AuthProvider listens and auto-logs-out the user.
 */
export const AUTH_EXPIRED_EVENT = 'interhair:auth:expired';

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> ?? {}),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const url = `${API_BASE}${path}`;
  const res = await fetch(url, { ...options, headers });

  if (res.status === 204) {
    return undefined as T;
  }

  const data = await res.json().catch(() => ({}));

  // 401 — token expired or revoked: broadcast so AuthProvider can log out
  if (res.status === 401 && token) {
    window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT));
  }

  // 429 — rate limited: include retryAfter if server sent it
  if (res.status === 429) {
    const retryAfter = data?.retryAfter
      ?? parseInt(res.headers.get('Retry-After') ?? '60', 10);
    const err = new Error(data?.message ?? 'Muitas tentativas. Tente novamente em breve.') as Error & { retryAfter?: number; status?: number };
    err.retryAfter = retryAfter;
    err.status     = 429;
    throw err;
  }

  if (!res.ok) {
    const err = new Error(data?.message ?? `HTTP ${res.status}`) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  return data as T;
}

// --- Public helpers (no auth required) ---

export async function listPublicProducts(params?: {
  category?: string;
  limit?: number;
  offset?: number;
}): Promise<Product[]> {
  const q = new URLSearchParams();
  if (params?.category) q.set('category', params.category);
  if (params?.limit) q.set('limit', String(params.limit));
  if (params?.offset) q.set('offset', String(params.offset));
  q.set('active', 'true');
  const url = `${API_BASE}/products?${q}`;
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' } });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.message ?? `HTTP ${res.status}`);
  return (data.data ?? data) as Product[];
}

export async function getPublicProduct(id: string): Promise<Product> {
  const url = `${API_BASE}/products/${id}`;
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' } });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.message ?? `HTTP ${res.status}`);
  return data as Product;
}

export async function getPublicProductBySlug(slug: string): Promise<Product> {
  const url = `${API_BASE}/products/slug/${slug}`;
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' } });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.message ?? `HTTP ${res.status}`);
  return data as Product;
}

// -----------------------------------------

export const api = {
  auth: {
    login: (email: string, password: string) =>
      request<AuthUser>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }),
    me: () => request<AuthUser>('/auth/me'),
    changePassword: (currentPassword: string, newPassword: string, confirmPassword: string) =>
      request<{ message: string }>('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      }),
    requestPasswordReset: async (email: string) => {
      const payload = { email: email.trim() };

      try {
        return await request<{ message: string }>('/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      } catch (err: unknown) {
        const e = err as Error & { status?: number };
        if (e.status !== 404) {
          throw e;
        }

        // Fallbacks de compatibilidade:
        // 1) /node-api/auth/forgot-password (deploy com Nginx expondo Node em subrota)
        // 2) /auth/forgot-password (deploy único com app Node servindo frontend e rotas no mesmo host)
        for (const fallbackBase of [NODE_API_BASE, NODE_ROOT_BASE]) {
          const res = await fetch(`${fallbackBase}/auth/forgot-password`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });

          const data = await res.json().catch(() => ({}));
          if (res.ok) {
            return data as { message: string };
          }

          if (res.status !== 404) {
            throw new Error(data?.message ?? 'Não foi possível enviar o link de recuperação agora.');
          }
        }

        throw new Error('Recuperação de senha indisponível: rota /auth/forgot-password não está publicada no backend.');
      }
    },
  },

  products: {
    list: (params?: { category?: string; active?: boolean; limit?: number; offset?: number }) => {
      const q = new URLSearchParams();
      if (params?.category) q.set('category', params.category);
      if (params?.active) q.set('active', 'true');
      if (params?.limit) q.set('limit', String(params.limit));
      if (params?.offset) q.set('offset', String(params.offset));
      return request<{ data: Product[]; total: number }>(`/products?${q}`);
    },
    get: (id: string) => request<Product>(`/products/${id}`),
    create: (body: Partial<Product>) =>
      request<Product>('/products', { method: 'POST', body: JSON.stringify(body) }),
    update: (id: string, body: Partial<Product>) =>
      request<Product>(`/products/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    delete: (id: string) =>
      request<void>(`/products/${id}`, { method: 'DELETE' }),
  },

  orders: {
    list: (params?: { status?: string; limit?: number; offset?: number }) => {
      const q = new URLSearchParams();
      if (params?.status) q.set('status', params.status);
      if (params?.limit) q.set('limit', String(params.limit));
      if (params?.offset) q.set('offset', String(params.offset));
      return request<{ data: Order[]; total: number }>(`/orders?${q}`);
    },
    get: (id: string) => request<Order>(`/orders/${id}`),
    updateStatus: (id: string, status: string, notes?: string) =>
      request<Order>(`/orders/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, notes }),
      }),
  },

  users: {
    list: (params?: { limit?: number; offset?: number }) => {
      const q = new URLSearchParams();
      if (params?.limit) q.set('limit', String(params.limit));
      if (params?.offset) q.set('offset', String(params.offset));
      return request<{ data: User[]; total: number }>(`/users?${q}`);
    },
    get: (id: string) => request<User>(`/users/${id}`),
    create: (body: { email: string; fullName: string; password: string; role: string }) =>
      request<User>('/users', { method: 'POST', body: JSON.stringify(body) }),
    update: (id: string, body: { fullName?: string; email?: string; password?: string; role?: string }) =>
      request<User>(`/users/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    activate: (id: string) => request<User>(`/users/${id}/activate`, { method: 'PATCH' }),
    deactivate: (id: string) => request<User>(`/users/${id}/deactivate`, { method: 'PATCH' }),
    /**
     * Grant or revoke a specific permission for a user.
     * `permission` must be a value in the server-side GRANTABLE whitelist.
     */
    grantPermission: (id: string, permission: string, grant: boolean) =>
      request<User>(`/users/${id}/permissions/${encodeURIComponent(permission)}`, {
        method: 'PATCH',
        body: JSON.stringify({ grant }),
      }),
  },

  videos: {
    listPublic: (): Promise<Video[]> => {
      const url   = `${API_BASE}/videos`;
      const token = getToken();
      const headers: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {};
      return fetch(url, { headers })
        .then(r => r.json())
        .then(data => (Array.isArray(data) ? data : data.data ?? []) as Video[]);
    },
    stream: (id: string): Promise<{ embedUrl: string; youtubeId: string; title: string }> => {
      const url   = `${API_BASE}/videos/${id}/stream`;
      const token = getToken();
      const headers: HeadersInit = token
        ? { Authorization: `Bearer ${token}` }
        : {};
      return fetch(url, { headers }).then(async r => {
        if (!r.ok) {
          const err = await r.json().catch(() => ({ message: 'Acesso negado.' }));
          throw new Error(err.message ?? 'Acesso negado.');
        }
        return r.json();
      });
    },
    list: () => request<Video[]>('/admin/videos'),
    create: (body: Partial<Video> & { accessLevel?: string }) =>
      request<{ data: Video }>('/admin/videos', { method: 'POST', body: JSON.stringify(body) }),
    update: (id: string, body: Partial<Video> & { accessLevel?: string }) =>
      request<Video>(`/admin/videos/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    delete: (id: string) =>
      request<void>(`/admin/videos/${id}`, { method: 'DELETE' }),
  },

  audit: {
    list: (params?: { action?: string; resource?: string; limit?: number; offset?: number }) => {
      const q = new URLSearchParams();
      if (params?.action) q.set('action', params.action);
      if (params?.resource) q.set('resource', params.resource);
      if (params?.limit) q.set('limit', String(params.limit));
      if (params?.offset) q.set('offset', String(params.offset));
      return request<{ data: AuditLog[]; total: number }>(`/admin/audit?${q}`);
    },
  },

  admin: {
    dashboard: () => request<DashboardMetrics>('/admin/dashboard'),
    customers: (params?: { limit?: number; offset?: number }) => {
      const q = new URLSearchParams();
      if (params?.limit) q.set('limit', String(params.limit));
      if (params?.offset) q.set('offset', String(params.offset));
      return request<{ data: unknown[]; total: number }>(`/admin/customers?${q}`);
    },
    uploadImage: async (file: File): Promise<{ url: string; filename: string; size: number }> => {
      const token = getToken();
      const form = new FormData();
      form.append('image', file);
      const res = await fetch(`${API_BASE}/admin/upload`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: form,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: 'Erro ao fazer upload' }));
        throw new Error(err.message ?? 'Erro ao fazer upload');
      }
      return res.json();
    },
  },
};

// ─── Category ────────────────────────────────────────────────────────────────

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  status: string;
  statusLabel: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export async function listPublicCategories(): Promise<Category[]> {
  const res  = await fetch(`${API_BASE}/categories`);
  const data = await res.json();
  return (Array.isArray(data) ? data : data.data ?? []) as Category[];
}

export const categoryApi = {
  list: (): Promise<Category[]> =>
    request<Category[]>('/admin/categories'),

  create: (payload: {
    name: string;
    slug?: string;
    description: string;
    sortOrder: number;
  }): Promise<Category> =>
    request<Category>('/admin/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  update: (
    id: string,
    payload: Partial<{
      name: string;
      slug: string;
      description: string;
      sortOrder: number;
      active: boolean;
    }>
  ): Promise<Category> =>
    request<Category>(`/admin/categories/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  delete: (id: string): Promise<void> =>
    request<void>(`/admin/categories/${id}`, { method: 'DELETE' }),
};

export async function listPublicVideos(): Promise<Video[]> {
  return api.videos.listPublic();
}

// ─── Stripe ──────────────────────────────────────────────────────────────────

export interface StripeSettings {
  id: string;
  publishableKey: string;
  publishableKeyMasked: string;
  secretKeyMasked: string;
  webhookSecretMasked: string;
  mode: 'test' | 'live';
  modeLabel: string;
  enabled: boolean;
  isConfigured: boolean;
  updatedAt: string;
}

export interface StripePublicConfig {
  publishableKey: string;
  enabled: boolean;
  mode: string;
}

export interface CheckoutItem {
  productId: string;
  quantity: number;
}

export interface CreateCheckoutInput {
  items: CheckoutItem[];
  customerEmail: string;
  customerName: string;
  customerPhone?: string;
  successUrl?: string;
  cancelUrl?: string;
}

export interface CheckoutSessionOutput {
  sessionId: string;
  url: string;
  orderId: string;
}

export const stripeApi = {
  getSettings: (): Promise<StripeSettings> =>
    request<StripeSettings>('/admin/stripe/settings'),

  saveSettings: (payload: {
    publishableKey: string;
    secretKey: string;
    webhookSecret: string;
    mode: 'test' | 'live';
    enabled: boolean;
  }): Promise<StripeSettings> =>
    request<StripeSettings>('/admin/stripe/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getPublicConfig: async (): Promise<StripePublicConfig> => {
    const url = `${API_BASE}/stripe/config`;
    const res = await fetch(url);
    const data = await res.json();
    return data as StripePublicConfig;
  },

  createSession: (input: CreateCheckoutInput): Promise<CheckoutSessionOutput> =>
    request<CheckoutSessionOutput>('/checkout/session', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
};

/* ─── Site Settings ─────────────────────────────────────────────────────────── */

export interface SiteSettings {
  'company.name': string;
  'company.email': string;
  'company.phone': string;
  'company.address': string;
  'company.hours': string;
  'contact.whatsapp': string;
  'contact.whatsapp_message': string;
  'social.instagram': string;
  'social.facebook': string;
  'social.youtube': string;
  'social.tiktok': string;
  'social.linkedin': string;
  'seo.title': string;
  'seo.description': string;
  'seo.keywords': string;
  'seo.og_image': string;
  'map.embed_url': string;
  'smtp.host': string;
  'smtp.port': string;
  'smtp.username': string;
  'smtp.password': string;
  'smtp.from_name': string;
  'smtp.from_email': string;
  'smtp.encryption': string;
  'notify.enabled': string;
  'notify.email': string;
  'notify.min_level': string;
  [key: string]: string;
}

/* ─── Contact Messages ──────────────────────────────────────────────────────── */

export interface ContactMessage {
  id: number;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  status: 'unread' | 'read' | 'replied' | 'archived';
  ip_address?: string;
  created_at: string;
  updated_at: string;
}

export interface ContactMessagesResponse {
  data: ContactMessage[];
  counts: Record<string, number>;
  meta: { total: number; page: number; per_page: number; last_page: number };
}

export interface ContactSubmitInput {
  name: string;
  email: string;
  phone?: string;
  subject?: string;
  message: string;
}

export const contactApi = {
  submit: (input: ContactSubmitInput): Promise<{ id: number; created_at: string; message: string }> => {
    const url = `${API_BASE}/contact`;
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }).then(async res => {
      const data = await res.json();
      if (!res.ok) throw data;
      return data;
    });
  },

  list: (params?: { status?: string; page?: number }): Promise<ContactMessagesResponse> =>
    request<ContactMessagesResponse>(`/contact/messages?status=${params?.status ?? 'all'}&page=${params?.page ?? 1}`),

  get: (id: number): Promise<ContactMessage> =>
    request<ContactMessage>(`/contact/messages/${id}`),

  updateStatus: (id: number, status: ContactMessage['status']): Promise<{ id: number; status: string }> =>
    request(`/contact/messages/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),

  delete: (id: number): Promise<void> =>
    request(`/contact/messages/${id}`, { method: 'DELETE' }),

  unreadCount: (): Promise<{ count: number }> =>
    request<{ count: number }>('/contact/unread-count'),

  reply: (id: number, body: string): Promise<ContactReply> =>
    request<ContactReply>(`/contact/messages/${id}/reply`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    }),

  getReplies: (id: number): Promise<ContactReply[]> =>
    request<ContactReply[]>(`/contact/messages/${id}/replies`),

  testSmtp: (): Promise<{ sent: boolean; message?: string; error?: string }> =>
    request<{ sent: boolean; message?: string; error?: string }>('/contact/test-smtp', { method: 'POST' }),
};

export interface ContactReply {
  id: number;
  admin_name: string;
  body: string;
  email_sent: boolean;
  email_error: string;
  sent_at: string;
  smtp_configured?: boolean;
}

/* ─── System Errors API ─────────────────────────────────────────────────────── */

export interface SystemError {
  id: number;
  level: 'critical' | 'error' | 'warning' | 'info';
  source: string;
  message: string;
  context?: Record<string, unknown>;
  stack_trace?: string;
  request_uri?: string;
  request_method?: string;
  ip?: string;
  user_agent?: string;
  created_at: string;
}

export interface ErrorStats {
  critical: number;
  error: number;
  warning: number;
  info: number;
  total: number;
  new_24h: number;
}

export const errorsApi = {
  list: (params?: { level?: string; source?: string; search?: string; page?: number }) => {
    const qs = new URLSearchParams();
    if (params?.level)  qs.set('level',  params.level);
    if (params?.source) qs.set('source', params.source);
    if (params?.search) qs.set('search', params.search);
    if (params?.page)   qs.set('page',   String(params.page));
    return request<{ data: SystemError[]; stats: ErrorStats; meta: { page: number; per_page: number; total: number; last_page: number } }>(`/errors?${qs}`);
  },

  get: (id: number) => request<SystemError>(`/errors/${id}`),

  count: () => request<{ count: number }>('/errors/count'),

  delete: (id: number) => request(`/errors/${id}`, { method: 'DELETE' }),

  clear: (opts?: { level?: string; ids?: number[] }) =>
    request(`/errors`, {
      method: 'DELETE',
      body: JSON.stringify(opts ?? {}),
    }),

  report: (data: { message: string; source?: string; stack?: string; context?: Record<string, unknown>; level?: string }) =>
    request('/errors/report', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
};

export const settingsApi = {
  get: async (): Promise<SiteSettings> => {
    const url = `${API_BASE}/settings`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Erro ao carregar configuracoes');
    return res.json() as Promise<SiteSettings>;
  },

  getAdmin: (): Promise<SiteSettings> =>
    request<SiteSettings>('/admin/settings'),

  verifyBypass: (token: string): Promise<{ valid: boolean }> =>
    request<{ valid: boolean }>('/settings/verify-bypass', {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),

  update: (data: Partial<SiteSettings>): Promise<{ saved: Record<string, string>; count: number }> =>
    request('/settings', { method: 'PATCH', body: JSON.stringify(data) }),
};

/* ─── Home Banners ──────────────────────────────────────────────────────────── */

export interface HomeBanner {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  ctaText: string;
  ctaHref: string;
  imgUrl: string;
  align: 'left' | 'right';
  sortOrder: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateBannerInput {
  badge?: string;
  title: string;
  subtitle?: string;
  ctaText?: string;
  ctaHref?: string;
  imgUrl?: string;
  align?: 'left' | 'right';
  active?: boolean;
}

export const bannersApi = {
  publicList: async (): Promise<HomeBanner[]> => {
    const url = `${API_BASE}/home/banners`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    return (data.data ?? data) as HomeBanner[];
  },

  list: (): Promise<{ data: HomeBanner[] }> =>
    request<{ data: HomeBanner[] }>('/admin/home/banners'),

  create: (input: CreateBannerInput): Promise<HomeBanner> =>
    request<HomeBanner>('/admin/home/banners', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  update: (id: string, input: Partial<CreateBannerInput>): Promise<HomeBanner> =>
    request<HomeBanner>(`/admin/home/banners/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  delete: (id: string): Promise<void> =>
    request(`/admin/home/banners/${id}`, { method: 'DELETE' }),

  reorder: (ids: string[]): Promise<{ reordered: number }> =>
    request<{ reordered: number }>('/admin/home/banners/reorder', {
      method: 'PATCH',
      body: JSON.stringify({ ids }),
    }),

  uploadImage: async (bannerId: string, file: File): Promise<{ url: string }> => {
    const form = new FormData();
    form.append('image', file);
    const token = getToken();
    const res = await fetch(`${API_BASE}/admin/upload/banner/${bannerId}`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: form,
    });
    const data = await res.json();
    if (!res.ok) throw data;
    return data as { url: string };
  },

  deleteImage: (bannerId: string): Promise<void> =>
    request(`/admin/upload/banner/${bannerId}`, { method: 'DELETE' }),
};

/* ─── Hero Image Upload ──────────────────────────────────────────────────────── */

export const heroApi = {
  uploadImage: async (file: File): Promise<{ url: string }> => {
    const form = new FormData();
    form.append('image', file);
    const token = getToken();
    const res = await fetch(`${API_BASE}/admin/upload/hero`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: form,
    });
    const data = await res.json();
    if (!res.ok) throw data;
    return data as { url: string };
  },

  deleteImage: (): Promise<void> =>
    request('/admin/upload/hero', { method: 'DELETE' }),
};


import { Platform } from 'react-native';

export type ApiConfiguration = {
  baseUrl: string;
  origin: string;
};

function resolveDefaultBaseUrl(): string {
  const envUrl =
    typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_API_URL
      ? process.env.EXPO_PUBLIC_API_URL.trim()
      : '';
  if (envUrl) return envUrl.replace(/\/+$/, '');
  if (Platform?.OS === 'android') return 'http://10.0.2.2:8000/api/v1';
  return 'http://localhost:8000/api/v1';
}

const initialBaseUrl = resolveDefaultBaseUrl();

export const apiConfiguration: ApiConfiguration = {
  baseUrl: initialBaseUrl,
  origin: initialBaseUrl.replace(/\/api\/v1\/?$/, ''),
};

export function setApiBaseUrl(url: string) {
  const clean = url.trim().replace(/\/+$/, '');
  apiConfiguration.baseUrl = clean;
  apiConfiguration.origin = clean.replace(/\/api\/v1\/?$/, '');
}

export class ApiError extends Error {
  status: number;
  errors?: Record<string, string[]>;

  constructor(message: string, status: number, errors?: Record<string, string[]>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }
}

let authToken: string | null = null;

export function setApiToken(token: string | null) {
  authToken = token;
}

export function getApiToken(): string | null {
  return authToken;
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  headers?: Record<string, string>;
  skipAuth?: boolean;
};

type ApiEnvelope<T> = {
  success?: boolean;
  message?: string;
  data?: T;
  meta?: Record<string, unknown>;
  errors?: Record<string, string[]>;
};

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${apiConfiguration.baseUrl}${normalizedPath}`;
  if (!query) return url;
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      params.append(key, String(value));
    }
  });
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

export async function apiRequest<T = any>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query, headers = {}, skipAuth = false } = options;
  const requestHeaders: Record<string, string> = {
    Accept: 'application/json',
    ...headers,
  };

  if (!skipAuth && authToken) {
    requestHeaders.Authorization = `Bearer ${authToken}`;
  }

  let requestBody: any;
  if (body !== undefined) {
    if (typeof FormData !== 'undefined' && body instanceof FormData) {
      requestBody = body;
    } else {
      requestHeaders['Content-Type'] = 'application/json';
      requestBody = JSON.stringify(body);
    }
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers: requestHeaders,
      body: requestBody,
    });
  } catch {
    throw new ApiError(
      `Unable to reach FishMate server at ${apiConfiguration.baseUrl}. Make sure the backend is running.`,
      0,
    );
  }

  const text = await response.text();
  let json: ApiEnvelope<T> = {};
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      if (!response.ok) {
        throw new ApiError(`Server error (${response.status}).`, response.status);
      }
      return text as unknown as T;
    }
  }

  if (!response.ok || json.success === false) {
    const firstFieldError = json.errors
      ? Object.values(json.errors).flat().find(Boolean)
      : undefined;
    const message = firstFieldError || json.message || `Request failed (${response.status}).`;
    throw new ApiError(message, response.status, json.errors);
  }

  return (json.data !== undefined ? json.data : json) as T;
}

export const authApi = {
  health: () => apiRequest<{ status: string; service: string }>('/health', { skipAuth: true }),
  register: (payload: {
    full_name: string;
    phone: string;
    email?: string;
    role: 'customer' | 'fisherman';
    password: string;
    village?: string;
    city?: string;
  }) => apiRequest<any>('/auth/register', { method: 'POST', body: payload, skipAuth: true }),
  sendOtp: (phone: string, purpose: 'register' | 'password_reset' | 'login' = 'register') =>
    apiRequest<any>('/auth/otp/send', { method: 'POST', body: { phone, purpose }, skipAuth: true }),
  verifyOtp: (phone: string, otp: string, purpose: 'register' | 'password_reset' | 'login' = 'register') =>
    apiRequest<any>('/auth/otp/verify', { method: 'POST', body: { phone, otp, purpose }, skipAuth: true }),
  login: (phone: string, password: string, device_name = 'fishmate-app') =>
    apiRequest<{ token: string; token_type: string; user: any }>('/auth/login', {
      method: 'POST',
      body: { phone, password, device_name },
      skipAuth: true,
    }),
  logout: () => apiRequest<null>('/auth/logout', { method: 'POST' }),
  me: () => apiRequest<any>('/auth/me'),
  forgotPassword: (phone: string) =>
    apiRequest<any>('/auth/forgot-password', { method: 'POST', body: { phone }, skipAuth: true }),
  resetPassword: (payload: { phone: string; otp: string; password: string; password_confirmation: string }) =>
    apiRequest<null>('/auth/reset-password', { method: 'POST', body: payload, skipAuth: true }),
};

export const marketplaceApi = {
  getFishTypes: () => apiRequest<any[]>('/fish-types', { skipAuth: true }),
  getListings: (query?: Record<string, string | number | boolean | undefined>) =>
    apiRequest<any[]>('/fish-listings', { query: { per_page: 100, ...query }, skipAuth: true }),
  getListing: (id: string | number) => apiRequest<any>(`/fish-listings/${id}`, { skipAuth: true }),
  getFishermen: (query?: Record<string, string | number | boolean | undefined>) =>
    apiRequest<any[]>('/fishermen', { query, skipAuth: true }),
  getFisherman: (id: string | number) => apiRequest<any>(`/fishermen/${id}`, { skipAuth: true }),
};

export const customerApi = {
  getProfile: () => apiRequest<any>('/me/profile'),
  updateProfile: (payload: {
    full_name?: string;
    phone?: string;
    email?: string | null;
    city?: string | null;
    address?: string | null;
    avatar_theme?: string;
  }) => apiRequest<any>('/me/profile', { method: 'PUT', body: payload }),

  getCart: () => apiRequest<any>('/cart'),
  addCartItem: (fish_listing_id: number | string, quantity_kg: number) =>
    apiRequest<any>('/cart/items', { method: 'POST', body: { fish_listing_id: Number(fish_listing_id), quantity_kg } }),
  updateCartItem: (itemId: number | string, quantity_kg: number) =>
    apiRequest<any>(`/cart/items/${itemId}`, { method: 'PUT', body: { quantity_kg } }),
  removeCartItem: (itemId: number | string) =>
    apiRequest<any>(`/cart/items/${itemId}`, { method: 'DELETE' }),
  clearCart: () => apiRequest<any>('/cart', { method: 'DELETE' }),

  getOrders: () => apiRequest<any[]>('/my/orders'),
  createOrder: (payload: {
    full_name: string;
    phone: string;
    city: string;
    address: string;
    notes?: string;
    payment_method: 'cod' | 'online' | 'bank_transfer';
    delivery_time?: string;
  }) => apiRequest<any>('/orders', { method: 'POST', body: payload }),
  getOrder: (id: string | number) => apiRequest<any>(`/orders/${id}`),
  getOrderTracking: (id: string | number) => apiRequest<any>(`/orders/${id}/tracking`),

  initiatePayment: (orderId: string | number, payload: { method?: string; payment_channel?: string; card_last_four?: string; notes?: string } = {}) =>
    apiRequest<any>(`/orders/${orderId}/payments`, { method: 'POST', body: payload }),
  retryPayment: (paymentId: string | number, payload: Record<string, unknown> = {}) =>
    apiRequest<any>(`/payments/${paymentId}/retry`, { method: 'POST', body: payload }),

  getInquiries: (query?: Record<string, string | undefined>) =>
    apiRequest<any[]>('/my/inquiries', { query }),
  createInquiry: (payload: {
    fisherman_id: number | string;
    fish_listing_id?: number | string;
    requested_quantity_kg?: number;
    message: string;
  }) =>
    apiRequest<any>('/inquiries', {
      method: 'POST',
      body: {
        fisherman_id: Number(payload.fisherman_id),
        ...(payload.fish_listing_id ? { fish_listing_id: Number(payload.fish_listing_id) } : {}),
        ...(payload.requested_quantity_kg ? { requested_quantity_kg: payload.requested_quantity_kg } : {}),
        message: payload.message,
      },
    }),
  getInquiry: (id: string | number) => apiRequest<any>(`/inquiries/${id}`),
  sendInquiryMessage: (id: string | number, body: string) =>
    apiRequest<any>(`/inquiries/${id}/messages`, { method: 'POST', body: { body } }),
  updateInquiryStatus: (id: string | number, status: 'pending' | 'closed' | 'responded') =>
    apiRequest<any>(`/my/inquiries/${id}/status`, { method: 'PATCH', body: { status } }),
};

export const fishermanApi = {
  getProfile: () => apiRequest<any>('/fisherman/profile'),
  updateProfile: (payload: Record<string, unknown>) =>
    apiRequest<any>('/fisherman/profile', { method: 'PUT', body: payload }),

  getDashboard: () => apiRequest<any>('/fisherman/dashboard'),
  getFinancialSummary: (query?: { from?: string; to?: string }) =>
    apiRequest<any>('/fisherman/financial-summary', { query }),
  getSalesHistory: () => apiRequest<any[]>('/fisherman/sales'),
  getActivities: () => apiRequest<any[]>('/fisherman/activities'),

  getListings: () => apiRequest<any[]>('/fisherman/listings'),
  createListing: (payload: Record<string, unknown>) =>
    apiRequest<any>('/fisherman/listings', { method: 'POST', body: payload }),
  updateListing: (id: string | number, payload: Record<string, unknown>) =>
    apiRequest<any>(`/fisherman/listings/${id}`, { method: 'PUT', body: payload }),
  toggleListingStock: (id: string | number) =>
    apiRequest<any>(`/fisherman/listings/${id}/toggle-stock`, { method: 'PATCH' }),
  deleteListing: (id: string | number) =>
    apiRequest<null>(`/fisherman/listings/${id}`, { method: 'DELETE' }),

  getTrips: (status?: string) => apiRequest<any[]>('/fisherman/trips', { query: status ? { status } : undefined }),
  createTrip: (payload: Record<string, unknown>) =>
    apiRequest<any>('/fisherman/trips', { method: 'POST', body: payload }),
  getTrip: (id: string | number) => apiRequest<any>(`/fisherman/trips/${id}`),
  updateTrip: (id: string | number, payload: Record<string, unknown>) =>
    apiRequest<any>(`/fisherman/trips/${id}`, { method: 'PUT', body: payload }),
  deleteTrip: (id: string | number) =>
    apiRequest<null>(`/fisherman/trips/${id}`, { method: 'DELETE' }),

  addCatch: (tripId: string | number, payload: Record<string, unknown>) =>
    apiRequest<any>(`/trips/${tripId}/catches`, { method: 'POST', body: payload }),
  updateCatch: (tripId: string | number, catchId: string | number, payload: Record<string, unknown>) =>
    apiRequest<any>(`/trips/${tripId}/catches/${catchId}`, { method: 'PUT', body: payload }),
  deleteCatch: (tripId: string | number, catchId: string | number) =>
    apiRequest<any>(`/trips/${tripId}/catches/${catchId}`, { method: 'DELETE' }),

  addExpense: (tripId: string | number, payload: Record<string, unknown>) =>
    apiRequest<any>(`/trips/${tripId}/expenses`, { method: 'POST', body: payload }),
  updateExpense: (tripId: string | number, expenseId: string | number, payload: Record<string, unknown>) =>
    apiRequest<any>(`/trips/${tripId}/expenses/${expenseId}`, { method: 'PUT', body: payload }),
  deleteExpense: (tripId: string | number, expenseId: string | number) =>
    apiRequest<any>(`/trips/${tripId}/expenses/${expenseId}`, { method: 'DELETE' }),

  addSale: (tripId: string | number, payload: Record<string, unknown>) =>
    apiRequest<any>(`/trips/${tripId}/sales`, { method: 'POST', body: payload }),
  updateSale: (tripId: string | number, saleId: string | number, payload: Record<string, unknown>) =>
    apiRequest<any>(`/trips/${tripId}/sales/${saleId}`, { method: 'PUT', body: payload }),
  deleteSale: (tripId: string | number, saleId: string | number) =>
    apiRequest<any>(`/trips/${tripId}/sales/${saleId}`, { method: 'DELETE' }),

  getOrders: (status?: string) => apiRequest<any[]>('/seller/orders', { query: status ? { status } : undefined }),
  acceptOrder: (id: string | number, payload: { note?: string; delivery_time?: string } = {}) =>
    apiRequest<any>(`/seller/orders/${id}/accept`, { method: 'POST', body: payload }),
  rejectOrder: (id: string | number, rejection_reason: string) =>
    apiRequest<any>(`/seller/orders/${id}/reject`, { method: 'POST', body: { rejection_reason } }),
  updateOrderStatus: (id: string | number, payload: Record<string, unknown>) =>
    apiRequest<any>(`/seller/orders/${id}/status`, { method: 'PATCH', body: payload }),

  getPayments: (status?: string) => apiRequest<any[]>('/seller/payments', { query: status ? { status } : undefined }),
  updatePaymentStatus: (id: string | number, status: 'paid' | 'cod_completed' | 'refunded', notes?: string) =>
    apiRequest<any>(`/seller/payments/${id}/status`, { method: 'PATCH', body: { status, ...(notes ? { notes } : {}) } }),

  getInquiries: (status?: string) => apiRequest<any[]>('/fisherman/inquiries', { query: status ? { status } : undefined }),
  replyInquiry: (id: string | number, body: string) =>
    apiRequest<any>(`/inquiries/${id}/messages`, { method: 'POST', body: { body } }),
  updateInquiryStatus: (id: string | number, status: 'new' | 'pending' | 'responded' | 'closed', reply_message?: string) =>
    apiRequest<any>(`/fisherman/inquiries/${id}`, {
      method: 'PATCH',
      body: { status, ...(reply_message ? { reply_message } : {}) },
    }),

  getDeliveries: () => apiRequest<any[]>('/seller/deliveries'),
  updateDeliveryStatus: (id: string | number, payload: Record<string, unknown>) =>
    apiRequest<any>(`/deliveries/${id}/status`, { method: 'PATCH', body: payload }),
};

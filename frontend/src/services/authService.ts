import axios from 'axios';
import type {
  AuthTokens,
  PasswordlessRequest,
  PasswordlessVerify,
  PasswordResetConfirm,
  PasswordResetRequest,
  SignInRequest,
  SignUpRequest,
} from 'shared';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Store tokens in memory (for HttpOnly cookies, this would be handled by the browser)
let authTokens: AuthTokens | null = null;

// Interceptor to add auth token to requests
api.interceptors.request.use((config) => {
  if (authTokens?.token) {
    config.headers.Authorization = `Bearer ${authTokens.token}`;
  }
  return config;
});

// Interceptor to handle token refresh on 401
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry && authTokens?.refreshToken) {
      originalRequest._retry = true;

      try {
        const response = await axios.post(`${API_BASE_URL}/auth/refresh`, {
          refreshToken: authTokens.refreshToken,
        });

        authTokens = {
          ...authTokens,
          token: response.data.token,
        };

        originalRequest.headers.Authorization = `Bearer ${authTokens.token}`;
        return api(originalRequest);
      } catch (refreshError) {
        // Refresh failed, clear tokens
        authTokens = null;
        localStorage.removeItem('authTokens');
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export const authService = {
  async signUp(data: SignUpRequest): Promise<{ userId: string; accountType: string; token?: string; refreshToken?: string }> {
    const response = await api.post('/auth/signup', data);
    return response.data;
  },

  async signIn(data: SignInRequest): Promise<AuthTokens> {
    const response = await api.post('/auth/login', data);
    authTokens = response.data as AuthTokens;
    localStorage.setItem('authTokens', JSON.stringify(authTokens));
    if (!authTokens) {
      throw new Error('Authentication failed');
    }
    return authTokens;
  },

  async signOut(): Promise<void> {
    authTokens = null;
    localStorage.removeItem('authTokens');
  },

  async requestPasswordReset(data: PasswordResetRequest): Promise<void> {
    await api.post('/auth/request-password-reset', data);
  },

  async resetPassword(data: PasswordResetConfirm): Promise<void> {
    await api.post('/auth/reset-password', data);
  },

  async requestPasswordlessCode(data: PasswordlessRequest): Promise<void> {
    await api.post('/auth/passwordless/request', data);
  },

  async verifyPasswordlessCode(data: PasswordlessVerify): Promise<AuthTokens> {
    const response = await api.post('/auth/passwordless/verify', data);
    authTokens = response.data as AuthTokens;
    localStorage.setItem('authTokens', JSON.stringify(authTokens));
    if (!authTokens) {
      throw new Error('Authentication failed');
    }
    return authTokens;
  },

  getTokens(): AuthTokens | null {
    if (!authTokens) {
      const stored = localStorage.getItem('authTokens');
      if (stored) {
        authTokens = JSON.parse(stored);
      }
    }
    return authTokens;
  },

  isAuthenticated(): boolean {
    return !!this.getTokens()?.token;
  },
};

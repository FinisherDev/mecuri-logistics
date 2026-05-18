/*import axios from 'axios';
import Config from 'react-native-config';
import { getRefreshToken, saveAuthToken, saveRefreshToken } from '../utils/auth-storage';

const AuthService = axios.create({
    baseURL: Config.API_BASE_URL
});

let isRefreshing = false;
let failedQueue: any[] = []

const processQueue = (error, token = null) => {
    failedQueue.forEach(prom => {
        if (error) prom.reject(error);
        else prom.resolve(token);
    });
    failedQueue = [];
};

AuthService.interceptors.response.use(
    res => res,
    async error => {
        const originalRequest = error.config;

        if (error.response?.status === 401 && !originalRequest._retry) {
            if (isRefreshing) {
                return new Promise((resolve, reject) => {
                    failedQueue.push({ resolve, reject });
                }).then(token => {
                    originalRequest.headers.Authorization = `Bearer ${token}`;
                    return axiosApi(originalRequest);
                });
            }

            originalRequest._retry = true;
            isRefreshing = true;

            try {
                const refresh = await getRefreshToken();
                const response = await axios.post(Config.API_BASE_URL + 'auth/refresh', refresh)

                await saveAuthToken(response.data.access);
                await saveRefreshToken(response.data.refresh);
                AuthService.defaults.headers.Authorization = `Bearer ${response.data.access}`;
                processQueue(null, response.data.access);

                return axiosApi(originalRequest);
            } catch (err) {
                processQueue(err, null);
                return Promise.reject(err);
            } finally {
                isRefreshing = false;
            }
        }

        return Promise.reject(error);
    }
);

export default axiosApi;*/


import axios, { AxiosError, AxiosRequestConfig } from 'axios';
import { getApiUrl } from '../utils/api_url';
import {
  clearAuthData,
  getAuthToken,
  getRefreshToken,
  saveAuthTokens
} from '../utils/auth-storage';

const baseURL = getApiUrl();

const AuthService = axios.create({
  baseURL,
  timeout: 30000
});

const refreshClient = axios.create({
  baseURL,
  timeout: 10000
});

let isRefreshing = false;
let failedQueue: {
  resolve: (token: string) => void;
  reject: (error: any) => void;
}[] = [];

const REFRESH_TIMEOUT_MS = 8000;

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach(p => {
    error ? p.reject(error) : p.resolve(token!);
  });
  failedQueue = [];
};

const isTokenLikelyExpired = (token: string): boolean => {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload.exp * 1000 < Date.now();
  } catch {
    return true;
  }
};

AuthService.interceptors.request.use(async config => {
  const token = await getAuthToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

AuthService.interceptors.response.use(
  response => response,
  async (error: AxiosError) => {
    if (!error.response || error.response.status !== 401) {
      return Promise.reject(error);
    }

    const originalRequest = error.config as AxiosRequestConfig & {
      _retry?: boolean;
    };

    if (originalRequest._retry) {
      await clearAuthData();
      return Promise.reject(error);
    }

    const refreshToken = await getRefreshToken();
    if (!refreshToken || isTokenLikelyExpired(refreshToken)) {
      await clearAuthData();
      return Promise.reject(error);
    }

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        failedQueue.push({
          resolve: token => {
            originalRequest.headers!.Authorization = `Bearer ${token}`;
            resolve(AuthService(originalRequest));
          },
          reject
        });
      });
    }

    originalRequest._retry = true;
    isRefreshing = true;

    const timeoutId = setTimeout(() => {
      processQueue(new Error('Refresh timeout'));
      isRefreshing = false;
    }, REFRESH_TIMEOUT_MS);

    try {
      const { data } = await refreshClient.post('/api/users/token/refresh/', {
        refresh: refreshToken
      });

      clearTimeout(timeoutId);

      await saveAuthTokens({
        access: data.access,
        refresh: data.refresh ?? refreshToken
      });

      processQueue(null, data.access);

      originalRequest.headers!.Authorization = `Bearer ${data.access}`;
      return AuthService(originalRequest);
    } catch (err) {
      clearTimeout(timeoutId);
      processQueue(err, null);
      await clearAuthData();
      return Promise.reject(err);
    } finally {
      isRefreshing = false;
    }
  }
);

export default AuthService;

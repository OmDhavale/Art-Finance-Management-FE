import axios from 'axios';
import storage from '../utils/storage';
import { Platform } from 'react-native';


// On Android, "localhost" refers to the device itself.
// Use the dev machine's LAN IP instead.
// Update this IP if your network changes (check Metro output for current IP).
const DEV_MACHINE_IP = '172.18.2.17';
const BASE_HOST = Platform.OS === 'android' ? DEV_MACHINE_IP : 'localhost';

const api = axios.create({
    //baseURL: `http://${BASE_HOST}:5000/api`,

    // GBills backend (Google Play Billing version):
    // baseURL: `https://art-finance-management.onrender.com/api`,

    // V2RA backend (Razorpay version) — update this URL before deploying
    baseURL: `https://art-finance-management-v2ra.onrender.com/api`,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Attach token to every request if available
api.interceptors.request.use(
    async (config) => {
        const token = await storage.getItem('token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },

    (error) => Promise.reject(error)
);

export const MANAGER_ACCESS_ERROR_CODES = new Set([
    'OWNER_PRO_EXPIRED',
    'OWNER_INACTIVE',
    'OWNER_NOT_FOUND',
    'OWNER_DELETED',
]);

// Module-level callback registered by AuthProvider to clear session
let _onAuthLogout = null;
export function setAuthLogoutHandler(fn) {
    _onAuthLogout = fn;
}

// Global response interceptor: intercept 401 Unauthorized / TokenExpired / revoked manager access
api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const status = error?.response?.status;
        const code = error?.response?.data?.code;
        const msg = error?.response?.data?.message || '';

        const isManagerAccessError =
            (status === 401 || status === 403) && MANAGER_ACCESS_ERROR_CODES.has(code);
        const isAuthError = status === 401 || isManagerAccessError;
        const isLoginOrRegister =
            error?.config?.url?.includes('/auth/login') ||
            error?.config?.url?.includes('/auth/register');

        // Only auto-logout if it's an authenticated request (not bad credentials during login)
        if (isAuthError && !isLoginOrRegister) {
            if (_onAuthLogout) {
                _onAuthLogout(
                    msg || 'Your session has expired. Please log in again.',
                    code
                );
            } else {
                await storage.removeItem('token');
                await storage.removeItem('user');
            }
        }

        return Promise.reject(error);
    }
);

export default api;

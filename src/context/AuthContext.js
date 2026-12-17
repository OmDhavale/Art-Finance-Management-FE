import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { AppState } from 'react-native';
import storage from '../utils/storage';
import api, { setAuthLogoutHandler, MANAGER_ACCESS_ERROR_CODES } from '../api/api';
import { toast } from '../utils/toast';
import ManagerAccessModal from '../components/ManagerAccessModal';


const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [token, setToken] = useState(null);
    const [loading, setLoading] = useState(true);
    const [authNotice, setAuthNotice] = useState(null);

    const userRef = useRef(null);
    const handlingForcedLogoutRef = useRef(false);
    const appStateRef = useRef(AppState.currentState);

    useEffect(() => {
        userRef.current = user;
    }, [user]);

    const showAuthNotice = useCallback(({ code, message }) => {
        setAuthNotice({ code, message });
    }, []);

    const clearAuthNotice = useCallback(() => {
        setAuthNotice(null);
    }, []);

    const logout = useCallback(async () => {
        await storage.removeItem('token');
        await storage.removeItem('user');
        setToken(null);
        setUser(null);
    }, []);

    const handleForcedLogout = useCallback(async (message, code) => {
        if (handlingForcedLogoutRef.current) return;
        handlingForcedLogoutRef.current = true;
        await logout();
        if (MANAGER_ACCESS_ERROR_CODES.has(code)) {
            setAuthNotice({ code, message });
        } else {
            toast.error(message || 'Session expired. Please login again.', 'Session Expired');
        }
    }, [logout]);

    // Register auth logout callback before session restore so startup checks can trigger it
    useEffect(() => {
        setAuthLogoutHandler(handleForcedLogout);
        return () => setAuthLogoutHandler(null);
    }, [handleForcedLogout]);

    // Restore session on app start
    useEffect(() => {
        const restoreSession = async () => {
            try {
                const savedToken = await storage.getItem('token');
                const savedUser = await storage.getItem('user');
                if (savedToken && savedUser) {
                    const cachedUser = JSON.parse(savedUser);
                    // Verify session & server-authoritative subscription entitlement on app launch
                    try {
                        const billing = await api.get('/billing/status');
                        const refreshedUser = { ...cachedUser, ...billing.data.data };
                        await storage.setItem('user', JSON.stringify(refreshedUser));
                        handlingForcedLogoutRef.current = false;
                        setToken(savedToken);
                        setUser(refreshedUser);
                    } catch (billingError) {
                        const status = billingError?.response?.status;
                        const code = billingError?.response?.data?.code;
                        const msg = billingError?.response?.data?.message;
                        const isRevoked =
                            status === 401 ||
                            (status === 403 && MANAGER_ACCESS_ERROR_CODES.has(code));

                        if (isRevoked) {
                            await handleForcedLogout(msg, code);
                        } else {
                            // Keep the cached session available if the API is temporarily offline.
                            console.warn('Billing status refresh skipped:', billingError?.message);
                            handlingForcedLogoutRef.current = false;
                            setToken(savedToken);
                            setUser(cachedUser);
                        }
                    }
                }
            } catch (e) {
                console.error('Session restore error:', e);
            } finally {
                setLoading(false);
            }
        };
        restoreSession();
    }, [handleForcedLogout]);

    // Re-validate session & owner subscription when app returns to foreground
    useEffect(() => {
        if (!token) return;

        const subscription = AppState.addEventListener('change', async (nextAppState) => {
            const wasBackground = /inactive|background/.test(appStateRef.current);
            appStateRef.current = nextAppState;

            if (wasBackground && nextAppState === 'active') {
                try {
                    const billing = await api.get('/billing/status');
                    if (userRef.current) {
                        const refreshedUser = { ...userRef.current, ...billing.data.data };
                        await storage.setItem('user', JSON.stringify(refreshedUser));
                        setUser(refreshedUser);
                    }
                } catch (err) {
                    // 401 / manager-revoked 403 are handled by the global interceptor
                    if (!err?.response) {
                        console.warn('Foreground billing check skipped:', err?.message);
                    }
                }
            }
        });

        return () => subscription?.remove();
    }, [token]);

    const login = async (phone, password) => {
        const response = await api.post('/auth/login', { phone, password });
        const { token: t, user: u } = response.data;
        handlingForcedLogoutRef.current = false;
        setAuthNotice(null);
        await storage.setItem('token', t);
        await storage.setItem('user', JSON.stringify(u));
        setToken(t);
        setUser(u);
        return response.data;
    };


    const register = async (fields) => {
        const response = await api.post('/auth/register', fields);
        const { token: t, user: u } = response.data;
        handlingForcedLogoutRef.current = false;
        setAuthNotice(null);
        await storage.setItem('token', t);
        await storage.setItem('user', JSON.stringify(u));
        setToken(t);
        setUser(u);
        return response.data;
    };

    // ─── Account Deletion Helpers ─────────────────────────────────────────────

    /**
     * Request account deletion (7-day grace period).
     * Requires password confirmation.
     */
    const requestAccountDeletion = async (password) => {
        const response = await api.post('/users/request-account-deletion', { password });
        const { deletionRequestedAt, deletionScheduledFor } = response.data.data;
        const updatedUser = { ...user, deletionRequestedAt, deletionScheduledFor };
        setUser(updatedUser);
        await storage.setItem('user', JSON.stringify(updatedUser));
        return response.data;
    };

    /**
     * Cancel pending account deletion.
     * Clears deletion fields and restores account to normal.
     */
    const cancelAccountDeletion = async () => {
        const response = await api.post('/users/cancel-account-deletion');
        const updatedUser = { ...user, deletionRequestedAt: null, deletionScheduledFor: null };
        setUser(updatedUser);
        await storage.setItem('user', JSON.stringify(updatedUser));
        return response.data;
    };


    return (
        <AuthContext.Provider value={{
            user, token, loading, authNotice,
            login, logout, register, setUser,
            showAuthNotice, clearAuthNotice,
            requestAccountDeletion, cancelAccountDeletion,
        }}>
            {children}
            <ManagerAccessModal notice={authNotice} onDismiss={clearAuthNotice} />
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);

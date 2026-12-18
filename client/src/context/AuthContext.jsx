import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import {
  activateAccount,
  fetchCurrentUser,
  loginUser,
  registerUser,
} from '../services/authService';
import { clearStoredToken, getStoredToken, setStoredToken } from '../utils/authStorage';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getStoredToken());
  const [user, setUser] = useState(null);
  const [isInitializing, setIsInitializing] = useState(() => Boolean(getStoredToken()));

  const clearSession = useCallback(() => {
    clearStoredToken();
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    let active = true;

    async function hydrateSession() {
      const existingToken = getStoredToken();
      if (!existingToken) {
        if (active) {
          setIsInitializing(false);
        }
        return;
      }

      try {
        const currentUser = await fetchCurrentUser();
        if (active) {
          setToken(existingToken);
          setUser(currentUser);
        }
      } catch {
        if (active) {
          clearSession();
        }
      } finally {
        if (active) {
          setIsInitializing(false);
        }
      }
    }

    hydrateSession();

    const handleUnauthorized = () => {
      if (active) {
        clearSession();
      }
    };

    window.addEventListener('devtrack:unauthorized', handleUnauthorized);

    return () => {
      active = false;
      window.removeEventListener('devtrack:unauthorized', handleUnauthorized);
    };
  }, [clearSession]);

  const login = useCallback(async (credentials) => {
    const data = await loginUser(credentials);
    setStoredToken(data.token);
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const data = await registerUser(payload);
    setStoredToken(data.token);
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const activate = useCallback(async (payload) => {
    const data = await activateAccount(payload);
    setStoredToken(data.token);
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    clearSession();
  }, [clearSession]);

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(user && token),
      isManager: user?.role === 'MANAGER',
      isInitializing,
      login,
      register,
      activate,
      logout,
    }),
    [user, token, isInitializing, login, register, activate, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

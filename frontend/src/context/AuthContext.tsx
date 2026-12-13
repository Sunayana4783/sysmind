import React, {
  createContext, useContext, useState, useEffect,
  useCallback, useRef, type ReactNode,
} from 'react';
import { authAPI, sessionAPI, type AuthUser, type SignupData, type LoginData } from '../services/api';

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  role: 'user' | 'admin' | null;
  signup:  (data: SignupData) => Promise<void>;
  login:   (data: LoginData) => Promise<void>;
  logout:  () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser]       = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const heartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Start/stop heartbeat ───────────────────────────────────────────────────
  const startHeartbeat = useCallback(() => {
    if (heartbeatRef.current) clearInterval(heartbeatRef.current);
    heartbeatRef.current = setInterval(() => {
      sessionAPI.heartbeat();
    }, 5 * 60 * 1000); // every 5 minutes
  }, []);

  const stopHeartbeat = useCallback(() => {
    if (heartbeatRef.current) {
      clearInterval(heartbeatRef.current);
      heartbeatRef.current = null;
    }
  }, []);

  // ── Validate token on mount ────────────────────────────────────────────────
  useEffect(() => {
    const validateToken = async () => {
      const token = localStorage.getItem('token');
      if (!token) { setIsLoading(false); return; }
      try {
        const response = await authAPI.getMe();
        setUser(response.data.user);
        startHeartbeat();
      } catch {
        localStorage.removeItem('token');
        setUser(null);
      } finally {
        setIsLoading(false);
      }
    };
    validateToken();
    return () => stopHeartbeat();
  }, []);

  const signup = useCallback(async (data: SignupData) => {
    await authAPI.signup(data);
  }, []);

  const login = useCallback(async (data: LoginData) => {
    const response = await authAPI.login(data);
    const { token, user: loggedInUser } = response.data;
    localStorage.setItem('token', token);
    setUser(loggedInUser);
    // Track login session in background
    sessionAPI.trackLogin();
    startHeartbeat();
  }, [startHeartbeat]);

  const logout = useCallback(() => {
    sessionAPI.trackLogout();
    stopHeartbeat();
    localStorage.removeItem('token');
    setUser(null);
  }, [stopHeartbeat]);

  const role = (user as any)?.role ?? null;

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: !!user, isLoading, role, signup, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
};

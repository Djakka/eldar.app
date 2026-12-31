import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import api, { authAPI, errorMessage } from "../services/api";

type User = {
  id: number;
  name: string;
  phone: string;
  avatar_url?: string;
  is_online?: boolean;
  account_status?: "pending" | "approved" | "blocked";
};

type AuthContextType = {
  user: User | null;
  loading: boolean;
  sendCode: (phone: string) => Promise<void>;
  verifyCode: (phone: string, code: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (user: User) => void;
  refreshUser: () => Promise<void>;
  sessionError: string;
  retrySession: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState("");
  const tokenRef = useRef<string | null>(null);
  const generation = useRef(0);
  const writes = useRef<Promise<void>>(Promise.resolve());
  const enqueueWrite = useCallback((write: () => Promise<void>) => {
    const next = writes.current.catch(() => {}).then(write);
    writes.current = next;
    return next;
  }, []);
  const clearSession = useCallback(
    async (expected?: string) => {
      if (expected && tokenRef.current !== expected) return;
      const version = ++generation.current;
      tokenRef.current = null;
      setUser(null);
      setLoading(false);
      setSessionError("");
      await enqueueWrite(async () => {
        if (generation.current === version)
          await AsyncStorage.removeItem("auth_token");
      });
    },
    [enqueueWrite],
  );

  const restoreUser = useCallback(async () => {
    const version = ++generation.current;
    setLoading(true);
    setSessionError("");
    let token: string | null = null;
    try {
      await writes.current.catch(() => {});
      token = await AsyncStorage.getItem("auth_token");
      if (generation.current !== version) return;
      tokenRef.current = token;
      if (!token) return;
      const response = await authAPI.getUser(token);
      if (generation.current === version && tokenRef.current === token)
        setUser(response.data.user || response.data);
    } catch (error: any) {
      if (generation.current !== version) return;
      if (error?.response?.status === 401 && token) await clearSession(token);
      else
        setSessionError(
          errorMessage(
            error,
            "Не удалось проверить вход. Проверьте соединение и повторите попытку.",
          ),
        );
    } finally {
      if (generation.current === version) setLoading(false);
    }
  }, [clearSession]);
  useEffect(() => {
    void restoreUser();
  }, [restoreUser]);

  const refreshUser = async () => {
    const token = tokenRef.current;
    if (!token) return;
    const version = generation.current;
    const response = await authAPI.getUser(token);
    if (generation.current === version && tokenRef.current === token)
      setUser(response.data.user || response.data);
  };
  useEffect(() => {
    const id = api.interceptors.response.use(
      (response) => response,
      async (error) => {
        const authorization =
          error.config?.headers?.get?.("Authorization") ??
          error.config?.headers?.Authorization;
        const currentRequest =
          !!tokenRef.current && authorization === `Bearer ${tokenRef.current}`;
        if (
          currentRequest &&
          error.response?.status === 403 &&
          error.response.data.account_status
        ) {
          const state = error.response.data.account_status;
          setUser((current) =>
            current ? { ...current, account_status: state } : null,
          );
        }
        if (
          currentRequest &&
          error.response?.status === 401 &&
          !["/verify-code", "/send-code"].includes(error.config?.url)
        ) {
          await clearSession(tokenRef.current!);
        }
        return Promise.reject(error);
      },
    );
    return () => api.interceptors.response.eject(id);
  }, [clearSession]);
  const sendCode = async (phone: string) => {
    await authAPI.sendCode(phone);
  };

  const verifyCode = async (phone: string, code: string) => {
    const version = ++generation.current;
    const response = await authAPI.verifyCode(phone, code);
    if (generation.current !== version) return;
    const token = response.data.token;
    tokenRef.current = token;
    await enqueueWrite(async () => {
      if (generation.current === version)
        await AsyncStorage.setItem("auth_token", token);
    });
    if (generation.current === version) {
      setSessionError("");
      setLoading(false);
      setUser(response.data.user);
    }
  };

  const logout = async () => {
    const token = tokenRef.current;
    await clearSession();
    try {
      if (token) await authAPI.logout(token);
    } catch (e) {}
  };

  const updateUser = (u: User) =>
    setUser((current) => (current?.id === u.id ? u : current));

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        sendCode,
        verifyCode,
        logout,
        updateUser,
        refreshUser,
        sessionError,
        retrySession: restoreUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}

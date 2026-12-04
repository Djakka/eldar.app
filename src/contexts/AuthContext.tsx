import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useState } from "react";
import api, { authAPI } from "../services/api";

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
};

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    restoreUser();
  }, []);

  const restoreUser = async () => {
    try {
      const token = await AsyncStorage.getItem("auth_token");
      if (!token) {
        setLoading(false);
        return;
      }
      const response = await authAPI.getUser();
      setUser(response.data.user || response.data);
    } catch (error) {
      await AsyncStorage.removeItem("auth_token");
    } finally {
      setLoading(false);
    }
  };

  const refreshUser = async () => {
    const response = await authAPI.getUser();
    setUser(response.data.user || response.data);
  };
  useEffect(() => {
    const id = api.interceptors.response.use(
      (response) => response,
      async (error) => {
        if (
          error.response?.status === 403 &&
          error.response.data.account_status
        ) {
          const state = error.response.data.account_status;
          setUser((current) =>
            current ? { ...current, account_status: state } : null,
          );
        }
        if (
          error.response?.status === 401 &&
          !["/verify-code", "/send-code"].includes(error.config?.url)
        ) {
          await AsyncStorage.removeItem("auth_token");
          setUser(null);
        }
        return Promise.reject(error);
      },
    );
    return () => api.interceptors.response.eject(id);
  }, []);
  const sendCode = async (phone: string) => {
    await authAPI.sendCode(phone);
  };

  const verifyCode = async (phone: string, code: string) => {
    const response = await authAPI.verifyCode(phone, code);
    await AsyncStorage.setItem("auth_token", response.data.token);
    setUser(response.data.user);
  };

  const logout = async () => {
    try {
      await authAPI.logout();
    } catch (e) {}
    await AsyncStorage.removeItem("auth_token");
    setUser(null);
  };

  const updateUser = (u: User) => setUser(u);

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

import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { statusAPI, errorMessage } from "../services/api";
import { useAuth } from "./AuthContext";
import type { StatusGroup } from "../services/types";
type Feed = {
  groups: StatusGroup[];
  token: string;
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
  markViewed: (id: number) => void;
};
const Context = createContext<Feed | null>(null);
export function StatusFeedProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [groups, setGroups] = useState<StatusGroup[]>([]);
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const generation = useRef(0);
  const request = useRef<Promise<void> | null>(null);
  const approved =
    !!user && (!user.account_status || user.account_status === "approved");
  useLayoutEffect(() => {
    generation.current++;
    request.current = null;
    setGroups([]);
    setToken("");
    setError("");
  }, [user?.id, approved]);
  const refresh = useCallback(async () => {
    if (!approved) return;
    if (request.current) return request.current;
    const version = generation.current;
    setLoading(true);
    const task = (async () => {
      try {
        const savedToken = await AsyncStorage.getItem("auth_token");
        if (generation.current === version) setToken(savedToken || "");
        const response = await statusAPI.getAll();
        if (generation.current === version) {
          setGroups(response.data);
          setToken(savedToken || "");
          setError("");
        }
      } catch (e) {
        if (generation.current === version) setError(errorMessage(e));
      } finally {
        if (generation.current === version) {
          setLoading(false);
          request.current = null;
        }
      }
    })();
    request.current = task;
    return task;
  }, [user?.id, approved]);
  const markViewed = useCallback(
    (id: number) =>
      setGroups((current) =>
        current.map((group) => {
          if (!group.statuses.some((status) => status.id === id)) return group;
          const statuses = group.statuses.map((status) =>
            status.id === id ? { ...status, is_viewed: true } : status,
          );
          return {
            ...group,
            statuses,
            has_new_statuses: statuses.some((status) => !status.is_viewed),
          };
        }),
      ),
    [],
  );
  return (
    <Context.Provider
      value={{ groups, token, loading, error, refresh, markViewed }}
    >
      {children}
    </Context.Provider>
  );
}
export function useStatusFeed() {
  const value = useContext(Context);
  if (!value) throw new Error("StatusFeedProvider is required");
  return value;
}

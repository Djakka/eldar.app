import { useCallback, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";

export default function useChatPlayback() {
  const [activeId, setActiveId] = useState<string | null>(null);
  const current = useRef<{ id: string; pause: () => void } | null>(null);
  const stop = useCallback((id?: string) => {
    if (id && current.current?.id !== id) return;
    const previous = current.current;
    current.current = null;
    try {
      previous?.pause();
    } catch {}
    setActiveId(null);
  }, []);
  const activate = useCallback((id: string, pause: () => void) => {
    try {
      current.current?.pause();
    } catch {}
    current.current = { id, pause };
    setActiveId(id);
  }, []);
  const isCurrent = useCallback((id: string) => current.current?.id === id, []);
  useFocusEffect(
    useCallback(() => {
      const subscription = AppState.addEventListener("change", (state) => {
        if (state !== "active") stop();
      });
      return () => {
        subscription.remove();
        stop();
      };
    }, [stop]),
  );
  return useMemo(
    () => ({ activeId, activate, stop, isCurrent }),
    [activeId, activate, stop, isCurrent],
  );
}

export type ChatPlayback = ReturnType<typeof useChatPlayback>;

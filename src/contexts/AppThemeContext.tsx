import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ActivityIndicator, View } from "react-native";
export type ThemeId = "light" | "blue" | "brown";
export type AppColors = {
  bg: string;
  panel: string;
  field: string;
  line: string;
  text: string;
  muted: string;
  green: string;
  greenDark: string;
  greenBorder: string;
  selectedText: string;
  viewed: string;
  onAccent: string;
  button: string;
  danger: string;
  errorBg: string;
  errorText: string;
  avatar: string;
  avatarText: string;
  outgoing: string;
  outgoingText: string;
  read: string;
};
export const APP_THEME_STORAGE_KEY = "app_theme";
export const appThemes: Record<
  ThemeId,
  { label: string; colors: AppColors; dark: boolean }
> = {
  blue: {
    label: "Тёмно-синий",
    dark: true,
    colors: {
      bg: "#111B21",
      panel: "#1F2C33",
      field: "#2A373F",
      line: "#354650",
      text: "#F1F6F8",
      muted: "#9AADB8",
      green: "#25D366",
      greenDark: "#173D32",
      greenBorder: "#2B6650",
      selectedText: "#C5EDD6",
      viewed: "#70838D",
      onAccent: "#092318",
      button: "#25D366",
      danger: "#F18F9A",
      errorBg: "#542D35",
      errorText: "#FFE1E4",
      avatar: "#425865",
      avatarText: "#D5E3EA",
      outgoing: "#005C4B",
      outgoingText: "#F1F6F8",
      read: "#6CB9E9",
    },
  },
  light: {
    label: "Белый",
    dark: false,
    colors: {
      bg: "#FFFFFF",
      panel: "#F1F4F6",
      field: "#E8EDF0",
      line: "#D3DCE1",
      text: "#172B36",
      muted: "#5C6F7A",
      green: "#087F46",
      greenDark: "#E0F3E8",
      greenBorder: "#9BCBB0",
      selectedText: "#0C643B",
      viewed: "#8B9BA4",
      onAccent: "#FFFFFF",
      button: "#25D366",
      danger: "#B42336",
      errorBg: "#FDE8EB",
      errorText: "#9C2334",
      avatar: "#D9E5E8",
      avatarText: "#425E6A",
      outgoing: "#D9FDD3",
      outgoingText: "#172B36",
      read: "#1674A8",
    },
  },
  brown: {
    label: "Приглушённый коричневый",
    dark: true,
    colors: {
      bg: "#362E29",
      panel: "#453B34",
      field: "#53473F",
      line: "#6A5A4E",
      text: "#F5EDE5",
      muted: "#C6B6A8",
      green: "#50CF89",
      greenDark: "#35483B",
      greenBorder: "#60866B",
      selectedText: "#D1EBD7",
      viewed: "#9B8878",
      onAccent: "#11291D",
      button: "#50CF89",
      danger: "#F0A5A6",
      errorBg: "#5B3837",
      errorText: "#FFE4DD",
      avatar: "#756254",
      avatarText: "#F0E4D8",
      outgoing: "#435848",
      outgoingText: "#F5EDE5",
      read: "#9BC5D0",
    },
  },
};
type ThemeContext = {
  themeId: ThemeId;
  colors: AppColors;
  dark: boolean;
  setTheme: (id: ThemeId) => Promise<void>;
};
const Context = createContext<ThemeContext | null>(null);
const validTheme = (value: string | null): value is ThemeId =>
  value === "light" || value === "blue" || value === "brown";
export function AppThemeProvider({ children }: { children: ReactNode }) {
  const [themeId, setThemeId] = useState<ThemeId>("blue");
  const [ready, setReady] = useState(false);
  const saves = useRef<Promise<void>>(Promise.resolve());
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(APP_THEME_STORAGE_KEY)
      .then((value) => {
        if (active && validTheme(value)) setThemeId(value);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);
  const setTheme = useCallback(async (id: ThemeId) => {
    setThemeId(id);
    const save = saves.current
      .catch(() => {})
      .then(() => AsyncStorage.setItem(APP_THEME_STORAGE_KEY, id));
    saves.current = save;
    await save;
  }, []);
  const selected = appThemes[themeId];
  const value = useMemo(
    () => ({ themeId, colors: selected.colors, dark: selected.dark, setTheme }),
    [themeId, selected, setTheme],
  );
  if (!ready)
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: appThemes.blue.colors.bg,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <ActivityIndicator color={appThemes.blue.colors.green} />
      </View>
    );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useAppTheme() {
  const context = useContext(Context);
  if (!context) throw new Error("AppThemeProvider is required");
  return context;
}

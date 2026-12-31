import { AppThemeProvider, useAppTheme } from "../contexts/AppThemeContext";
import "../global.css";
import { StatusBar } from "expo-status-bar";
import { Stack } from "expo-router";
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native";
import { useState } from "react";
import { StatusFeedProvider } from "../contexts/StatusFeedContext";
import { AuthProvider, useAuth } from "../contexts/AuthContext";
import { errorMessage } from "../services/api";
import { useSocialTheme } from "../components/social-ui";
import { GROUPS_ENABLED } from "../config/features";
function AppContent() {
  const { palette, ui } = useSocialTheme();

  const { user, loading, refreshUser, logout, sessionError, retrySession } =
    useAuth();
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  if (loading)
    return (
      <View style={[ui.screen, { justifyContent: "center" }]}>
        <ActivityIndicator color={palette.green} />
      </View>
    );
  if (!user && sessionError)
    return (
      <View
        style={[ui.screen, { justifyContent: "center", padding: 28, gap: 22 }]}
      >
        <Text style={ui.title}>Проверка входа</Text>
        <Text style={ui.error}>{sessionError}</Text>
        <TouchableOpacity style={ui.button} onPress={() => void retrySession()}>
          <Text style={{ color: palette.onAccent }}>Повторить</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => void logout()}>
          <Text style={{ color: palette.muted, textAlign: "center" }}>
            Выйти из аккаунта
          </Text>
        </TouchableOpacity>
      </View>
    );
  if (user && user.account_status && user.account_status !== "approved")
    return (
      <View
        style={[ui.screen, { justifyContent: "center", padding: 28, gap: 22 }]}
      >
        <Text style={ui.title}>
          {user.account_status === "blocked"
            ? "Аккаунт заблокирован"
            : "Ожидаем одобрения"}
        </Text>
        <Text style={ui.text}>
          {user.account_status === "blocked"
            ? "Обратитесь к администратору приложения."
            : "Регистрация завершена. Администратор проверит аккаунт и откроет доступ."}
        </Text>
        {!!error && <Text style={ui.error}>{error}</Text>}
        <TouchableOpacity
          disabled={checking}
          style={ui.button}
          onPress={async () => {
            setChecking(true);
            try {
              await refreshUser();
              setError("");
            } catch (e) {
              setError(errorMessage(e));
            } finally {
              setChecking(false);
            }
          }}
        >
          <Text style={{ color: palette.onAccent }}>
            {checking ? "Проверяем…" : "Проверить статус"}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => void logout()}>
          <Text style={{ color: palette.muted, textAlign: "center" }}>
            Выйти
          </Text>
        </TouchableOpacity>
      </View>
    );
  return (
    <Stack
      key={user?.id ?? "guest"}
      screenOptions={{
        headerShown: false,
        gestureEnabled: true,
        fullScreenGestureEnabled: true,
        animation: "slide_from_right",
        contentStyle: { backgroundColor: palette.bg },
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="login" />
      <Stack.Screen name="register" />
      <Stack.Screen name="listing/[listingId]" />
      <Stack.Screen name="business/[userId]" />
      <Stack.Protected guard={!!user}>
        <Stack.Screen name="contacts" />
        <Stack.Screen name="listing/create" />
        <Stack.Screen name="chat/[userId]" />
        <Stack.Screen name="profile/[userId]" />
      </Stack.Protected>
      <Stack.Protected guard={!!user && GROUPS_ENABLED}>
        <Stack.Screen name="group/create" />
        <Stack.Screen name="group/[groupId]" />
      </Stack.Protected>
    </Stack>
  );
}
function ThemedStatusBar() {
  const { dark } = useAppTheme();
  return <StatusBar style={dark ? "light" : "dark"} />;
}
export default function RootLayout() {
  return (
    <AppThemeProvider>
      <AuthProvider>
        <StatusFeedProvider>
          <ThemedStatusBar />
          <AppContent />
        </StatusFeedProvider>
      </AuthProvider>
    </AppThemeProvider>
  );
}

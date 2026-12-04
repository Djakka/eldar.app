import { router } from "expo-router";
import { useState } from "react";
import { Alert, Image, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useAuth } from "../../contexts/AuthContext";
import {
  appThemes,
  useAppTheme,
  type ThemeId,
} from "../../contexts/AppThemeContext";
import { mediaUrl } from "../../services/api";
export default function ProfileScreen() {
  const { user, logout } = useAuth();
  const { themeId, colors, setTheme } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [error, setError] = useState("");
  const chooseTheme = async (id: ThemeId) => {
    setError("");
    try {
      await setTheme(id);
    } catch {
      setError(
        "Не удалось сохранить оформление. Попробуйте выбрать цвет ещё раз.",
      );
    }
  };
  return (
    <View
      testID="profile-screen"
      style={{ flex: 1, backgroundColor: colors.bg }}
    >
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 20,
          paddingHorizontal: 20,
          paddingBottom: 130,
          gap: 24,
        }}
      >
        <Text
          accessibilityRole="header"
          style={{
            fontSize: 34,
            fontWeight: "700",
            letterSpacing: -0.7,
            color: colors.text,
          }}
        >
          Профиль
        </Text>
        {user ? (
          <View
            style={{
              backgroundColor: colors.panel,
              borderRadius: 20,
              padding: 20,
              flexDirection: "row",
              alignItems: "center",
              gap: 16,
            }}
          >
            {user.avatar_url ? (
              <Image
                source={{ uri: mediaUrl(user.avatar_url) }}
                style={{ width: 68, height: 68, borderRadius: 34 }}
              />
            ) : (
              <View
                style={{
                  width: 68,
                  height: 68,
                  borderRadius: 34,
                  backgroundColor: colors.avatar,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text
                  style={{
                    color: colors.avatarText,
                    fontSize: 28,
                    fontWeight: "600",
                  }}
                >
                  {user.name?.charAt(0).toUpperCase()}
                </Text>
              </View>
            )}
            <View style={{ flex: 1, gap: 6 }}>
              <Text
                style={{ color: colors.text, fontSize: 20, fontWeight: "600" }}
              >
                {user.name}
              </Text>
              <Text style={{ color: colors.muted, fontSize: 15 }}>
                {user.phone}
              </Text>
            </View>
          </View>
        ) : (
          <Pressable
            onPress={() => router.push("/login")}
            style={{
              padding: 17,
              backgroundColor: colors.green,
              borderRadius: 16,
              alignItems: "center",
            }}
          >
            <Text
              style={{
                color: colors.onAccent,
                fontSize: 17,
                fontWeight: "600",
              }}
            >
              Войти по телефону
            </Text>
          </Pressable>
        )}
        <View style={{ gap: 15 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Ionicons name="settings-outline" size={22} color={colors.muted} />
            <Text
              accessibilityRole="header"
              style={{ fontSize: 22, fontWeight: "600", color: colors.text }}
            >
              Настройки
            </Text>
          </View>
          <View
            style={{
              backgroundColor: colors.panel,
              padding: 16,
              borderRadius: 20,
              gap: 15,
            }}
          >
            <View style={{ gap: 6 }}>
              <Text
                style={{ color: colors.text, fontSize: 17, fontWeight: "600" }}
              >
                Фон приложения
              </Text>
              <Text
                style={{ color: colors.muted, fontSize: 13, lineHeight: 19 }}
              >
                Выберите цвет оформления. Изменения сохраняются автоматически.
              </Text>
            </View>
            <View
              accessibilityRole="radiogroup"
              accessibilityLabel="Цвет фона"
              style={{ flexDirection: "row", gap: 10 }}
            >
              {(["light", "blue", "brown"] as ThemeId[]).map((id) => {
                const option = appThemes[id];
                const selected = themeId === id;
                return (
                  <Pressable
                    key={id}
                    accessibilityRole="radio"
                    accessibilityLabel={option.label}
                    accessibilityState={{ checked: selected }}
                    aria-checked={selected}
                    onPress={() => void chooseTheme(id)}
                    testID={"theme-" + id}
                    style={{ flex: 1, gap: 9 }}
                  >
                    <View
                      style={{
                        height: 105,
                        borderRadius: 14,
                        borderWidth: selected ? 2.5 : 1,
                        borderColor: selected ? colors.green : colors.line,
                        padding: 5,
                        backgroundColor: option.colors.bg,
                        overflow: "hidden",
                      }}
                    >
                      <View
                        style={{
                          height: 13,
                          borderRadius: 7,
                          backgroundColor: option.colors.panel,
                          marginBottom: 13,
                        }}
                      />
                      <View
                        style={{
                          width: "70%",
                          height: 14,
                          borderRadius: 7,
                          backgroundColor: option.colors.field,
                          marginBottom: 8,
                        }}
                      />
                      <View
                        style={{
                          width: "66%",
                          height: 14,
                          borderRadius: 7,
                          backgroundColor: option.colors.outgoing,
                          alignSelf: "flex-end",
                        }}
                      />
                      {selected && (
                        <View
                          style={{
                            position: "absolute",
                            right: 5,
                            bottom: 5,
                            backgroundColor: option.colors.bg,
                            borderRadius: 12,
                          }}
                        >
                          <Ionicons
                            name="checkmark-circle"
                            size={23}
                            color={colors.green}
                          />
                        </View>
                      )}
                    </View>
                    <Text
                      style={{
                        color: selected ? colors.text : colors.muted,
                        fontSize: 12,
                        lineHeight: 17,
                        fontWeight: selected ? "600" : "400",
                        textAlign: "center",
                      }}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {!!error && (
              <Text
                accessibilityRole="alert"
                style={{
                  color: colors.errorText,
                  backgroundColor: colors.errorBg,
                  padding: 12,
                  borderRadius: 10,
                }}
              >
                {error}
              </Text>
            )}
          </View>
        </View>
        {user && (
          <View
            style={{
              backgroundColor: colors.panel,
              borderRadius: 18,
              overflow: "hidden",
            }}
          >
            <Pressable
              onPress={() => router.push("/contacts")}
              style={{
                flexDirection: "row",
                alignItems: "center",
                padding: 18,
                gap: 12,
                borderBottomWidth: 0.5,
                borderBottomColor: colors.line,
              }}
            >
              <Ionicons name="people-outline" size={24} color={colors.green} />
              <Text style={{ flex: 1, color: colors.text, fontSize: 16 }}>
                Друзья и заявки
              </Text>
              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </Pressable>
            <Pressable
              onPress={() =>
                Alert.alert("Выйти из аккаунта?", "", [
                  { text: "Отмена", style: "cancel" },
                  {
                    text: "Выйти",
                    style: "destructive",
                    onPress: () => void logout(),
                  },
                ])
              }
              style={{
                flexDirection: "row",
                alignItems: "center",
                padding: 18,
                gap: 12,
              }}
            >
              <Ionicons
                name="log-out-outline"
                size={24}
                color={colors.danger}
              />
              <Text style={{ color: colors.danger, fontSize: 16 }}>Выйти</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

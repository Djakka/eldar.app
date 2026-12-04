import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../../contexts/AuthContext";
import BusinessProfileDetails from "../../components/BusinessProfileDetails";
import { useSocialTheme } from "../../components/social-ui";
import { WAIconButton } from "../../components/whatsapp-ui";
import { businessAPI, errorMessage } from "../../services/api";
import type { BusinessProfile } from "../../services/types";

export default function PublicBusinessScreen() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const { user } = useAuth();
  const { palette, ui } = useSocialTheme();
  const insets = useSafeAreaInsets();
  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setProfile(null);
      setError("");
      void businessAPI.getProfile(Number(userId)).then(
        ({ data }) => {
          if (active) setProfile(data);
        },
        (error) => {
          if (active)
            setError(errorMessage(error, "Бизнес-профиль недоступен."));
        },
      );
      return () => {
        active = false;
      };
    }, [userId, reload]),
  );

  return (
    <View style={ui.screen}>
      <View
        style={[
          ui.row,
          {
            paddingHorizontal: 16,
            paddingTop: insets.top + 12,
            paddingBottom: 12,
          },
        ]}
      >
        <WAIconButton
          name="chevron-back"
          label="Назад из бизнес-профиля"
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/catalog")
          }
        />
        <Text style={[ui.title, { fontSize: 21 }]}>Бизнес-профиль</Text>
      </View>
      {profile ? (
        <ScrollView
          contentContainerStyle={{
            width: "100%",
            maxWidth: 760,
            alignSelf: "center",
            paddingBottom: insets.bottom + 24,
          }}
        >
          <BusinessProfileDetails profile={profile}>
            {user?.id !== profile.id && (
              <Pressable
                accessibilityRole="button"
                style={ui.button}
                onPress={() => {
                  if (!user) router.push("/login");
                  else
                    router.push({
                      pathname: "/chat/[userId]",
                      params: { userId: profile.id, name: profile.name },
                    });
                }}
              >
                <Text style={{ color: palette.onAccent, fontWeight: "600" }}>
                  {user ? "Написать продавцу" : "Войти и написать продавцу"}
                </Text>
              </Pressable>
            )}
          </BusinessProfileDetails>
        </ScrollView>
      ) : error ? (
        <View style={{ padding: 20, gap: 12 }}>
          <Text style={ui.error}>{error}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => setReload((value) => value + 1)}
          >
            <Text style={{ color: palette.green }}>Попробовать ещё раз</Text>
          </Pressable>
        </View>
      ) : (
        <ActivityIndicator style={{ marginTop: 40 }} color={palette.green} />
      )}
    </View>
  );
}

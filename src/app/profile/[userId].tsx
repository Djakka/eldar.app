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
import { useStatusFeed } from "../../contexts/StatusFeedContext";
import { errorMessage, userAPI } from "../../services/api";
import type { PersonalProfile, StatusGroup } from "../../services/types";
import FriendButton from "../../components/FriendButton";
import StatusViewer from "../../components/StatusViewer";
import { StatusAvatar, WAIconButton } from "../../components/whatsapp-ui";
import { useSocialTheme } from "../../components/social-ui";

export default function UserProfileScreen() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const { palette, ui } = useSocialTheme();
  const { user } = useAuth();
  const feed = useStatusFeed();
  const insets = useSafeAreaInsets();
  const [profile, setProfile] = useState<PersonalProfile | null>(null);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [viewing, setViewing] = useState<StatusGroup | null>(null);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      setError("");
      setProfile(null);
      void userAPI.getProfile(Number(userId)).then(
        ({ data }) => {
          if (active) setProfile(data);
        },
        (error) => {
          if (active) setError(errorMessage(error, "Профиль недоступен."));
        },
      );
      void feed.refresh();
      return () => {
        active = false;
      };
    }, [userId, reload, feed.refresh]),
  );
  const group = feed.groups.find((group) => group.user.id === profile?.id);
  const mine = !!profile && user?.id === profile.id;
  const viewStatus = () => {
    if (group) setViewing(group);
    else if (mine) router.push("/statuses");
    else if (feed.error) void feed.refresh();
  };
  const closeViewer = useCallback(() => {
    setViewing(null);
    void feed.refresh();
  }, [feed.refresh]);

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
          label="Назад из профиля"
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/")
          }
        />
        <Text style={ui.title}>Профиль</Text>
      </View>
      {profile ? (
        <ScrollView
          contentContainerStyle={{
            width: "100%",
            maxWidth: 650,
            alignSelf: "center",
            padding: 20,
            paddingBottom: insets.bottom + 24,
          }}
        >
          <View
            style={{
              padding: 20,
              alignItems: "center",
              backgroundColor: palette.panel,
              borderRadius: 16,
              gap: 15,
            }}
          >
            <StatusAvatar
              person={profile}
              group={group}
              token={feed.token}
              size={96}
              onPress={viewStatus}
            />
            <Text style={[ui.title, { textAlign: "center" }]}>
              {profile.name}
            </Text>
            {!!profile.bio && (
              <Text style={[ui.text, { textAlign: "center" }]}>
                {profile.bio}
              </Text>
            )}
            {!!profile.phone && (
              <Text selectable style={ui.text}>
                {profile.phone}
              </Text>
            )}
            <Text
              style={{
                color: profile.is_online ? palette.green : palette.muted,
              }}
            >
              {profile.is_online ? "В сети" : "Не в сети"}
            </Text>
            {(group || mine || feed.error) && (
              <Pressable
                accessibilityRole="button"
                style={ui.chip}
                onPress={viewStatus}
              >
                <Text style={{ color: palette.green }}>
                  {mine
                    ? "Мои статусы"
                    : group
                      ? "Смотреть статусы"
                      : "Обновить статусы"}
                </Text>
              </Pressable>
            )}
            {!mine && <FriendButton userId={profile.id} />}
            {profile.has_business_profile && (
              <Pressable
                accessibilityRole="button"
                style={ui.chip}
                onPress={() =>
                  router.push({
                    pathname: "/business/[userId]",
                    params: { userId: profile.id },
                  })
                }
              >
                <Text style={{ color: palette.green }}>
                  Открыть бизнес-профиль
                </Text>
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              style={[ui.button, { width: "100%" }]}
              onPress={() => {
                if (mine) router.push("/profile");
                else
                  router.push({
                    pathname: "/chat/[userId]",
                    params: { userId: profile.id, name: profile.name },
                  });
              }}
            >
              <Text style={{ color: palette.onAccent, fontWeight: "600" }}>
                {mine ? "Мой аккаунт" : "Написать сообщение"}
              </Text>
            </Pressable>
          </View>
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
        <ActivityIndicator style={{ marginTop: 45 }} color={palette.green} />
      )}
      <StatusViewer
        group={viewing}
        token={feed.token}
        mine={false}
        onClose={closeViewer}
        onViewed={feed.markViewed}
      />
    </View>
  );
}

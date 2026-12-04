import { useCallback, useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { friendAPI, errorMessage } from "../services/api";
import { useAuth } from "../contexts/AuthContext";
import type { Friendship } from "../services/types";
import { useSocialTheme } from "./social-ui";
export default function FriendButton({ userId }: { userId: number }) {
  const { palette, ui } = useSocialTheme();

  const { user } = useAuth();
  const [friend, setFriend] = useState<Friendship | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const load = async () => {
    const r = await friendAPI.getAll();
    setFriend(r.data.find((f: Friendship) => f.user.id === userId) || null);
  };
  useFocusEffect(
    useCallback(() => {
      let active = true;
      friendAPI
        .getAll()
        .then((r) => {
          if (active) {
            setFriend(
              r.data.find((f: Friendship) => f.user.id === userId) || null,
            );
            setLoading(false);
          }
        })
        .catch((e) => {
          if (active) {
            setError(errorMessage(e));
            setLoading(false);
          }
        });
      return () => {
        active = false;
      };
    }, [userId]),
  );
  if (!user || user.id === userId) return null;
  const act = async (accept = false) => {
    if (busy) return;
    setBusy(true);
    try {
      if (accept && friend) await friendAPI.accept(friend.id);
      else if (friend) await friendAPI.remove(friend.id);
      else await friendAPI.request(userId);
      await load();
      setError("");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: 10, marginTop: 16, alignSelf: "stretch" }}>
      {!!error && <Text style={ui.error}>{error}</Text>}
      {friend?.status === "pending" && friend.direction === "incoming" && (
        <TouchableOpacity
          disabled={busy}
          style={ui.button}
          onPress={() => void act(true)}
        >
          <Text style={{ color: palette.onAccent }}>
            Принять заявку в друзья
          </Text>
        </TouchableOpacity>
      )}
      <TouchableOpacity
        disabled={busy || loading}
        style={ui.chip}
        onPress={() => void act()}
      >
        <Text style={{ color: palette.green, textAlign: "center" }}>
          {loading
            ? "Загружаем…"
            : busy
              ? "Сохраняем…"
              : friend?.status === "accepted"
                ? "В друзьях · Удалить"
                : friend?.direction === "incoming"
                  ? "Отклонить заявку"
                  : friend
                    ? "Заявка отправлена · Отменить"
                    : "Добавить в друзья"}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

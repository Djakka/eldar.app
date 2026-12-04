import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { errorMessage, friendAPI, groupAPI } from "../../services/api";
import { createClientId } from "../../services/clientId";
import type { Friendship, Person } from "../../services/types";
import { Avatar } from "../../components/social-ui";
import { WASearch, useWhatsAppTheme } from "../../components/whatsapp-ui";

export default function CreateGroupScreen() {
  const { wa, w } = useWhatsAppTheme();
  const [friends, setFriends] = useState<Person[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [name, setName] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const savingLock = useRef(false);
  const active = useRef(false);
  const pending = useRef<{ payload: string; clientId: string } | null>(null);
  const [reload, setReload] = useState(0);

  useFocusEffect(
    useCallback(() => {
      active.current = true;
      let cancelled = false;
      setLoading(true);
      void friendAPI
        .getAll()
        .then(
          (response) => {
            if (cancelled) return;
            const available = (response.data as Friendship[])
              .filter((friendship) => friendship.status === "accepted")
              .map((friendship) => friendship.user);
            setFriends(available);
            setSelected((previous) =>
              previous.filter((id) =>
                available.some((friend) => friend.id === id),
              ),
            );
            setError("");
          },
          (error) => {
            if (!cancelled) setError(errorMessage(error));
          },
        )
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
      return () => {
        cancelled = true;
        active.current = false;
      };
    }, [reload]),
  );

  const create = async () => {
    if (savingLock.current || !name.trim() || !selected.length) return;
    savingLock.current = true;
    setSaving(true);
    setError("");
    const memberIds = [...selected].sort((a, b) => a - b);
    const payload = JSON.stringify([name.trim(), memberIds]);
    if (pending.current?.payload !== payload)
      pending.current = { payload, clientId: createClientId() };
    try {
      const response = await groupAPI.create(
        name.trim(),
        memberIds,
        pending.current.clientId,
      );
      if (active.current)
        router.replace({
          pathname: "/group/[groupId]",
          params: { groupId: response.data.id, name: response.data.name },
        });
    } catch (error) {
      if (active.current)
        setError(
          errorMessage(error, "Не удалось создать группу. Повторите попытку."),
        );
    } finally {
      savingLock.current = false;
      if (active.current) setSaving(false);
    }
  };
  const term = search.trim().toLocaleLowerCase();
  const rows = friends.filter((friend) =>
    [friend.name, friend.business_name, friend.phone]
      .filter(Boolean)
      .join(" ")
      .toLocaleLowerCase()
      .includes(term),
  );

  return (
    <KeyboardAvoidingView
      style={w.screen}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View style={{ paddingTop: 50, padding: 20, gap: 18 }}>
        <View style={[w.row, { gap: 16 }]}>
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Назад"
            hitSlop={10}
          >
            <Ionicons name="chevron-back" size={26} color={wa.text} />
          </Pressable>
          <Text style={[w.title, { fontSize: 28, flex: 1 }]}>Новая группа</Text>
        </View>
        <TextInput
          value={name}
          onChangeText={setName}
          editable={!saving}
          maxLength={100}
          placeholder="Название группы"
          accessibilityLabel="Название группы"
          placeholderTextColor={wa.muted}
          style={w.input}
        />
        <WASearch
          value={search}
          onChangeText={setSearch}
          placeholder="Поиск друзей"
        />
        <Text style={w.muted}>Выберите друзей · {selected.length} из 99</Text>
      </View>
      {!!error && (
        <View style={{ gap: 8 }}>
          <Text style={w.error}>{error}</Text>
          <Pressable
            onPress={() => setReload((value) => value + 1)}
            disabled={saving}
            style={{ alignSelf: "center", padding: 8 }}
          >
            <Text style={{ color: wa.green }}>Обновить друзей</Text>
          </Pressable>
        </View>
      )}
      {loading ? (
        <ActivityIndicator style={{ flex: 1 }} color={wa.green} />
      ) : (
        <FlatList
          data={rows}
          extraData={selected}
          keyExtractor={(friend) => String(friend.id)}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item: friend }) => {
            const checked = selected.includes(friend.id);
            return (
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{
                  checked,
                  disabled: saving || (!checked && selected.length >= 99),
                }}
                accessibilityLabel={friend.name}
                disabled={saving || (!checked && selected.length >= 99)}
                onPress={() =>
                  setSelected((previous) =>
                    previous.includes(friend.id)
                      ? previous.filter((id) => id !== friend.id)
                      : [...previous, friend.id],
                  )
                }
                style={[
                  w.row,
                  {
                    padding: 16,
                    gap: 14,
                    borderBottomWidth: 0.5,
                    borderBottomColor: wa.line,
                  },
                ]}
              >
                <Avatar person={friend} />
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={w.text}>
                    {friend.name}
                  </Text>
                  {!!friend.phone && (
                    <Text style={w.muted}>{friend.phone}</Text>
                  )}
                </View>
                <Ionicons
                  name={checked ? "checkmark-circle" : "ellipse-outline"}
                  size={27}
                  color={checked ? wa.green : wa.muted}
                />
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <View>
              <Text style={w.empty}>
                {friends.length
                  ? "Друзья не найдены"
                  : "Пока нет подтверждённых друзей. Добавьте друзей, чтобы создать группу."}
              </Text>
              {!friends.length && (
                <Pressable
                  onPress={() => router.push("/contacts")}
                  style={{ alignSelf: "center", padding: 12 }}
                >
                  <Text style={{ color: wa.green }}>Найти друзей</Text>
                </Pressable>
              )}
            </View>
          }
        />
      )}
      <View style={{ padding: 20, paddingBottom: 30, gap: 10 }}>
        <Text style={[w.muted, { textAlign: "center" }]}>
          Вы будете добавлены в группу автоматически
        </Text>
        <Pressable
          accessibilityRole="button"
          disabled={loading || saving || !name.trim() || !selected.length}
          onPress={() => void create()}
          style={[
            w.button,
            {
              opacity:
                loading || saving || !name.trim() || !selected.length ? 0.5 : 1,
            },
          ]}
        >
          {saving ? (
            <ActivityIndicator color={wa.onAccent} />
          ) : (
            <Text
              style={{ color: wa.onAccent, fontSize: 17, fontWeight: "600" }}
            >
              Создать группу{selected.length ? ` · ${selected.length + 1}` : ""}
            </Text>
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

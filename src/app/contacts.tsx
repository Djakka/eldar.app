import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { GROUPS_ENABLED } from "../config/features";
import BackButton from "../components/BackButton";
import { friendAPI, userAPI, errorMessage } from "../services/api";
import { useStatusFeed } from "../contexts/StatusFeedContext";
import StatusViewer from "../components/StatusViewer";
import { StatusAvatar } from "../components/whatsapp-ui";
import type { StatusGroup } from "../services/types";
import type { Person, Friendship } from "../services/types";
import { Chip, SearchField, useSocialTheme } from "../components/social-ui";
export default function ContactsScreen() {
  const { palette, ui } = useSocialTheme();

  const feed = useStatusFeed();
  const [viewing, setViewing] = useState<StatusGroup | null>(null);
  const closeViewer = useCallback(() => {
    setViewing(null);
    void feed.refresh();
  }, [feed.refresh]);
  useFocusEffect(
    useCallback(() => {
      void feed.refresh();
    }, [feed.refresh]),
  );
  const [friends, setFriends] = useState<Friendship[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("all");
  const [friendsLoading, setFriendsLoading] = useState(true);
  const [peopleLoading, setPeopleLoading] = useState(true);
  const loading = friendsLoading || (tab === "all" && peopleLoading);
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState("");
  const loadFriends = useCallback(async () => {
    const r = await friendAPI.getAll();
    setFriends(r.data);
  }, []);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      let inFlight = false;
      const load = async () => {
        if (inFlight) return;
        inFlight = true;
        try {
          const r = await friendAPI.getAll();
          if (active) setFriends(r.data);
        } catch (e) {
          if (active) setError(errorMessage(e));
        } finally {
          inFlight = false;
          if (active) setFriendsLoading(false);
        }
      };
      void load();
      const t = setInterval(load, 5000);
      return () => {
        active = false;
        clearInterval(t);
      };
    }, []),
  );
  useFocusEffect(
    useCallback(() => {
      if (tab !== "all") return;
      let active = true;
      setPeopleLoading(true);
      const t = setTimeout(async () => {
        try {
          const r = await userAPI.getAll(search.trim());
          if (active) {
            setPeople(r.data);
            setError("");
          }
        } catch (e) {
          if (active) setError(errorMessage(e));
        } finally {
          if (active) setPeopleLoading(false);
        }
      }, 300);
      return () => {
        active = false;
        clearTimeout(t);
      };
    }, [search, tab]),
  );
  const act = async (
    p: Person,
    action: "request" | "accept" | "remove",
    f?: Friendship,
  ) => {
    if (busy !== null) return;
    setBusy(p.id);
    setError("");
    try {
      if (action === "request") await friendAPI.request(p.id);
      if (action === "accept" && f) await friendAPI.accept(f.id);
      if (action === "remove" && f) await friendAPI.remove(f.id);
      await loadFriends();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };
  const incoming = friends.filter(
    (f) => f.status === "pending" && f.direction === "incoming",
  );
  const rows =
    tab === "all"
      ? people
      : friends
          .filter((f) =>
            tab === "friends"
              ? f.status === "accepted"
              : f.status === "pending",
          )
          .map((f) => f.user)
          .filter((p) =>
            [p.name, p.business_name, p.phone]
              .filter(Boolean)
              .join(" ")
              .toLocaleLowerCase()
              .includes(search.trim().toLocaleLowerCase()),
          );
  return (
    <View style={ui.screen}>
      <View style={ui.header}>
        <View style={ui.row}>
          <BackButton />
          <Text style={ui.title}>Друзья и контакты</Text>
        </View>
        <SearchField
          value={search}
          onChangeText={setSearch}
          placeholder="Поиск по имени, телефону или компании"
        />
        {GROUPS_ENABLED && (
          <TouchableOpacity
            onPress={() => router.push("/group/create")}
            style={ui.chip}
          >
            <Text style={{ color: palette.green, fontWeight: "600" }}>
              Создать группу из друзей
            </Text>
          </TouchableOpacity>
        )}
        <ScrollView horizontal contentContainerStyle={{ gap: 8 }}>
          <Chip
            label="Все контакты"
            active={tab === "all"}
            onPress={() => setTab("all")}
          />
          <Chip
            label="Друзья"
            active={tab === "friends"}
            onPress={() => setTab("friends")}
          />
          <Chip
            label={"Заявки" + (incoming.length ? " · " + incoming.length : "")}
            active={tab === "requests"}
            onPress={() => setTab("requests")}
          />
        </ScrollView>
      </View>
      {!!error && <Text style={ui.error}>{error}</Text>}
      {loading ? (
        <ActivityIndicator style={{ margin: 30 }} color={palette.green} />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(p) => String(p.id)}
          renderItem={({ item: p }) => {
            const f = friends.find((f) => f.user.id === p.id);
            return (
              <View
                style={{
                  padding: 16,
                  borderBottomWidth: 1,
                  borderColor: palette.field,
                  gap: 12,
                }}
              >
                <View style={ui.row}>
                  <StatusAvatar
                    person={p}
                    group={feed.groups.find((g) => g.user.id === p.id)}
                    token={feed.token}
                    size={54}
                    onPress={() => {
                      const group = feed.groups.find((g) => g.user.id === p.id);
                      if (group) setViewing(group);
                      else
                        router.push({
                          pathname: "/profile/[userId]",
                          params: { userId: p.id },
                        });
                    }}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={ui.text}>{p.name}</Text>
                    <Text style={ui.muted}>
                      {f?.status === "accepted"
                        ? "У вас в друзьях"
                        : f?.direction === "incoming"
                          ? "Хочет добавить вас в друзья"
                          : f
                            ? "Заявка отправлена"
                            : p.phone}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() =>
                      router.push({
                        pathname: "/chat/[userId]",
                        params: {
                          userId: p.id,
                          name: p.name,
                        },
                      })
                    }
                  >
                    <Text style={{ color: palette.green }}>Написать</Text>
                  </TouchableOpacity>
                </View>
                <View style={ui.row}>
                  {!f && (
                    <TouchableOpacity
                      disabled={busy !== null}
                      style={ui.button}
                      onPress={() => act(p, "request")}
                    >
                      <Text style={{ color: palette.onAccent }}>
                        {busy === p.id ? "Отправка…" : "Добавить в друзья"}
                      </Text>
                    </TouchableOpacity>
                  )}
                  {f?.status === "pending" && f.direction === "incoming" && (
                    <TouchableOpacity
                      disabled={busy !== null}
                      style={ui.button}
                      onPress={() => act(p, "accept", f)}
                    >
                      <Text style={{ color: palette.onAccent }}>Принять</Text>
                    </TouchableOpacity>
                  )}
                  {f && (
                    <TouchableOpacity
                      disabled={busy !== null}
                      style={ui.chip}
                      onPress={() => act(p, "remove", f)}
                    >
                      <Text style={ui.muted}>
                        {f.status === "accepted"
                          ? "Удалить из друзей"
                          : f.direction === "incoming"
                            ? "Отклонить"
                            : "Отменить заявку"}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          }}
          ListEmptyComponent={
            <Text style={ui.empty}>
              {tab === "friends"
                ? "Пока нет друзей. Откройте «Все контакты», найдите человека и отправьте заявку."
                : tab === "requests"
                  ? "Нет заявок"
                  : "Никого не найдено"}
            </Text>
          }
        />
      )}
      <StatusViewer
        group={viewing}
        mine={false}
        token={feed.token}
        onClose={closeViewer}
        onViewed={feed.markViewed}
      />
    </View>
  );
}

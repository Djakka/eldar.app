import { useCallback, useLayoutEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  AppState,
  FlatList,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { errorMessage, friendAPI, groupAPI, messageAPI } from "../services/api";
import { chatPreview } from "../services/chatMedia";
import type {
  Conversation,
  Friendship,
  GroupConversation,
  Person,
  StatusGroup,
} from "../services/types";
import { useAuth } from "../contexts/AuthContext";
import { useStatusFeed } from "../contexts/StatusFeedContext";
import StatusViewer from "./StatusViewer";
import StatusComposer from "./StatusComposer";
import { GROUPS_ENABLED } from "../config/features";
import MessageReceipt from "./MessageReceipt";
import {
  StatusAvatar,
  WAChip,
  WAHeader,
  WAIconButton,
  WASearch,
  chatTime,
  useWhatsAppTheme,
} from "./whatsapp-ui";
type ChatRow =
  | { person: Person; conversation?: Conversation }
  | { group: GroupConversation };
export default function ChatsScreen() {
  const { wa, w } = useWhatsAppTheme();

  const { user } = useAuth();
  const feed = useStatusFeed();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [friends, setFriends] = useState<Friendship[]>([]);
  const [groups, setGroups] = useState<GroupConversation[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [viewing, setViewing] = useState<StatusGroup | null>(null);
  const [compose, setCompose] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  useLayoutEffect(() => {
    setConversations([]);
    setFriends([]);
    setGroups([]);
    setViewing(null);
    setCompose(false);
    setSearch("");
    setFilter("all");
    setError("");
    setLoading(!!user);
  }, [user?.id]);
  useFocusEffect(
    useCallback(() => {
      if (!user) {
        setLoading(false);
        return;
      }
      let active = true;
      let busy = false;
      const load = async () => {
        if (busy || AppState.currentState !== "active") return;
        busy = true;
        const [c, f, g] = await Promise.allSettled([
          messageAPI.getConversations(),
          friendAPI.getAll(),
          GROUPS_ENABLED ? groupAPI.getAll() : Promise.resolve({ data: [] }),
        ]);
        if (active) {
          if (c.status === "fulfilled") setConversations(c.value.data);
          if (f.status === "fulfilled") setFriends(f.value.data);
          if (g.status === "fulfilled") setGroups(g.value.data);
          setError(
            c.status === "rejected"
              ? errorMessage(c.reason)
              : f.status === "rejected"
                ? errorMessage(f.reason)
                : g.status === "rejected"
                  ? errorMessage(g.reason)
                  : "",
          );
          setLoading(false);
        }
        busy = false;
      };
      void load();
      void feed.refresh();
      const messagesTimer = setInterval(load, 3000);
      const statusesTimer = setInterval(() => {
        if (AppState.currentState === "active") void feed.refresh();
      }, 15000);
      const sub = AppState.addEventListener("change", (state) => {
        if (state === "active") {
          void load();
          void feed.refresh();
        }
      });
      return () => {
        active = false;
        clearInterval(messagesTimer);
        clearInterval(statusesTimer);
        sub.remove();
      };
    }, [user?.id, feed.refresh]),
  );
  const statusByUser = useMemo(
    () => new Map(feed.groups.map((group) => [group.user.id, group])),
    [feed.groups],
  );
  const rows = useMemo<ChatRow[]>(() => {
    const term = search.trim().toLocaleLowerCase();
    const matchesPerson = (person: Person) =>
      !term ||
      [person.name, person.business_name, person.phone]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase()
        .includes(term);

    if (filter === "friends") {
      const chatByPerson = new Map(
        conversations.map((conversation) => [
          conversation.user.id,
          conversation,
        ]),
      );
      return friends
        .filter(
          (friend) =>
            friend.status === "accepted" && matchesPerson(friend.user),
        )
        .map(({ user: person }) => ({
          person,
          conversation: chatByPerson.get(person.id),
        }))
        .sort((first, second) => {
          const firstDate = first.conversation?.last_message.created_at || "";
          const secondDate = second.conversation?.last_message.created_at || "";
          return (
            secondDate.localeCompare(firstDate) ||
            first.person.name.localeCompare(second.person.name)
          );
        });
    }

    const directRows = conversations
      .filter(
        (conversation) =>
          filter !== "groups" &&
          (filter !== "unread" || conversation.unread_count > 0) &&
          matchesPerson(conversation.user),
      )
      .map((conversation) => ({ person: conversation.user, conversation }));
    const groupRows = groups
      .filter(
        (group) =>
          ["all", "unread", "groups"].includes(filter) &&
          (filter !== "unread" || group.unread_count > 0) &&
          (!term || group.name.toLocaleLowerCase().includes(term)),
      )
      .map((group) => ({ group }));
    return [...directRows, ...groupRows].sort((first, second) => {
      const date = (row: ChatRow) =>
        "group" in row
          ? row.group.last_message?.created_at || row.group.created_at
          : row.conversation?.last_message.created_at || "";
      return date(second).localeCompare(date(first));
    });
  }, [conversations, groups, friends, filter, search]);
  const openChat = (person: Person) =>
    router.push({
      pathname: "/chat/[userId]",
      params: { userId: person.id, name: person.name },
    });
  const openAvatar = (person: Person) => {
    const group = statusByUser.get(person.id);
    if (group?.statuses.length) setViewing(group);
    else
      router.push({
        pathname: "/profile/[userId]",
        params: { userId: person.id },
      });
  };
  const closeViewer = useCallback(() => {
    setViewing(null);
    void feed.refresh();
  }, [feed.refresh]);
  const refresh = async () => {
    setRefreshing(true);
    try {
      const [c, f, g] = await Promise.all([
        messageAPI.getConversations(),
        friendAPI.getAll(),
        GROUPS_ENABLED ? groupAPI.getAll() : Promise.resolve({ data: [] }),
        feed.refresh(),
      ]);
      setConversations(c.data);
      setFriends(f.data);
      setGroups(g.data);
      setError("");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setRefreshing(false);
    }
  };
  const menu = () =>
    Alert.alert("Чаты", undefined, [
      ...(GROUPS_ENABLED
        ? [
            {
              text: "Создать группу",
              onPress: () => router.push("/group/create"),
            },
          ]
        : []),
      { text: "Друзья и контакты", onPress: () => router.push("/contacts") },
      { text: "Мой профиль", onPress: () => router.push("/profile") },
      { text: "Отмена", style: "cancel" },
    ]);
  if (!user)
    return (
      <View
        style={[w.screen, { justifyContent: "center", padding: 24, gap: 24 }]}
      >
        <Text style={w.title}>Чаты</Text>
        <Pressable style={w.button} onPress={() => router.push("/login")}>
          <Text style={{ color: wa.onAccent, fontWeight: "600", fontSize: 17 }}>
            Войти по телефону
          </Text>
        </Pressable>
      </View>
    );
  return (
    <View style={w.screen}>
      <WAHeader
        title="Чаты"
        onMore={menu}
        right={
          <>
            {GROUPS_ENABLED && (
              <WAIconButton
                name="people-outline"
                label="Создать группу"
                onPress={() => router.push("/group/create")}
              />
            )}
            <WAIconButton
              name="camera"
              label="Добавить статус"
              onPress={() => setCompose(true)}
            />
            <WAIconButton
              name="add"
              label="Новый чат"
              green
              onPress={() => router.push("/contacts")}
            />
          </>
        }
      >
        <WASearch
          value={search}
          onChangeText={setSearch}
          borderRadius={0}
          placeholder={
            filter === "friends" ? "Поиск друзей" : "Поиск переписок"
          }
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingTop: 4, paddingBottom: 4 }}
        >
          {[
            ["all", "Все"],
            ["unread", "Непрочитанные"],
            ["friends", "Друзья"],
            ["groups", "Группы"],
          ]
            .filter(([key]) => GROUPS_ENABLED || key !== "groups")
            .map(([key, label]) => (
              <WAChip
                key={key}
                label={label}
                active={filter === key}
                onPress={() => setFilter(key)}
                borderRadius={0}
              />
            ))}
        </ScrollView>
      </WAHeader>
      {!!(error || feed.error) && (
        <Text style={w.error}>{error || feed.error}</Text>
      )}
      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={wa.green} />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(row) =>
            "group" in row ? "group-" + row.group.id : "user-" + row.person.id
          }
          refreshing={refreshing}
          onRefresh={() => void refresh()}
          contentContainerStyle={{ paddingTop: 6, paddingBottom: 120 }}
          renderItem={({ item: row }) => {
            if ("group" in row) return <GroupChatRow group={row.group} />;
            const person = row.person;
            const conversation = row.conversation;
            const status = statusByUser.get(person.id);
            return (
              <View
                style={[w.row, { paddingLeft: 16, gap: 12, minHeight: 84 }]}
              >
                <StatusAvatar
                  person={person}
                  group={status}
                  token={feed.token}
                  onPress={() => openAvatar(person)}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={"Открыть чат " + person.name}
                  onPress={() => openChat(person)}
                  onLongPress={() =>
                    Alert.alert(person.name, undefined, [
                      {
                        text: "Открыть профиль",
                        onPress: () =>
                          router.push({
                            pathname: "/profile/[userId]",
                            params: { userId: person.id },
                          }),
                      },
                      ...(conversation
                        ? [
                            {
                              text: "Удалить переписку",
                              style: "destructive" as const,
                              onPress: () =>
                                Alert.alert(
                                  "Удалить переписку?",
                                  "Переписка будет удалена только у вас.",
                                  [
                                    { text: "Отмена", style: "cancel" },
                                    {
                                      text: "Удалить",
                                      style: "destructive",
                                      onPress: () => {
                                        void messageAPI
                                          .deleteConversation(person.id)
                                          .then(() =>
                                            setConversations((current) =>
                                              current.filter(
                                                (item) =>
                                                  item.user.id !== person.id,
                                              ),
                                            ),
                                          )
                                          .catch((error) =>
                                            setError(errorMessage(error)),
                                          );
                                      },
                                    },
                                  ],
                                ),
                            },
                          ]
                        : []),
                      { text: "Отмена", style: "cancel" },
                    ])
                  }
                  style={{
                    flex: 1,
                    minHeight: 84,
                    paddingVertical: 17,
                    paddingRight: 20,
                    borderBottomWidth: 0.5,
                    borderBottomColor: wa.line,
                    justifyContent: "center",
                    gap: 5,
                  }}
                >
                  <View style={[w.row, { gap: 9 }]}>
                    <Text
                      numberOfLines={1}
                      style={{
                        color: wa.text,
                        fontSize: 18,
                        fontWeight: "600",
                        flex: 1,
                      }}
                    >
                      {person.name}
                    </Text>
                    <Text
                      style={{
                        color: conversation?.unread_count ? wa.green : wa.muted,
                        fontSize: 12,
                      }}
                    >
                      {conversation
                        ? chatTime(conversation.last_message.created_at)
                        : ""}
                    </Text>
                  </View>
                  <View style={[w.row, { gap: 6 }]}>
                    {conversation?.last_message.is_mine && (
                      <MessageReceipt
                        readAt={conversation.last_message.read_at}
                        messageId={conversation.last_message.id}
                        size={17}
                      />
                    )}
                    <Text
                      numberOfLines={1}
                      style={{ color: wa.muted, fontSize: 15, flex: 1 }}
                    >
                      {(conversation &&
                        chatPreview(conversation.last_message)) ||
                        (status?.has_new_statuses
                          ? "Новый статус"
                          : status
                            ? "Статус просмотрен"
                            : "Нажмите, чтобы написать")}
                    </Text>
                    {!!conversation?.unread_count && (
                      <View
                        style={{
                          backgroundColor: wa.green,
                          minWidth: 21,
                          height: 21,
                          borderRadius: 11,
                          alignItems: "center",
                          justifyContent: "center",
                          paddingHorizontal: 6,
                        }}
                      >
                        <Text
                          style={{
                            color: wa.onAccent,
                            fontSize: 12,
                            fontWeight: "700",
                          }}
                        >
                          {conversation.unread_count}
                        </Text>
                      </View>
                    )}
                  </View>
                </Pressable>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={{ paddingTop: 35, gap: 12 }}>
              <Ionicons
                name={
                  filter === "unread"
                    ? "checkmark-done-circle-outline"
                    : "chatbubbles-outline"
                }
                size={48}
                color={wa.viewed}
                style={{ alignSelf: "center" }}
              />
              <Text style={w.empty}>
                {filter === "unread"
                  ? "Нет непрочитанных сообщений"
                  : filter === "friends"
                    ? search.trim()
                      ? "Друзья не найдены"
                      : "Пока нет друзей. Нажмите «+», чтобы найти контакт и отправить заявку."
                    : search
                      ? "Переписки не найдены"
                      : filter === "groups"
                        ? "Пока нет групп. Создайте группу и выберите друзей."
                        : "Пока нет переписок. Нажмите «+», чтобы выбрать контакт."}
              </Text>
              <Pressable
                onPress={() =>
                  router.push(
                    filter === "groups" ? "/group/create" : "/contacts",
                  )
                }
                style={{ alignSelf: "center", padding: 10 }}
              >
                <Text style={{ color: wa.green, fontSize: 16 }}>
                  {filter === "groups" ? "Создать группу" : "Найти контакт"}
                </Text>
              </Pressable>
            </View>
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
      <StatusComposer
        visible={compose}
        onClose={() => setCompose(false)}
        onSaved={() => {
          void feed.refresh();
        }}
      />
    </View>
  );
}

function GroupChatRow({ group }: { group: GroupConversation }) {
  const { wa, w } = useWhatsAppTheme();
  const message = group.last_message;
  const sender = message?.is_mine ? "Вы" : message?.sender?.name;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={"Открыть группу " + group.name}
      onPress={() =>
        router.push({
          pathname: "/group/[groupId]",
          params: { groupId: group.id, name: group.name },
        })
      }
      style={[w.row, { paddingLeft: 16, gap: 12, minHeight: 84 }]}
    >
      <View
        style={{
          width: 64,
          height: 64,
          borderRadius: 32,
          backgroundColor: wa.panel,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <Ionicons name="people" size={30} color={wa.green} />
      </View>
      <View
        style={{
          flex: 1,
          minHeight: 84,
          paddingVertical: 17,
          paddingRight: 20,
          borderBottomWidth: 0.5,
          borderBottomColor: wa.line,
          gap: 5,
          justifyContent: "center",
        }}
      >
        <View style={[w.row, { gap: 9 }]}>
          <Text
            numberOfLines={1}
            style={{ color: wa.text, fontSize: 18, fontWeight: "600", flex: 1 }}
          >
            {group.name}
          </Text>
          <Text
            style={{
              color: group.unread_count ? wa.green : wa.muted,
              fontSize: 12,
            }}
          >
            {message
              ? chatTime(message.created_at)
              : chatTime(group.created_at)}
          </Text>
        </View>
        <View style={[w.row, { gap: 6 }]}>
          <Text
            numberOfLines={1}
            style={{ color: wa.muted, fontSize: 15, flex: 1 }}
          >
            {message
              ? `${sender || "Участник"}: ${chatPreview(message)}`
              : `Участников: ${group.members.length} · Напишите первое сообщение`}
          </Text>
          {!!group.unread_count && (
            <View
              style={{
                backgroundColor: wa.green,
                minWidth: 21,
                height: 21,
                borderRadius: 11,
                paddingHorizontal: 5,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text
                style={{ color: wa.onAccent, fontSize: 12, fontWeight: "700" }}
              >
                {group.unread_count}
              </Text>
            </View>
          )}
        </View>
      </View>
    </Pressable>
  );
}

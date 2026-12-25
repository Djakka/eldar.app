import { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  AppState,
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  SectionList,
  Text,
  View,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useAuth } from "../../contexts/AuthContext";
import { useStatusFeed } from "../../contexts/StatusFeedContext";
import { errorMessage, statusAPI } from "../../services/api";
import type { Category, StatusGroup, StatusItem } from "../../services/types";
import {
  StatusAvatar,
  WAChip,
  WAHeader,
  WAIconButton,
  WASearch,
  ago,
  useWhatsAppTheme,
} from "../../components/whatsapp-ui";
import { visibilityLabels } from "../../components/StatusAudience";
import StatusViewer from "../../components/StatusViewer";
import StatusComposer from "../../components/StatusComposer";
export default function StatusesScreen() {
  const { wa, w } = useWhatsAppTheme();

  const { user } = useAuth();
  const feed = useStatusFeed();
  const insets = useSafeAreaInsets();
  const [mine, setMine] = useState<StatusItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<number>();
  const [showCategories, setShowCategories] = useState(true);
  const [showViewed, setShowViewed] = useState(true);
  const [create, setCreate] = useState(false);
  const [source, setSource] = useState<"library" | "camera">("library");
  const [manage, setManage] = useState(false);
  const pendingManageAction = useRef<(() => void) | null>(null);
  const finishManage = () => {
    const action = pendingManageAction.current;
    pendingManageAction.current = null;
    action?.();
  };
  const afterManage = (action: () => void) => {
    pendingManageAction.current = action;
    setManage(false);
    if (Platform.OS !== "ios") requestAnimationFrame(finishManage);
  };
  const [editing, setEditing] = useState<StatusItem | null>(null);
  const [viewing, setViewing] = useState<StatusGroup | null>(null);
  const [viewingMine, setViewingMine] = useState(false);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const reloadMine = useCallback(async () => {
    const response = await statusAPI.getMy();
    setMine(response.data);
  }, []);
  useFocusEffect(
    useCallback(() => {
      if (!user) return;
      let active = true;
      let busy = false;
      const load = async () => {
        if (busy || AppState.currentState !== "active") return;
        busy = true;
        try {
          const [m, c] = await Promise.all([
            statusAPI.getMy(),
            statusAPI.getCategories(),
            feed.refresh(),
          ]);
          if (active) {
            setMine(m.data);
            setCategories(c.data);
            setError("");
          }
        } catch (e) {
          if (active) setError(errorMessage(e));
        } finally {
          busy = false;
        }
      };
      void load();
      const timer = setInterval(load, 15000);
      const sub = AppState.addEventListener("change", (state) => {
        if (state === "active") void load();
      });
      return () => {
        active = false;
        clearInterval(timer);
        sub.remove();
      };
    }, [user?.id, feed.refresh]),
  );
  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return feed.groups
      .map((group) => {
        const statuses = group.statuses.filter(
          (s) =>
            (!category || s.categories.some((c) => c.id === category)) &&
            (!term ||
              [
                group.user.name,
                group.user.business_name,
                s.caption,
                ...s.categories.map((c) => c.name),
              ]
                .filter(Boolean)
                .join(" ")
                .toLocaleLowerCase()
                .includes(term)),
        );
        return {
          ...group,
          statuses,
          has_new_statuses: statuses.some((s) => !s.is_viewed),
        };
      })
      .filter((group) => group.statuses.length > 0)
      .sort(
        (a, b) =>
          new Date(b.statuses[b.statuses.length - 1].created_at).getTime() -
          new Date(a.statuses[a.statuses.length - 1].created_at).getTime(),
      );
  }, [feed.groups, search, category]);
  const unread = filtered.filter((group) => group.has_new_statuses);
  const viewed = filtered.filter((group) => !group.has_new_statuses);
  const sections = [
    { title: "Последние", key: "recent", data: unread },
    ...(viewed.length
      ? [
          {
            title: "Просмотренные",
            key: "viewed",
            data: showViewed ? viewed : [],
          },
        ]
      : []),
  ];
  const ownGroup =
    user && mine.length
      ? {
          user,
          statuses: [...mine]
            .sort((a, b) => a.id - b.id)
            .map((s) => ({ ...s, is_viewed: true })),
          has_new_statuses: false,
        }
      : undefined;
  const beginCreate = (camera = false) => {
    setSource(camera ? "camera" : "library");
    setEditing(null);
    setCreate(true);
  };
  const open = (group: StatusGroup, isMine = false) => {
    setViewingMine(isMine);
    setViewing(group);
  };
  const closeViewer = useCallback(() => {
    setViewing(null);
    void feed.refresh();
  }, [feed.refresh]);
  const refresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([reloadMine(), feed.refresh()]);
      setError("");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setRefreshing(false);
    }
  };
  const saved = () => {
    void reloadMine().catch((e) => setError(errorMessage(e)));
    void feed.refresh();
  };
  const remove = (status: StatusItem) =>
    Alert.alert("Удалить статус?", "Фото или видео будет удалено.", [
      { text: "Отмена", style: "cancel" },
      {
        text: "Удалить",
        style: "destructive",
        onPress: async () => {
          try {
            await statusAPI.delete(status.id);
            await reloadMine();
          } catch (e) {
            setError(errorMessage(e));
          }
        },
      },
    ]);
  const menu = () =>
    Alert.alert("Статус", undefined, [
      { text: "Мои статусы", onPress: () => setManage(true) },
      {
        text: "Обновить",
        onPress: () => {
          void refresh();
        },
      },
      { text: "Отмена", style: "cancel" },
    ]);
  if (!user)
    return (
      <View
        style={[w.screen, { justifyContent: "center", padding: 24, gap: 24 }]}
      >
        <Text style={w.title}>Статус</Text>
        <Pressable style={w.button} onPress={() => router.push("/login")}>
          <Text style={{ color: wa.onAccent, fontSize: 17, fontWeight: "600" }}>
            Войти по телефону
          </Text>
        </Pressable>
      </View>
    );
  return (
    <View style={w.screen}>
      <WAHeader title="Статус" onMore={menu} moreBorderRadius={0}>
        <WASearch
          borderRadius={0}
          value={search}
          onChangeText={setSearch}
          action={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Фильтр по категориям"
              onPress={() => setShowCategories((value) => !value)}
              hitSlop={8}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 5,
                minHeight: 40,
              }}
            >
              <Ionicons
                name="options-outline"
                size={22}
                color={category ? wa.green : wa.muted}
              />
              <Text
                style={{ color: category ? wa.green : wa.muted, fontSize: 14 }}
              >
                Фильтры
              </Text>
            </Pressable>
          }
        />
        {showCategories && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingTop: 2, paddingBottom: 3 }}
          >
            <WAChip
              label="Все категории"
              borderRadius={0}
              active={!category}
              onPress={() => setCategory(undefined)}
            />
            {categories.map((c) => (
              <WAChip
                key={c.id}
                borderRadius={0}
                label={c.name}
                active={category === c.id}
                onPress={() => setCategory(c.id)}
              />
            ))}
          </ScrollView>
        )}
      </WAHeader>
      {!!(error || feed.error) && (
        <Text style={w.error}>{error || feed.error}</Text>
      )}
      {mine.length > 0 && (
        <Pressable
          accessibilityRole="button"
          onPress={() => setManage(true)}
          style={{ paddingHorizontal: 20, paddingVertical: 12 }}
        >
          <Text style={{ color: wa.green, fontWeight: "600", fontSize: 16 }}>
            Мои статусы · {mine.length} · Управление
          </Text>
        </Pressable>
      )}
      <SectionList
        sections={sections}
        keyExtractor={(group) => String(group.user.id)}
        stickySectionHeadersEnabled={false}
        refreshing={refreshing}
        onRefresh={() => void refresh()}
        contentContainerStyle={{ paddingBottom: 120 }}
        ListHeaderComponent={
          <View
            style={[
              w.row,
              {
                paddingHorizontal: 16,
                paddingTop: 15,
                paddingBottom: 6,
                gap: 12,
              },
            ]}
          >
            <View style={{ width: 64, height: 66 }}>
              <StatusAvatar
                person={user}
                group={ownGroup}
                token={feed.token}
                thumbnail
                onPress={() =>
                  ownGroup ? open(ownGroup, true) : beginCreate()
                }
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Добавить статус"
                onPress={() => beginCreate()}
                style={{
                  position: "absolute",
                  bottom: 0,
                  right: 0,
                  width: 25,
                  height: 25,
                  backgroundColor: wa.green,
                  borderRadius: 14,
                  borderWidth: 2.5,
                  borderColor: wa.bg,
                  justifyContent: "center",
                  alignItems: "center",
                }}
              >
                <Ionicons name="add" color={wa.onAccent} size={20} />
              </Pressable>
            </View>
            <Pressable
              onPress={() => (ownGroup ? open(ownGroup, true) : beginCreate())}
              style={{ flex: 1, paddingVertical: 16, gap: 5 }}
            >
              <Text style={{ color: wa.text, fontSize: 18, fontWeight: "600" }}>
                {mine.length ? "Мой статус" : "Добавить статус"}
              </Text>
              <Text style={w.muted}>
                {mine.length
                  ? ago(mine[0].created_at)
                  : "Исчезает через 24 часа"}
              </Text>
            </Pressable>
            <View style={[w.row, { gap: 9 }]}>
              <WAIconButton
                name="camera"
                label="Снять статус"
                borderRadius={0}
                size={35}
                onPress={() => beginCreate(true)}
              />
              <WAIconButton
                name="pencil"
                label="Настроить новый статус"
                borderRadius={0}
                size={35}
                onPress={() => beginCreate()}
              />
            </View>
          </View>
        }
        renderSectionHeader={({ section }) => (
          <Pressable
            onPress={
              section.key === "viewed"
                ? () => setShowViewed((value) => !value)
                : undefined
            }
            style={[
              w.row,
              { justifyContent: "space-between", paddingRight: 20 },
            ]}
          >
            <Text style={w.section}>{section.title}</Text>
            {section.key === "viewed" && (
              <Ionicons
                name={showViewed ? "chevron-up" : "chevron-down"}
                size={18}
                color={wa.muted}
              />
            )}
          </Pressable>
        )}
        renderSectionFooter={({ section }) =>
          section.key === "recent" && !unread.length ? (
            <View>
              {feed.loading && !feed.groups.length ? (
                <ActivityIndicator style={{ margin: 24 }} color={wa.green} />
              ) : (
                <Text style={[w.empty, { paddingVertical: 25 }]}>
                  {search || category
                    ? "Подходящих статусов нет"
                    : viewed.length
                      ? "Все новые статусы просмотрены"
                      : "Здесь появятся статусы ваших контактов"}
                </Text>
              )}
            </View>
          ) : null
        }
        renderItem={({ item: group }) => (
          <View style={[w.row, { paddingLeft: 16, gap: 12 }]}>
            <StatusAvatar
              person={group.user}
              group={group}
              token={feed.token}
              thumbnail
              onPress={() => open(group)}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={"Статус " + group.user.name}
              onPress={() => open(group)}
              style={{
                flex: 1,
                minHeight: 80,
                paddingVertical: 17,
                paddingRight: 20,
                borderBottomWidth: 0.5,
                borderBottomColor: wa.line,
                gap: 6,
                justifyContent: "center",
              }}
            >
              <Text
                style={{ color: wa.text, fontSize: 18, fontWeight: "600" }}
                numberOfLines={2}
              >
                {group.user.name}
              </Text>
              <Text style={{ color: wa.muted, fontSize: 15 }}>
                {ago(group.statuses[group.statuses.length - 1].created_at)}
              </Text>
            </Pressable>
          </View>
        )}
      />
      <StatusViewer
        group={viewing}
        mine={viewingMine}
        onDeleted={saved}
        token={feed.token}
        onClose={closeViewer}
        onViewed={feed.markViewed}
      />
      <StatusComposer
        visible={create || !!editing}
        editing={editing}
        initialSource={source}
        onClose={() => {
          setCreate(false);
          setEditing(null);
        }}
        onSaved={saved}
      />
      <Modal
        visible={manage}
        onDismiss={finishManage}
        animationType="slide"
        onRequestClose={() => setManage(false)}
      >
        <View style={w.screen}>
          <View
            style={[
              w.row,
              {
                paddingTop: insets.top + 12,
                paddingHorizontal: 20,
                paddingBottom: 20,
                gap: 16,
              },
            ]}
          >
            <WAIconButton
              name="chevron-back"
              label="Закрыть мои статусы"
              onPress={() => setManage(false)}
            />
            <Text
              style={{
                color: wa.text,
                fontSize: 24,
                fontWeight: "600",
                flex: 1,
              }}
            >
              Мои статусы
            </Text>
            <WAIconButton
              name="add"
              label="Новый статус"
              green
              onPress={() => afterManage(() => beginCreate())}
            />
          </View>
          <FlatList
            data={mine}
            keyExtractor={(status) => String(status.id)}
            contentContainerStyle={{
              padding: 20,
              gap: 18,
              paddingBottom: insets.bottom + 30,
            }}
            ListEmptyComponent={
              <Text style={w.empty}>У вас пока нет активных статусов</Text>
            }
            renderItem={({ item: status }) => (
              <View
                style={{
                  borderRadius: 18,
                  backgroundColor: wa.panel,
                  padding: 16,
                  gap: 15,
                }}
              >
                <View style={[w.row, { gap: 13 }]}>
                  <StatusAvatar
                    person={user}
                    group={{
                      user,
                      statuses: [{ ...status, is_viewed: true }],
                      has_new_statuses: false,
                    }}
                    token={feed.token}
                    thumbnail
                    onPress={() =>
                      afterManage(() => {
                        open(
                          { user, statuses: [status], has_new_statuses: false },
                          true,
                        );
                      })
                    }
                  />
                  <View style={{ flex: 1, gap: 5 }}>
                    <Text style={w.text}>
                      {status.caption ||
                        status.categories.map((c) => c.name).join(" · ") ||
                        "Статус"}
                    </Text>
                    <Text style={w.muted}>
                      {visibilityLabels[status.visibility || "public"]}
                    </Text>
                    <Text style={[w.muted, { fontSize: 12 }]}>
                      {status.views_count || 0} просмотров ·{" "}
                      {ago(status.created_at)}
                    </Text>
                  </View>
                </View>
                <View style={[w.row, { justifyContent: "space-between" }]}>
                  <Pressable
                    onPress={() => afterManage(() => setEditing(status))}
                  >
                    <Text style={{ color: wa.green }}>Изменить видимость</Text>
                  </Pressable>
                  <Pressable onPress={() => remove(status)}>
                    <Text style={{ color: wa.danger }}>Удалить</Text>
                  </Pressable>
                </View>
              </View>
            )}
          />
        </View>
      </Modal>
    </View>
  );
}

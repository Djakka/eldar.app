import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Alert,
  Keyboard,
  FlatList,
  Modal,
  Platform,
  Pressable,
  Text,
  TouchableOpacity,
  View,
  type ViewToken,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Image } from "expo-image";
import { BASE_URL } from "../config/api";
import { errorMessage, groupAPI, messageAPI } from "../services/api";
import type {
  ChatMediaDraft,
  ChatMessage,
  GroupConversation,
} from "../services/types";
import { mediaLabels, mergeChatMessages } from "../services/chatMedia";
import { createClientId } from "../services/clientId";
import { Avatar, useSocialTheme } from "./social-ui";
import ChatComposer from "./ChatComposer";
import ChatMediaViewer, { type MediaView } from "./ChatMediaViewer";
import BackButton from "./BackButton";
import KeyboardScreen from "./KeyboardScreen";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { openLocation, validCoordinates } from "../services/location";
import { InlineVideoMessage, InlineVoiceMessage } from "./ChatInlineMedia";
import MessageReceipt from "./MessageReceipt";
import useChatPlayback, { type ChatPlayback } from "../hooks/useChatPlayback";
export default function ChatScreen({
  chatId,
  name,
  isGroup = false,
}: {
  chatId: number;
  name?: string;
  isGroup?: boolean;
}) {
  const { palette, ui } = useSocialTheme();
  const insets = useSafeAreaInsets();
  const playback = useChatPlayback();
  const [mediaBlocked, setMediaBlocked] = useState(false);
  const [visibleMessages, setVisibleMessages] = useState<Set<number>>(
    new Set(),
  );
  const viewabilityConfig = useRef({
    viewAreaCoveragePercentThreshold: 5,
    minimumViewTime: 150,
  }).current;
  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ViewToken<ChatMessage>[] }) => {
      setVisibleMessages(new Set(viewableItems.map((item) => item.item.id)));
    },
  ).current;
  const onMediaBusyChange = useCallback(
    (busy: boolean) => {
      setMediaBlocked(busy);
      if (busy) playback.stop();
    },
    [playback.stop],
  );

  const chatAPI = isGroup ? groupAPI : messageAPI;
  const [group, setGroup] = useState<GroupConversation | null>(null);
  const [showMembers, setShowMembers] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<ChatMediaDraft | null>(null);
  const [viewing, setViewing] = useState<MediaView | null>(null);
  const openMedia = useCallback(
    (media: MediaView) => {
      playback.stop();
      Keyboard.dismiss();
      setViewing(media);
    },
    [playback.stop],
  );
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [older, setOlder] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState("");
  const [sendError, setSendError] = useState("");
  const latest = useRef(0);
  const generation = useRef(0);
  const oldestLoaded = useRef(0);
  const active = useRef(false);
  const inFlight = useRef(false);
  const sendLock = useRef(false);
  const olderLock = useRef(false);
  const pending = useRef<{
    text: string;
    draft: ChatMediaDraft | null;
    id: string;
  } | null>(null);
  const list = useRef<FlatList<ChatMessage>>(null);
  useEffect(() => {
    if (Platform.OS === "web" && draft?.uri.startsWith("blob:")) {
      const uri = draft.uri;
      return () => URL.revokeObjectURL(uri);
    }
  }, [draft]);
  useFocusEffect(
    useCallback(() => {
      if (!isGroup) return;
      let active = true;
      setGroup(null);
      void groupAPI.get(chatId).then(
        (response) => {
          if (active) setGroup(response.data);
        },
        (error) => {
          if (active) setError(errorMessage(error));
        },
      );
      return () => {
        active = false;
      };
    }, [chatId, isGroup]),
  );
  const merge = useCallback((items: ChatMessage[], readIds: number[]) => {
    if (items.length)
      oldestLoaded.current = Math.min(
        oldestLoaded.current || Infinity,
        ...items.map((m) => m.id),
      );
    setMessages((previous) => mergeChatMessages(previous, items, readIds));
  }, []);
  useFocusEffect(
    useCallback(() => {
      generation.current++;
      active.current = true;
      setSending(false);
      setOlder(false);
      latest.current = 0;
      oldestLoaded.current = 0;
      setMessages([]);
      setLoading(true);
      let cancelled = false;
      void AsyncStorage.getItem("auth_token")
        .then((value) => {
          if (!cancelled) setToken(value || "");
        })
        .catch(() => {});
      const load = async () => {
        if (inFlight.current || cancelled || AppState.currentState !== "active")
          return;
        inFlight.current = true;
        try {
          let more = true;
          while (more && !cancelled) {
            const initial = latest.current === 0;
            const r = await chatAPI.getMessages(
              chatId,
              initial
                ? undefined
                : {
                    after_id: latest.current,
                    receipt_after_id: oldestLoaded.current,
                  },
            );
            if (cancelled) return;
            merge(r.data.messages, r.data.read_message_ids);
            if (initial) setHasMore(r.data.has_more);
            latest.current = Math.max(
              latest.current,
              ...r.data.messages.map((m) => m.id),
            );
            more = !initial && r.data.has_more;
          }
          if (!cancelled) setError("");
        } catch (e) {
          if (!cancelled) setError(errorMessage(e));
        } finally {
          inFlight.current = false;
          if (!cancelled) setLoading(false);
        }
      };
      void load();
      const t = setInterval(load, 2500);
      const sub = AppState.addEventListener("change", (s) => {
        if (s === "active") void load();
      });
      return () => {
        cancelled = true;
        active.current = false;
        setViewing(null);
        generation.current++;
        clearInterval(t);
        sub.remove();
      };
    }, [chatId, chatAPI, merge]),
  );
  const loadOlder = async () => {
    if (!hasMore || olderLock.current || !messages.length) return;
    const started = generation.current;
    olderLock.current = true;
    setOlder(true);
    try {
      const r = await chatAPI.getMessages(chatId, {
        before_id: messages[messages.length - 1].id,
      });
      if (active.current && generation.current === started) {
        merge(r.data.messages, r.data.read_message_ids);
        setHasMore(r.data.has_more);
      }
    } catch (e) {
      if (active.current && generation.current === started)
        setError(errorMessage(e));
    } finally {
      olderLock.current = false;
      if (active.current && generation.current === started) setOlder(false);
    }
  };
  const send = async () => {
    const body = text.trim();
    if ((!body && !draft) || sendLock.current) return;
    playback.stop();
    const started = generation.current;
    sendLock.current = true;
    setSending(true);
    setSendError("");
    if (pending.current?.text !== body || pending.current.draft !== draft)
      pending.current = { text: body, draft, id: createClientId() };
    try {
      const r = await chatAPI.send(chatId, body, pending.current.id, draft);
      if (active.current && generation.current === started) {
        merge([r.data], []);
        setText("");
        setDraft(null);
        pending.current = null;
        list.current?.scrollToOffset({ offset: 0, animated: true });
      }
    } catch (e) {
      if (active.current && generation.current === started)
        setSendError(
          errorMessage(e, "Не удалось отправить. Повторите отправку."),
        );
    } finally {
      sendLock.current = false;
      if (active.current && generation.current === started) setSending(false);
    }
  };
  const deleteConversation = () =>
    Alert.alert(
      "Удалить переписку?",
      "Переписка будет удалена у вас. У собеседника сообщения останутся.",
      [
        { text: "Отмена", style: "cancel" },
        {
          text: "Удалить",
          style: "destructive",
          onPress: () => {
            void (async () => {
              try {
                Keyboard.dismiss();
                await messageAPI.deleteConversation(chatId);
                pending.current = null;
                router.canGoBack() ? router.back() : router.replace("/");
              } catch (error) {
                setError(errorMessage(error, "Не удалось удалить переписку."));
              }
            })();
          },
        },
      ],
    );
  return (
    <KeyboardScreen style={ui.screen}>
      <View style={[ui.header, ui.row, { paddingTop: insets.top + 8 }]}>
        <BackButton />
        <TouchableOpacity
          style={{ flex: 1 }}
          onPress={() => {
            if (isGroup) setShowMembers(true);
            else
              router.push({
                pathname: "/profile/[userId]",
                params: { userId: chatId },
              });
          }}
        >
          <Text numberOfLines={1} style={[ui.title, { fontSize: 19 }]}>
            {group?.name || name || (isGroup ? "Группа" : "Чат")}
          </Text>
          <Text style={ui.muted}>
            {isGroup
              ? `Участники${group ? " · " + group.members.length : ""}`
              : "Открыть профиль"}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Действия с чатом"
          hitSlop={8}
          style={{
            minWidth: 48,
            minHeight: 48,
            alignItems: "center",
            justifyContent: "center",
          }}
          onPress={() =>
            Alert.alert("Чат", undefined, [
              {
                text: "Друзья и контакты",
                onPress: () => router.push("/contacts"),
              },
              ...(!isGroup
                ? [
                    {
                      text: "Удалить переписку",
                      style: "destructive" as const,
                      onPress: deleteConversation,
                    },
                  ]
                : []),
              { text: "Отмена", style: "cancel" },
            ])
          }
        >
          <Ionicons
            name="ellipsis-horizontal"
            size={26}
            color={palette.green}
          />
        </TouchableOpacity>
      </View>
      {!!error && <Text style={ui.error}>{error}</Text>}
      {loading ? (
        <ActivityIndicator style={{ flex: 1 }} color={palette.green} />
      ) : (
        <FlatList
          ref={list}
          inverted
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={
            Platform.OS === "ios" ? "interactive" : "on-drag"
          }
          data={messages}
          extraData={{
            token,
            visibleMessages,
            activeMedia: playback.activeId,
            mediaBlocked,
          }}
          viewabilityConfig={viewabilityConfig}
          onViewableItemsChanged={onViewableItemsChanged}
          keyExtractor={(m) => String(m.id)}
          contentContainerStyle={{ padding: 16, flexGrow: 1 }}
          onEndReached={() => void loadOlder()}
          onEndReachedThreshold={0.3}
          ListFooterComponent={
            older ? <ActivityIndicator color={palette.green} /> : null
          }
          ListEmptyComponent={
            <Text style={[ui.empty, { transform: [{ scaleY: -1 }] }]}>
              Напишите первое сообщение
            </Text>
          }
          renderItem={({ item: m }) => (
            <View
              style={{
                alignItems: m.is_mine ? "flex-end" : "flex-start",
                marginVertical: 5,
              }}
            >
              <View
                style={{
                  maxWidth: "85%",
                  backgroundColor: m.is_mine ? palette.outgoing : palette.panel,
                  padding: 12,
                  borderRadius: 13,
                }}
              >
                {isGroup && !m.is_mine && m.sender && (
                  <Text
                    style={{
                      color: palette.green,
                      fontWeight: "600",
                      marginBottom: 5,
                    }}
                  >
                    {m.sender.name}
                  </Text>
                )}
                {m.attachment && (
                  <MessageAttachment
                    messageId={m.id}
                    attachment={m.attachment}
                    token={token}
                    onOpen={openMedia}
                    visible={visibleMessages.has(m.id)}
                    playback={playback}
                    disabled={mediaBlocked}
                  />
                )}
                {!!m.text && (
                  <Text
                    selectable
                    onPress={() => {
                      const match = m.text.match(
                        /https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=(-?[\d.]+),(-?[\d.]+)/,
                      );
                      const coordinates = match
                        ? validCoordinates(match[1], match[2])
                        : null;
                      if (coordinates)
                        void openLocation(coordinates).catch(() =>
                          setError("Не удалось открыть карту."),
                        );
                    }}
                    style={[
                      ui.text,
                      m.is_mine && { color: palette.outgoingText },
                      m.attachment && { marginTop: 6 },
                    ]}
                  >
                    {m.text}
                  </Text>
                )}
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "flex-end",
                    gap: 5,
                    marginTop: 5,
                  }}
                >
                  <Text
                    style={[ui.muted, { fontSize: 11, textAlign: "right" }]}
                  >
                    {new Date(m.created_at).toLocaleTimeString("ru-RU", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </Text>
                  {m.is_mine && (
                    <MessageReceipt readAt={m.read_at} messageId={m.id} />
                  )}
                </View>
              </View>
            </View>
          )}
        />
      )}
      {!!sendError && <Text style={ui.error}>{sendError}</Text>}
      <ChatComposer
        text={text}
        onText={setText}
        draft={draft}
        onDraft={setDraft}
        sending={sending}
        onSend={() => void send()}
        onPreview={openMedia}
        onMediaBusyChange={onMediaBusyChange}
        playback={playback}
      />
      {viewing && (
        <ChatMediaViewer media={viewing} onClose={() => setViewing(null)} />
      )}
      <Modal
        visible={showMembers}
        animationType="slide"
        onRequestClose={() => setShowMembers(false)}
      >
        <View style={ui.screen}>
          <View style={[ui.header, ui.row]}>
            <BackButton
              onPress={() => setShowMembers(false)}
              label="Закрыть участников"
            />
            <Text style={[ui.title, { flex: 1 }]}>Участники группы</Text>
          </View>
          {!group ? (
            <Text style={ui.empty}>
              Не удалось загрузить участников. Откройте чат ещё раз.
            </Text>
          ) : (
            <FlatList
              data={group.members}
              keyExtractor={(member) => String(member.id)}
              renderItem={({ item: member }) => (
                <View style={[ui.row, { padding: 16 }]}>
                  <Avatar person={member} />
                  <View style={{ flex: 1 }}>
                    <Text style={ui.text}>{member.name}</Text>
                    {member.id === group.creator_id && (
                      <Text style={ui.muted}>Создатель группы</Text>
                    )}
                  </View>
                </View>
              )}
            />
          )}
        </View>
      </Modal>
    </KeyboardScreen>
  );
}

function MessageAttachment({
  messageId,
  attachment,
  token,
  onOpen,
  visible,
  playback,
  disabled,
}: {
  messageId: number;
  attachment: NonNullable<ChatMessage["attachment"]>;
  token: string;
  onOpen: (media: MediaView) => void;
  visible: boolean;
  playback: ChatPlayback;
  disabled: boolean;
}) {
  const { palette, ui } = useSocialTheme();
  const [imageFailed, setImageFailed] = useState(false);
  const { type, url, duration_ms } = attachment;
  if (type === "voice")
    return (
      <InlineVoiceMessage
        messageId={messageId}
        attachment={attachment}
        token={token}
        playback={playback}
        disabled={disabled}
      />
    );
  if (type === "video")
    return (
      <InlineVideoMessage
        messageId={messageId}
        attachment={attachment}
        token={token}
        playback={playback}
        disabled={disabled}
        visible={visible}
      />
    );
  const label = mediaLabels[type];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Открыть: ${label}`}
      onPress={() => onOpen({ type, uri: url, duration_ms, remote: true })}
    >
      {type === "image" && token && !imageFailed && Platform.OS !== "web" ? (
        <Image
          source={{
            uri: BASE_URL + url,
            headers: { Authorization: "Bearer " + token },
          }}
          style={{ width: 208, height: 150, borderRadius: 9 }}
          contentFit="cover"
          cachePolicy="none"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <View
          style={[
            ui.row,
            { borderRadius: 9, padding: 8, backgroundColor: palette.panel },
          ]}
        >
          <Ionicons name="image-outline" color={palette.green} size={28} />
          <View style={{ flexShrink: 1 }}>
            <Text style={ui.text}>{label}</Text>
          </View>
        </View>
      )}
    </Pressable>
  );
}

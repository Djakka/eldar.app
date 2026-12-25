import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Alert,
  Modal,
  PanResponder,
  Pressable,
  Text,
  View,
  type DimensionValue,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useEventListener } from "expo";
import { useVideoPlayer, VideoView } from "expo-video";
import Ionicons from "@expo/vector-icons/Ionicons";
import StatusMediaImage from "./StatusMediaImage";
import { errorMessage, mediaUrl, statusAPI } from "../services/api";
import type { StatusGroup } from "../services/types";
import { StatusAvatar, ago, useWhatsAppTheme } from "./whatsapp-ui";
function VideoStatus({
  uri,
  token,
  paused,
  onEnd,
  onReady,
  onProgress,
  onError,
}: {
  uri: string;
  token: string;
  paused: boolean;
  onEnd: () => void;
  onReady: () => void;
  onProgress: (progress: number) => void;
  onError: () => void;
}) {
  const source = useMemo(
    () => ({
      uri: mediaUrl(uri),
      headers: { Authorization: "Bearer " + token, Accept: "application/json" },
      useCaching: false,
    }),
    [uri, token],
  );
  const player = useVideoPlayer(source, (p) => {
    p.loop = false;
    p.timeUpdateEventInterval = 0.1;
  });
  useEffect(() => {
    if (paused) player.pause();
    else player.play();
  }, [player, paused]);
  useEventListener(player, "playToEnd", onEnd);
  useEventListener(player, "statusChange", (event) => {
    if (event.status === "readyToPlay") onReady();
    if (event.status === "error") onError();
  });
  useEventListener(player, "timeUpdate", (event) => {
    if (player.duration > 0)
      onProgress(Math.min(1, event.currentTime / player.duration));
  });
  return (
    <VideoView
      style={{ flex: 1 }}
      player={player}
      nativeControls={false}
      contentFit="contain"
    />
  );
}
export default function StatusViewer({
  group,
  token,
  mine,
  onClose,
  onViewed,
  onDeleted,
}: {
  group: StatusGroup | null;
  token: string;
  mine: boolean;
  onClose: () => void;
  onViewed?: (id: number) => void;
  onDeleted?: (id: number) => void;
}) {
  const { wa, w } = useWhatsAppTheme();

  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [playback, setPlayback] = useState<{
    id: number | null;
    value: number;
  }>({ id: null, value: 0 });
  const [held, setHeld] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [foreground, setForeground] = useState(
    AppState.currentState === "active",
  );
  const pressedAt = useRef(0);
  useEffect(() => {
    setIndex(0);
  }, [group]);
  const current = group?.statuses[index];
  const progress = playback.id === current?.id ? playback.value : 0;
  const setProgress = useCallback(
    (value: number | ((previous: number) => number)) => {
      const id = current?.id ?? null;
      setPlayback((previous) => ({
        id,
        value:
          typeof value === "function"
            ? value(previous.id === id ? previous.value : 0)
            : value,
      }));
    },
    [current?.id],
  );
  useEffect(() => {
    setError("");
    setReady(false);
    setProgress(0);
    setHeld(false);
  }, [current?.id]);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      setForeground(state === "active");
      if (state !== "active") setHeld(false);
    });
    return () => subscription.remove();
  }, []);
  const next = useCallback(() => {
    if (!group) return;
    if (index + 1 < group.statuses.length) setIndex((value) => value + 1);
    else onClose();
  }, [group, index, onClose]);
  const prev = useCallback(() => {
    if (index > 0) setIndex((value) => value - 1);
    else setProgress(0);
  }, [index, setProgress]);
  const swipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, gesture) =>
          Math.abs(gesture.dx) > 22 || Math.abs(gesture.dy) > 22,
        onPanResponderGrant: () => setHeld(true),
        onPanResponderRelease: (_, gesture) => {
          setHeld(false);
          if (
            Math.abs(gesture.dy) > 80 &&
            Math.abs(gesture.dy) > Math.abs(gesture.dx)
          )
            onClose();
          else if (gesture.dx < -65) next();
          else if (gesture.dx > 65) {
            if (index === 0) onClose();
            else prev();
          }
        },
        onPanResponderTerminate: () => setHeld(false),
      }),
    [next, prev, onClose, index],
  );
  const remove = () => {
    if (!current || deleting) return;
    setConfirming(true);
    Alert.alert(
      "Удалить статус?",
      "Фото или видео будет удалено.",
      [
        {
          text: "Отмена",
          style: "cancel",
          onPress: () => setConfirming(false),
        },
        {
          text: "Удалить",
          style: "destructive",
          onPress: () => {
            void (async () => {
              setDeleting(true);
              try {
                await statusAPI.delete(current.id);
                onDeleted?.(current.id);
                onClose();
              } catch (error) {
                setError(errorMessage(error, "Не удалось удалить статус."));
              } finally {
                setDeleting(false);
                setConfirming(false);
              }
            })();
          },
        },
      ],
      { cancelable: true, onDismiss: () => setConfirming(false) },
    );
  };
  useEffect(() => {
    if (!current || mine || !ready) return;
    let active = true;
    statusAPI
      .markAsViewed(current.id)
      .then(() => {
        if (active) onViewed?.(current.id);
      })
      .catch(() => {
        if (active) setError("Статус больше недоступен.");
      });
    return () => {
      active = false;
    };
  }, [current?.id, mine, ready, onViewed]);
  useEffect(() => {
    if (
      !current ||
      current.type === "video" ||
      !ready ||
      held ||
      confirming ||
      deleting ||
      !foreground ||
      error
    )
      return;
    const timer = setInterval(
      () =>
        setProgress((value) =>
          Math.min(
            1,
            value + 0.1 / Math.max(3, Math.min(30, current.duration || 8)),
          ),
        ),
      100,
    );
    return () => clearInterval(timer);
  }, [
    current?.id,
    current?.type,
    ready,
    held,
    confirming,
    deleting,
    foreground,
    error,
  ]);
  useEffect(() => {
    if (progress >= 1 && current?.type !== "video") next();
  }, [progress, current?.type, next]);
  const readyMedia = useCallback(() => setReady(true), []);
  const mediaError = useCallback(
    () => setError("Не удалось загрузить статус. Проверьте соединение."),
    [],
  );
  return (
    <Modal
      visible={!!group}
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <View style={{ flex: 1, backgroundColor: wa.bg }}>
        {group && current && (
          <>
            <View
              style={{
                paddingTop: insets.top + 10,
                paddingHorizontal: 10,
                gap: 13,
                paddingBottom: 10,
                zIndex: 2,
                backgroundColor: "rgba(0,0,0,0.35)",
              }}
            >
              <View style={[w.row, { gap: 4 }]}>
                {group.statuses.map((status, position) => (
                  <View
                    key={status.id}
                    style={{
                      height: 2.5,
                      backgroundColor: wa.viewed,
                      flex: 1,
                      borderRadius: 2,
                      overflow: "hidden",
                    }}
                  >
                    <View
                      style={{
                        height: "100%",
                        width: (position < index
                          ? "100%"
                          : position === index
                            ? progress * 100 + "%"
                            : "0%") as DimensionValue,
                        backgroundColor: "#fff",
                      }}
                    />
                  </View>
                ))}
              </View>
              <View style={[w.row, { paddingHorizontal: 4, gap: 11 }]}>
                <StatusAvatar person={group.user} size={40} onPress={onClose} />
                <View style={{ flex: 1, gap: 3 }}>
                  <Text
                    style={{ color: "#fff", fontWeight: "600", fontSize: 16 }}
                  >
                    {mine ? "Мой статус" : group.user.name}
                  </Text>
                  <Text style={{ color: "#dde6ec", fontSize: 12 }}>
                    {ago(current.created_at)}
                  </Text>
                </View>
                {mine && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Удалить текущий статус"
                    testID="delete-status"
                    disabled={deleting}
                    onPress={remove}
                    style={{
                      width: 48,
                      height: 48,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {deleting ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <Ionicons name="trash-outline" size={26} color="#fff" />
                    )}
                  </Pressable>
                )}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Закрыть статус"
                  onPress={onClose}
                  hitSlop={14}
                  style={{
                    width: 48,
                    height: 48,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons name="close" color="#fff" size={30} />
                </Pressable>
              </View>
            </View>
            {!!error && (
              <Text
                accessibilityRole="alert"
                style={[
                  w.error,
                  {
                    position: "absolute",
                    top: insets.top + 105,
                    left: 0,
                    right: 0,
                    zIndex: 4,
                  },
                ]}
              >
                {error}
              </Text>
            )}
            <View
              {...swipe.panHandlers}
              style={{
                position: "absolute",
                inset: 0,
                justifyContent: "center",
              }}
            >
              {current.type === "video" ? (
                token ? (
                  <VideoStatus
                    key={current.id}
                    uri={current.media_url}
                    token={token}
                    paused={held || confirming || deleting || !foreground}
                    onEnd={next}
                    onReady={readyMedia}
                    onProgress={setProgress}
                    onError={mediaError}
                  />
                ) : (
                  <ActivityIndicator color={wa.text} />
                )
              ) : (
                <StatusMediaImage
                  key={current.id}
                  uri={current.media_url}
                  token={token}
                  style={{ flex: 1, width: "100%" }}
                  contentFit="cover"
                  onLoad={readyMedia}
                  onError={mediaError}
                />
              )}
              {!ready && !error && (
                <ActivityIndicator
                  style={{
                    position: "absolute",
                    top: "50%",
                    alignSelf: "center",
                  }}
                  color={wa.text}
                />
              )}
              <View
                style={{ position: "absolute", inset: 0, flexDirection: "row" }}
              >
                {["previous", "next"].map((direction, position) => (
                  <Pressable
                    key={direction}
                    accessibilityRole="button"
                    accessibilityLabel={
                      position ? "Следующий статус" : "Предыдущий статус"
                    }
                    style={{ flex: position ? 2 : 1 }}
                    onPressIn={() => {
                      pressedAt.current = Date.now();
                      setHeld(true);
                    }}
                    onPressOut={() => setHeld(false)}
                    onPress={() => {
                      if (Date.now() - pressedAt.current < 250) {
                        if (position) next();
                        else prev();
                      }
                    }}
                  />
                ))}
              </View>
            </View>
            <View
              style={{
                paddingHorizontal: 24,
                position: "absolute",
                left: 0,
                right: 0,
                bottom: 0,
                zIndex: 2,
                backgroundColor: "rgba(0,0,0,0.35)",
                paddingTop: 12,
                paddingBottom: Math.max(20, insets.bottom + 10),
                gap: 10,
                alignItems: "center",
              }}
            >
              {!!current.caption && (
                <Text
                  style={{
                    color: "#fff",
                    fontSize: 17,
                    lineHeight: 24,
                    textAlign: "center",
                  }}
                >
                  {current.caption}
                </Text>
              )}
              {current.categories.length > 0 && (
                <Text style={{ color: "#dde6ec", fontSize: 12 }}>
                  {current.categories.map((c) => c.name).join(" · ")}
                </Text>
              )}
              {mine && (
                <View style={[w.row, { gap: 6 }]}>
                  <Ionicons name="eye-outline" size={17} color={wa.muted} />
                  <Text style={{ color: wa.muted, fontSize: 13 }}>
                    {current.views_count || 0}
                  </Text>
                </View>
              )}
            </View>
          </>
        )}
      </View>
    </Modal>
  );
}

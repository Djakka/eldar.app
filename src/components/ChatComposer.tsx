import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as ImagePicker from "expo-image-picker";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import { audioTime, mediaLabels } from "../services/chatMedia";
import type { ChatMediaDraft } from "../services/types";
import { useSocialTheme } from "./social-ui";
import { chooseLibrary, preparePickedAsset } from "../services/mediaUpload";
import { currentCoordinates, mapUrl } from "../services/location";
import { errorMessage } from "../services/api";
import useKeyboardVisible from "../hooks/useKeyboardVisible";
import { InlineVideoMessage, InlineVoiceMessage } from "./ChatInlineMedia";
import type { ChatPlayback } from "../hooks/useChatPlayback";

const mediaChoices = [
  { key: "location", icon: "location-outline", label: "Геолокация" },
  { key: "photo", icon: "camera-outline", label: "Снять фото" },
  { key: "video", icon: "videocam-outline", label: "Снять видео" },
  {
    key: "library",
    icon: "images-outline",
    label: "Фото или видео из галереи",
  },
] as const;

export default function ChatComposer({
  text,
  onText,
  draft,
  onDraft,
  sending,
  onSend,
  onPreview,
  onMediaBusyChange,
  playback,
}: {
  text: string;
  onText: (text: string) => void;
  draft: ChatMediaDraft | null;
  onDraft: (draft: ChatMediaDraft | null) => void;
  sending: boolean;
  onSend: () => void;
  onPreview: (draft: ChatMediaDraft) => void;
  onMediaBusyChange?: (busy: boolean) => void;
  playback: ChatPlayback;
}) {
  const { palette, ui } = useSocialTheme();
  const insets = useSafeAreaInsets();
  const keyboardVisible = useKeyboardVisible();
  const pendingPick = useRef<(typeof mediaChoices)[number]["key"] | null>(null);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recording = useAudioRecorderState(recorder, 200);
  const [menu, setMenu] = useState(false);
  const [busy, setBusy] = useState(false);
  const [voice, setVoice] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    onMediaBusyChange?.(busy || voice);
    return () => onMediaBusyChange?.(false);
  }, [busy, voice, onMediaBusyChange]);
  const focus = useRef(0);
  const working = useRef(false);
  const startedAt = useRef<number | null>(null);

  const finishVoice = useCallback(
    async (keep: boolean) => {
      if (startedAt.current === null || working.current) return;
      const started = startedAt.current;
      const version = focus.current;
      startedAt.current = null;
      working.current = true;
      setBusy(true);
      try {
        const elapsed =
          recorder.getStatus().durationMillis || Date.now() - started;
        await recorder.stop();
        const uri = recorder.uri;
        if (!keep || focus.current !== version) {
          if (Platform.OS === "web" && uri) URL.revokeObjectURL(uri);
          return;
        }
        if (!uri || elapsed < 500) {
          if (Platform.OS === "web" && uri) URL.revokeObjectURL(uri);
          setError("Запись слишком короткая.");
          return;
        }
        const file =
          Platform.OS === "web" ? await (await fetch(uri)).blob() : undefined;
        if (focus.current !== version) {
          if (file) URL.revokeObjectURL(uri);
          return;
        }
        const mime = file?.type || "audio/mp4";
        const extension = mime.includes("webm")
          ? "webm"
          : mime.includes("ogg")
            ? "ogg"
            : "m4a";
        onDraft({
          type: "voice",
          uri,
          name: `voice.${extension}`,
          mime,
          file,
          duration_ms: Math.round(elapsed),
        });
      } catch {
        if (focus.current === version)
          setError("Не удалось сохранить запись. Попробуйте ещё раз.");
      } finally {
        if (Platform.OS !== "web")
          await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
        working.current = false;
        setVoice(false);
        setBusy(false);
      }
    },
    [onDraft, recorder],
  );

  useFocusEffect(
    useCallback(() => {
      focus.current++;
      return () => {
        focus.current++;
        setMenu(false);
        pendingPick.current = null;
        Keyboard.dismiss();
        if (startedAt.current !== null) void finishVoice(false);
      };
    }, [finishVoice]),
  );

  useEffect(() => {
    if (!voice) return;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "background") void finishVoice(true);
    });
    return () => {
      subscription.remove();
    };
  }, [finishVoice, voice]);

  const startVoice = async () => {
    if (working.current) return;
    const version = focus.current;
    working.current = true;
    setBusy(true);
    setError("");
    Keyboard.dismiss();
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (focus.current !== version) return;
      if (!permission.granted) {
        setError("Разрешите доступ к микрофону, чтобы записать голосовое.");
        return;
      }
      if (Platform.OS !== "web")
        await setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
        });
      await recorder.prepareToRecordAsync();
      if (focus.current !== version) {
        await recorder.stop().catch(() => {});
        return;
      }
      recorder.record();
      startedAt.current = Date.now();
      setVoice(true);
    } catch {
      if (focus.current === version) setError("Не удалось включить микрофон.");
    } finally {
      if (startedAt.current === null && Platform.OS !== "web")
        await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
      working.current = false;
      setBusy(false);
    }
  };

  const pick = async (choice: (typeof mediaChoices)[number]["key"]) => {
    if (working.current) return;
    const version = focus.current;
    working.current = true;
    setBusy(true);
    setError("");
    try {
      if (choice === "location") {
        const coordinates = await currentCoordinates();
        if (focus.current === version)
          onText(
            [text.trim(), "Моя геолокация", mapUrl(coordinates)]
              .filter(Boolean)
              .join("\n"),
          );
        return;
      }
      if (choice !== "library" && Platform.OS !== "web") {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (focus.current !== version) return;
        if (!permission.granted) {
          setError("Разрешите доступ к камере, чтобы снять фото или видео.");
          return;
        }
      }
      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes:
          choice === "library"
            ? ["images", "videos"]
            : choice === "photo"
              ? ["images"]
              : ["videos"],
        quality: 0.8,
        allowsEditing: false,
        videoExportPreset: ImagePicker.VideoExportPreset.MediumQuality,
      };
      const result =
        choice === "library"
          ? await chooseLibrary(options)
          : await ImagePicker.launchCameraAsync(options);
      if (result.canceled || focus.current !== version) return;
      const asset = await preparePickedAsset(result.assets[0]);
      if (focus.current !== version) return;
      const type =
        asset.type === "video" || asset.mimeType?.startsWith("video/")
          ? "video"
          : "image";
      const limit = 50;
      if ((asset.fileSize ?? asset.file?.size ?? 0) > limit * 1024 * 1024) {
        setError(`${mediaLabels[type]} слишком большое. Максимум ${limit} МБ.`);
        return;
      }
      onDraft({
        type,
        uri: asset.uri,
        file: asset.file,
        name: asset.fileName || (type === "video" ? "video.mp4" : "photo.jpg"),
        mime: asset.mimeType || (type === "video" ? "video/mp4" : "image/jpeg"),
        duration_ms: asset.duration ? Math.round(asset.duration) : undefined,
      });
    } catch (error) {
      if (focus.current === version)
        setError(
          errorMessage(
            error,
            "Не удалось открыть камеру или галерею. Проверьте разрешения в настройках телефона.",
          ),
        );
    } finally {
      working.current = false;
      setBusy(false);
    }
  };

  const runPendingPick = () => {
    const choice = pendingPick.current;
    pendingPick.current = null;
    if (choice) void pick(choice);
  };
  const chooseAttachment = (choice: (typeof mediaChoices)[number]["key"]) => {
    if (working.current) return;
    Keyboard.dismiss();
    pendingPick.current = choice;
    setMenu(false);
    if (Platform.OS !== "ios") requestAnimationFrame(runPendingPick);
  };

  return (
    <View
      style={{
        backgroundColor: palette.panel,
        padding: 12,
        paddingBottom: keyboardVisible ? 12 : Math.max(12, insets.bottom),
        gap: 8,
      }}
    >
      {!!error && <Text style={ui.error}>{error}</Text>}
      {voice ? (
        <View style={ui.row}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Отменить запись"
            disabled={busy}
            onPress={() => void finishVoice(false)}
            style={ui.chip}
          >
            <Ionicons name="trash-outline" size={22} color={palette.danger} />
          </Pressable>
          <Text style={[ui.text, { flex: 1 }]}>
            Запись · {audioTime(recording.durationMillis)}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Остановить запись"
            disabled={busy}
            onPress={() => void finishVoice(true)}
            style={ui.button}
          >
            <Ionicons name="stop" size={22} color={palette.onAccent} />
          </Pressable>
        </View>
      ) : (
        <>
          {draft && (
            <View
              style={[
                ui.row,
                {
                  backgroundColor: palette.field,
                  borderRadius: 12,
                  padding: 10,
                },
              ]}
            >
              {draft.type === "voice" ? (
                <View style={{ flex: 1 }}>
                  <InlineVoiceMessage
                    key={draft.uri}
                    messageId={0}
                    attachment={{
                      type: "voice",
                      url: draft.uri,
                      duration_ms: draft.duration_ms || null,
                    }}
                    remote={false}
                    token=""
                    playback={playback}
                    disabled={sending || busy}
                  />
                </View>
              ) : draft.type === "video" ? (
                <View style={{ flex: 1 }}>
                  <InlineVideoMessage
                    key={draft.uri}
                    messageId={0}
                    attachment={{
                      type: "video",
                      url: draft.uri,
                      duration_ms: draft.duration_ms || null,
                    }}
                    remote={false}
                    token=""
                    playback={playback}
                    visible
                    disabled={sending || busy}
                  />
                </View>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Предпросмотр вложения"
                  onPress={() => onPreview(draft)}
                  style={{ flex: 1 }}
                >
                  <Text numberOfLines={1} style={ui.text}>
                    {mediaLabels[draft.type]}
                    {draft.duration_ms
                      ? ` · ${audioTime(draft.duration_ms)}`
                      : ""}
                  </Text>
                  <Text style={ui.muted}>Предпросмотр</Text>
                </Pressable>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Убрать вложение"
                disabled={sending}
                onPress={() => onDraft(null)}
                hitSlop={6}
              >
                <Ionicons
                  name="close-circle-outline"
                  size={25}
                  color={palette.muted}
                />
              </Pressable>
            </View>
          )}
          <View style={ui.row}>
            {keyboardVisible && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Скрыть клавиатуру"
                onPress={Keyboard.dismiss}
                hitSlop={6}
                style={{ paddingVertical: 10 }}
              >
                <Ionicons name="chevron-down" size={24} color={palette.green} />
              </Pressable>
            )}
            {!draft && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Добавить"
                disabled={busy || sending}
                hitSlop={4}
                style={{
                  width: 40,
                  height: 44,
                  alignItems: "center",
                  justifyContent: "center",
                }}
                onPress={() => {
                  Keyboard.dismiss();
                  setMenu(true);
                }}
              >
                <Ionicons name="add" size={30} color={palette.green} />
              </Pressable>
            )}
            <TextInput
              placeholder={draft ? "Подпись" : "Сообщение"}
              placeholderTextColor={palette.muted}
              style={[ui.input, { flex: 1, maxHeight: 120 }]}
              value={text}
              onChangeText={onText}
              editable={!sending && !busy}
              multiline
              maxLength={5000}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                draft || text.trim() ? "Отправить" : "Записать голосовое"
              }
              disabled={busy || sending}
              onPress={draft || text.trim() ? onSend : () => void startVoice()}
              style={ui.button}
            >
              {busy || sending ? (
                <ActivityIndicator color={palette.onAccent} />
              ) : (
                <Ionicons
                  name={draft || text.trim() ? "send" : "mic"}
                  size={21}
                  color={palette.onAccent}
                />
              )}
            </Pressable>
          </View>
        </>
      )}
      <Modal
        visible={menu}
        transparent
        animationType="fade"
        onRequestClose={() => setMenu(false)}
        onDismiss={runPendingPick}
      >
        <View
          style={{
            flex: 1,
            justifyContent: "flex-end",
            backgroundColor: "#0007",
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Закрыть меню вложений"
            style={{ flex: 1 }}
            onPress={() => setMenu(false)}
          />
          <View
            style={{
              backgroundColor: palette.panel,
              borderTopLeftRadius: 22,
              borderTopRightRadius: 22,
              padding: 12,
              paddingBottom: Math.max(12, insets.bottom),
            }}
          >
            {mediaChoices.map((choice) => (
              <Pressable
                key={choice.key}
                accessibilityRole="button"
                accessibilityLabel={choice.label}
                onPress={() => chooseAttachment(choice.key)}
                style={[ui.row, { padding: 15 }]}
              >
                <Ionicons name={choice.icon} size={24} color={palette.green} />
                <Text style={ui.text}>{choice.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </Modal>
    </View>
  );
}

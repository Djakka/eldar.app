import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useEvent } from "expo";
import { Image } from "expo-image";
import { File, Paths } from "expo-file-system";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
} from "expo-audio";
import { useVideoPlayer, VideoView } from "expo-video";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { BASE_URL } from "../config/api";
import { createClientId } from "../services/clientId";
import { audioTime, mediaLabels } from "../services/chatMedia";
import type { ChatMediaType } from "../services/types";
import { useSocialTheme } from "./social-ui";

export type MediaView = {
  type: ChatMediaType;
  uri: string;
  duration_ms?: number | null;
  remote?: boolean;
};

type Source = { uri: string; headers?: Record<string, string> };

export default function ChatMediaViewer({
  media,
  onClose,
}: {
  media: MediaView;
  onClose: () => void;
}) {
  const { palette, ui } = useSocialTheme();
  const insets = useSafeAreaInsets();
  const [source, setSource] = useState<Source | null>(null);
  const [error, setError] = useState(false);
  const fail = () => setError(true);
  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | undefined;
    let downloaded: File | undefined;
    const deleteDownload = () => {
      try {
        if (downloaded?.exists) downloaded.delete();
      } catch {}
    };
    const load = async () => {
      try {
        if (!media.remote) {
          setSource({ uri: media.uri });
          return;
        }
        const token = await AsyncStorage.getItem("auth_token");
        if (controller.signal.aborted) return;
        if (!token) throw new Error("Session unavailable");
        const uri = BASE_URL + media.uri;
        const headers = {
          Authorization: "Bearer " + token,
          Accept: "application/json",
        };
        if (Platform.OS === "web") {
          const response = await fetch(uri, {
            headers,
            signal: controller.signal,
            cache: "no-store",
          });
          if (!response.ok) throw new Error("Media unavailable");
          const blob = await response.blob();
          if (controller.signal.aborted) return;
          objectUrl = URL.createObjectURL(blob);
          setSource({ uri: objectUrl });
        } else {
          const extension =
            media.type === "voice"
              ? "m4a"
              : media.type === "video"
                ? "mp4"
                : "image";
          downloaded = new File(
            Paths.cache,
            `chat-${createClientId()}.${extension}`,
          );
          await File.downloadFileAsync(uri, downloaded, {
            headers,
            signal: controller.signal,
          });
          if (controller.signal.aborted) {
            deleteDownload();
            return;
          }
          setSource({ uri: downloaded.uri });
        }
      } catch {
        deleteDownload();
        if (!controller.signal.aborted) setError(true);
      }
    };
    void load();
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      deleteDownload();
    };
  }, [media]);

  return (
    <Modal animationType="fade" onRequestClose={onClose}>
      <View
        style={[
          ui.screen,
          { paddingTop: insets.top, paddingBottom: insets.bottom },
        ]}
      >
        <View style={[ui.row, { padding: 16 }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Закрыть вложение"
            hitSlop={8}
            onPress={onClose}
          >
            <Ionicons name="close" size={28} color={palette.text} />
          </Pressable>
          <Text style={[ui.title, { flex: 1, fontSize: 19 }]}>
            {mediaLabels[media.type]}
          </Text>
        </View>
        {error ? (
          <Text style={ui.empty}>Не удалось открыть вложение.</Text>
        ) : !source ? (
          <ActivityIndicator style={{ flex: 1 }} color={palette.green} />
        ) : media.type === "image" ? (
          <Image
            source={source}
            cachePolicy="none"
            contentFit="contain"
            style={{ flex: 1 }}
            onError={fail}
          />
        ) : media.type === "video" ? (
          <ChatVideo source={source} onError={fail} />
        ) : (
          <ChatVoice source={source} duration={media.duration_ms} />
        )}
      </View>
    </Modal>
  );
}

function ChatVideo({
  source,
  onError,
}: {
  source: Source;
  onError: () => void;
}) {
  const videoSource = useMemo(
    () => ({ ...source, contentType: "progressive" as const }),
    [source],
  );
  const player = useVideoPlayer(videoSource);
  const { status } = useEvent(player, "statusChange", {
    status: player.status,
  });
  const { palette } = useSocialTheme();
  useEffect(() => {
    if (status === "error") onError();
  }, [status, onError]);
  return (
    <View style={{ flex: 1 }}>
      <VideoView
        player={player}
        style={{ flex: 1 }}
        contentFit="contain"
        nativeControls
      />
      {status === "loading" && (
        <ActivityIndicator
          color={palette.green}
          style={{ position: "absolute", top: "45%", alignSelf: "center" }}
        />
      )}
    </View>
  );
}

function ChatVoice({
  source,
  duration,
}: {
  source: Source;
  duration?: number | null;
}) {
  const { palette, ui } = useSocialTheme();
  const player = useAudioPlayer(source, { updateInterval: 200 });
  const status = useAudioPlayerStatus(player);
  const [error, setError] = useState(false);
  const total =
    Number.isFinite(status.duration) && status.duration > 0
      ? status.duration * 1000
      : duration || 0;
  const elapsed = status.currentTime * 1000;
  const failed = error || ("error" in status && !!status.error);
  const toggle = async () => {
    try {
      if (status.playing) {
        player.pause();
        return;
      }
      if (status.didJustFinish || (total && elapsed >= total))
        await player.seekTo(0);
      if (Platform.OS === "ios")
        await setAudioModeAsync({ playsInSilentMode: true });
      player.play();
    } catch {
      setError(true);
    }
  };
  return (
    <View style={{ flex: 1, justifyContent: "center", padding: 24 }}>
      <View
        style={[
          ui.row,
          { backgroundColor: palette.panel, padding: 16, borderRadius: 16 },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            status.playing ? "Пауза" : "Воспроизвести голосовое"
          }
          disabled={failed || status.isBuffering}
          onPress={() => void toggle()}
          style={ui.button}
        >
          {status.isBuffering ? (
            <ActivityIndicator color={palette.onAccent} />
          ) : (
            <Ionicons
              name={status.playing ? "pause" : "play"}
              color={palette.onAccent}
              size={24}
            />
          )}
        </Pressable>
        <Text style={[ui.muted, { flex: 1 }]}>
          {audioTime(elapsed)} / {audioTime(total)}
        </Text>
      </View>
      {failed && (
        <Text style={ui.error}>Не удалось воспроизвести голосовое.</Text>
      )}
    </View>
  );
}

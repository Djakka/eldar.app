import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";
import { useEvent, useEventListener } from "expo";
import { Image } from "expo-image";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
} from "expo-audio";
import { useVideoPlayer, VideoView, type VideoThumbnail } from "expo-video";
import { BASE_URL } from "../config/api";
import { audioTime } from "../services/chatMedia";
import type { ChatAttachment } from "../services/types";
import type { ChatPlayback } from "../hooks/useChatPlayback";
import { useSocialTheme } from "./social-ui";

type MediaProps = {
  messageId: number;
  attachment: ChatAttachment;
  token: string;
  playback: ChatPlayback;
  disabled?: boolean;
  remote?: boolean;
};

function useInlineSource(url: string, token: string, remote = true) {
  const [webSource, setWebSource] = useState<{ uri: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const source = useMemo<{
    uri: string;
    headers?: Record<string, string>;
  } | null>(
    () =>
      !remote
        ? { uri: url }
        : token
          ? {
              uri: new URL(url, BASE_URL).toString(),
              headers: {
                Authorization: `Bearer ${token}`,
                Accept: "application/json",
              },
            }
          : null,
    [url, token, remote],
  );
  useEffect(() => {
    if (Platform.OS !== "web" || !source || !remote) return;
    const controller = new AbortController();
    let objectUrl: string | undefined;
    void fetch(source.uri, {
      headers: source.headers,
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Media unavailable");
        const blob = await response.blob();
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setWebSource({ uri: objectUrl });
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [source, remote]);
  return {
    source: Platform.OS === "web" && remote ? webSource : source,
    failed,
  };
}

const prepareAudio = () =>
  setAudioModeAsync({
    allowsRecording: false,
    playsInSilentMode: true,
    shouldPlayInBackground: false,
    interruptionMode: "doNotMix",
  });

export function InlineVoiceMessage(props: MediaProps) {
  const [attempt, setAttempt] = useState(0);
  const id = `voice-${props.messageId}`;
  const open = () => {
    props.playback.activate(id, () => {});
    setAttempt((value) => value + 1);
  };
  if (!attempt)
    return (
      <VoiceControls
        messageId={props.messageId}
        total={props.attachment.duration_ms || 0}
        elapsed={0}
        playing={false}
        loading={false}
        disabled={props.disabled || (props.remote !== false && !props.token)}
        onPress={open}
      />
    );
  return <VoicePlayer key={attempt} {...props} onRetry={open} />;
}

function VoicePlayer({
  messageId,
  attachment,
  token,
  playback,
  disabled,
  onRetry,
  remote = true,
}: MediaProps & { onRetry: () => void }) {
  const id = `voice-${messageId}`;
  const { source, failed: sourceFailed } = useInlineSource(
    attachment.url,
    token,
    remote,
  );
  const player = useAudioPlayer(source, { updateInterval: 200 });
  const status = useAudioPlayerStatus(player);
  const [failed, setFailed] = useState(false);
  const request = useRef(0);
  const { activate, stop, isCurrent, activeId } = playback;
  const start = useCallback(async () => {
    if (!source || disabled) return;
    activate(id, () => {
      request.current++;
      player.pause();
    });
    const version = ++request.current;
    try {
      await prepareAudio();
      if (!isCurrent(id) || request.current !== version) return;
      const state = player.currentStatus;
      if (
        state.didJustFinish ||
        (state.duration > 0 && state.currentTime >= state.duration - 0.05)
      )
        await player.seekTo(0);
      if (isCurrent(id) && request.current === version) player.play();
    } catch {
      if (isCurrent(id)) {
        setFailed(true);
        stop(id);
      }
    }
  }, [source, disabled, activate, id, player, isCurrent, stop]);
  useEffect(() => {
    if (isCurrent(id)) void start();
  }, [source, disabled, id, isCurrent, start]);
  useEffect(() => {
    // A web blob replaces the player; keep the pending play selection intact.
    return () => {
      request.current++;
    };
  }, [player]);
  useEffect(() => () => stop(id), [id, stop]);
  useEffect(() => {
    if (disabled) stop(id);
  }, [disabled, id, stop]);
  useEffect(() => {
    if (status.didJustFinish || status.error || sourceFailed) stop(id);
  }, [status.didJustFinish, status.error, sourceFailed, stop, id]);
  const error = failed || sourceFailed || !!status.error;
  const selected = activeId === id;
  return (
    <VoiceControls
      messageId={messageId}
      total={
        status.duration > 0
          ? status.duration * 1000
          : attachment.duration_ms || 0
      }
      elapsed={status.currentTime * 1000}
      playing={selected && status.playing}
      loading={selected && (!status.isLoaded || status.isBuffering) && !error}
      failed={error}
      disabled={disabled || (remote && !token)}
      onPress={() => {
        if (error) onRetry();
        else if (isCurrent(id)) stop(id);
        else void start();
      }}
    />
  );
}

function VoiceControls({
  messageId,
  total,
  elapsed,
  playing,
  loading,
  failed,
  disabled,
  onPress,
}: {
  messageId: number;
  total: number;
  elapsed: number;
  playing: boolean;
  loading: boolean;
  failed?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { palette, ui } = useSocialTheme();
  return (
    <View style={{ width: 220, gap: 5 }} testID={`inline-voice-${messageId}`}>
      <View style={[ui.row, { gap: 10 }]}>
        <Pressable
          onPress={onPress}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={
            failed
              ? "Повторить голосовое"
              : playing || loading
                ? "Пауза голосового"
                : "Воспроизвести голосовое"
          }
          testID={`voice-play-${messageId}`}
          accessibilityState={{ disabled, busy: loading }}
          style={{
            width: 46,
            height: 46,
            borderRadius: 23,
            backgroundColor: palette.green,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {loading ? (
            <ActivityIndicator color={palette.onAccent} />
          ) : (
            <Ionicons
              name={playing ? "pause" : "play"}
              color={palette.onAccent}
              size={25}
            />
          )}
        </Pressable>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={[ui.text, { fontSize: 14 }]}>Голосовое сообщение</Text>
          <Text style={ui.muted} testID={`voice-time-${messageId}`}>
            {elapsed > 0 ? `${audioTime(elapsed)} / ` : ""}
            {audioTime(total)}
          </Text>
        </View>
        <Ionicons name="mic-outline" size={19} color={palette.muted} />
      </View>
      {failed && (
        <Text style={{ color: palette.errorText, fontSize: 12 }}>
          Не удалось загрузить. Нажмите, чтобы повторить.
        </Text>
      )}
    </View>
  );
}

export function InlineVideoMessage(props: MediaProps & { visible: boolean }) {
  const [attempt, setAttempt] = useState(0);
  const { palette } = useSocialTheme();
  if (!props.visible || (props.remote !== false && !props.token))
    return (
      <View
        testID={`inline-video-${props.messageId}`}
        style={{
          width: 230,
          height: 170,
          borderRadius: 9,
          backgroundColor: palette.panel,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name="videocam-outline" size={32} color={palette.muted} />
      </View>
    );
  return (
    <VideoPlayer
      key={attempt}
      {...props}
      onRetry={() => setAttempt((value) => value + 1)}
    />
  );
}

function VideoPlayer({
  messageId,
  attachment,
  token,
  playback,
  disabled,
  onRetry,
  remote = true,
}: MediaProps & { onRetry: () => void }) {
  const id = `video-${messageId}`;
  const { source, failed: sourceFailed } = useInlineSource(
    attachment.url,
    token,
    remote,
  );
  const player = useVideoPlayer(
    Platform.OS === "web" ? source : null,
    (instance) => {
      instance.audioMixingMode = "doNotMix";
      instance.timeUpdateEventInterval = 0.25;
      instance.loop = false;
    },
  );
  const { status } = useEvent(player, "statusChange", {
    status: player.status,
  });
  const { isPlaying } = useEvent(player, "playingChange", {
    isPlaying: player.playing,
  });
  const time = useEvent(player, "timeUpdate");
  const [failed, setFailed] = useState(false);
  const [poster, setPoster] = useState<VideoThumbnail | null>(null);
  const posterRef = useRef<VideoThumbnail | null>(null);
  const [frameReady, setFrameReady] = useState(false);
  const [started, setStarted] = useState(false);
  const request = useRef(0);
  const ended = useRef(false);
  const { activate, stop, isCurrent, activeId } = playback;
  useEffect(() => {
    if (!source) return;
    let cancelled = false;
    // On web replaceAsync also starts playback. Initializing from the source
    // loads the poster without starting videos before the user's tap.
    if (Platform.OS !== "web") {
      void player
        .replaceAsync({ ...source, contentType: "progressive" })
        .catch(() => {
          if (!cancelled) setFailed(true);
        });
    }
    return () => {
      cancelled = true;
      request.current++;
      stop(id);
    };
  }, [source, player, stop, id]);
  useEffect(() => {
    if (status !== "readyToPlay" || Platform.OS === "web" || posterRef.current)
      return;
    let cancelled = false;
    let image: VideoThumbnail | undefined;
    void player
      .generateThumbnailsAsync([0], { maxWidth: 460, maxHeight: 340 })
      .then((images) => {
        image = images[0];
        if (cancelled) image?.release();
        else if (image) {
          posterRef.current = image;
          setPoster(image);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [player, status]);
  useEffect(
    () => () => {
      posterRef.current?.release();
      posterRef.current = null;
    },
    [],
  );
  useEventListener(player, "playToEnd", () => {
    ended.current = true;
    stop(id);
  });
  useEffect(() => {
    if (status === "error" || sourceFailed || failed) stop(id);
  }, [status, sourceFailed, failed, stop, id]);
  const error = failed || sourceFailed || status === "error";
  const selected = activeId === id;
  const total =
    player.duration > 0 ? player.duration * 1000 : attachment.duration_ms || 0;
  const toggle = async () => {
    if (disabled) return;
    if (error) {
      stop(id);
      onRetry();
      return;
    }
    if (!source) return;
    if (isCurrent(id)) {
      stop(id);
      return;
    }
    activate(id, () => {
      request.current++;
      player.pause();
    });
    const version = ++request.current;
    try {
      await prepareAudio();
      if (!isCurrent(id) || request.current !== version) return;
      if (
        ended.current ||
        (player.duration > 0 && player.currentTime >= player.duration - 0.05)
      )
        player.currentTime = 0;
      ended.current = false;
      setStarted(true);
      player.play();
    } catch {
      if (isCurrent(id)) {
        setFailed(true);
        stop(id);
      }
    }
  };
  return (
    <View
      testID={`inline-video-${messageId}`}
      style={{
        width: 230,
        height: 170,
        borderRadius: 9,
        overflow: "hidden",
        backgroundColor: "#101820",
      }}
    >
      <VideoView
        player={player}
        style={{ width: "100%", height: "100%" }}
        nativeControls={false}
        contentFit="contain"
        surfaceType="textureView"
        fullscreenOptions={{ enable: false }}
        allowsPictureInPicture={false}
        onFirstFrameRender={() => setFrameReady(true)}
      />
      {poster && !started && (
        <Image
          source={poster}
          contentFit="cover"
          style={{ position: "absolute", inset: 0 }}
        />
      )}
      <Pressable
        onPress={() => void toggle()}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        accessibilityLabel={
          error
            ? "Повторить видео"
            : selected
              ? "Пауза видео"
              : "Воспроизвести видео в чате"
        }
        testID={`video-play-${messageId}`}
        style={{
          position: "absolute",
          inset: 0,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {error ? (
          <View
            style={{
              padding: 14,
              gap: 8,
              alignItems: "center",
              backgroundColor: "#0009",
            }}
          >
            <Ionicons name="reload" size={28} color="#fff" />
            <Text style={{ color: "#fff", fontSize: 12 }}>
              Повторить загрузку
            </Text>
          </View>
        ) : (
          <View
            style={{
              width: 48,
              height: 48,
              borderRadius: 24,
              backgroundColor: "#0008",
              alignItems: "center",
              justifyContent: "center",
              opacity: isPlaying ? 0.7 : 1,
            }}
          >
            {(status === "loading" || !source) && !frameReady && !poster ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Ionicons
                name={selected ? "pause" : "play"}
                size={29}
                color="#fff"
              />
            )}
          </View>
        )}
      </Pressable>
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          bottom: 7,
          right: 7,
          backgroundColor: "#0009",
          borderRadius: 4,
          paddingHorizontal: 6,
          paddingVertical: 3,
        }}
      >
        <Text
          style={{ color: "#fff", fontSize: 11 }}
          testID={`video-time-${messageId}`}
        >
          {started ? `${audioTime((time?.currentTime || 0) * 1000)} / ` : ""}
          {audioTime(total)}
        </Text>
      </View>
    </View>
  );
}

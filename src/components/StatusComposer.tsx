import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as ImagePicker from "expo-image-picker";
import StatusMediaImage from './StatusMediaImage';
import { errorMessage, friendAPI, mediaUrl, statusAPI } from "../services/api";
import { useStatusFeed } from "../contexts/StatusFeedContext";
import type {
  Category,
  Friendship,
  StatusItem,
  Visibility,
} from "../services/types";
import { WAChip, WAIconButton, useWhatsAppTheme } from "./whatsapp-ui";
const audiences: {
  key: Visibility;
  title: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  {
    key: "public",
    title: "Всем",
    description: "Всем пользователям приложения",
    icon: "globe-outline",
  },
  {
    key: "friends",
    title: "Только друзьям",
    description: "Вашим подтверждённым друзьям",
    icon: "people-outline",
  },
  {
    key: "except",
    title: "Друзьям, кроме…",
    description: "Скрыть от выбранных друзей",
    icon: "person-remove-outline",
  },
  {
    key: "hidden",
    title: "Только мне",
    description: "Сохранить статус скрытым",
    icon: "lock-closed-outline",
  },
];
export default function StatusComposer({
  visible,
  onClose,
  onSaved,
  initialSource = "library",
  editing,
}: {
  visible: boolean;
  onClose: () => void;
  onSaved: () => void;
  initialSource?: "library" | "camera";
  editing?: StatusItem | null;
}) {
  const { wa, w } = useWhatsAppTheme();

  const insets = useSafeAreaInsets();
  const { token } = useStatusFeed();
  const [categories, setCategories] = useState<Category[]>([]);
  const [friends, setFriends] = useState<Friendship[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [excluded, setExcluded] = useState<number[]>([]);
  const [visibility, setVisibility] = useState<Visibility>("public");
  const [hours, setHours] = useState(24);
  const [caption, setCaption] = useState("");
  const [asset, setAsset] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const sending = useRef(false);
  useEffect(() => {
    if (!visible) return;
    let active = true;
    setSelected(editing?.categories.map((c) => c.id) || []);
    setExcluded(editing?.excluded_user_ids || []);
    setVisibility(editing?.visibility || "public");
    setCaption(editing?.caption || "");
    setHours(24);
    setAsset(null);
    setError("");
    setLoading(true);
    Promise.all([statusAPI.getCategories(), friendAPI.getAll()])
      .then(([c, f]) => {
        if (active) {
          setCategories(c.data);
          setFriends(
            f.data.filter((row: Friendship) => row.status === "accepted"),
          );
        }
      })
      .catch((e) => {
        if (active) setError(errorMessage(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [visible, editing?.id]);
  const close = () => {
    if (!sending.current) onClose();
  };
  const pick = async (camera = false) => {
    if (saving) return;
    try {
      if (camera) {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          setError("Разрешите доступ к камере или выберите файл из галереи.");
          return;
        }
      }
      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ["images", "videos"],
        quality: 0.8,
        videoMaxDuration: 60,
      };
      const result = camera
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);
      if (result.canceled || !result.assets[0]) return;
      const value = result.assets[0];
      if (value.duration && value.duration > 60000) {
        setError("Выберите видео длительностью до 60 секунд.");
        return;
      }
      if (value.fileSize && value.fileSize > 50 * 1024 * 1024) {
        setError("Выберите файл размером до 50 МБ.");
        return;
      }
      setAsset(value);
      setError("");
    } catch (e) {
      setError(errorMessage(e, "Не удалось открыть фото или видео."));
    }
  };
  const save = async () => {
    if (sending.current) return;
    if (!editing && (!asset || !selected.length)) {
      setError("Добавьте фото или видео и выберите категорию.");
      return;
    }
    sending.current = true;
    setSaving(true);
    setError("");
    try {
      if (editing)
        await statusAPI.update(editing.id, {
          visibility,
          excluded_user_ids: visibility === "except" ? excluded : [],
        });
      else if (asset) {
        const data = new FormData();
        const video = asset.type === "video";
        data.append("type", video ? "video" : "image");
        if (Platform.OS === "web")
          data.append(
            "media",
            asset.file || (await (await fetch(asset.uri)).blob()),
            asset.fileName || (video ? "status.mp4" : "status.jpg"),
          );
        else
          data.append("media", {
            uri: asset.uri,
            name: asset.fileName || (video ? "status.mp4" : "status.jpg"),
            type: asset.mimeType || (video ? "video/mp4" : "image/jpeg"),
          } as any);
        data.append("caption", caption.trim());
        data.append("visibility", visibility);
        data.append("expires_in_hours", String(hours));
        if (asset.duration)
          data.append(
            "duration",
            String(Math.max(1, Math.ceil(asset.duration / 1000))),
          );
        selected.forEach((id) => data.append("category_ids[]", String(id)));
        if (visibility === "except")
          excluded.forEach((id) =>
            data.append("excluded_user_ids[]", String(id)),
          );
        await statusAPI.create(data);
      }
      onSaved();
      onClose();
    } catch (e) {
      setError(
        errorMessage(e, "Не удалось сохранить статус. Попробуйте ещё раз."),
      );
    } finally {
      sending.current = false;
      setSaving(false);
    }
  };
  const preview =
    asset?.type === "image"
      ? asset.uri
      : editing?.type === "image"
        ? mediaUrl(editing.media_url)
        : undefined;
  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={close}
      presentationStyle="pageSheet"
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={w.screen}
      >
        <View
          style={[
            w.row,
            {
              paddingTop: insets.top + 12,
              paddingBottom: 16,
              paddingHorizontal: 20,
              gap: 15,
              borderBottomWidth: 0.5,
              borderBottomColor: wa.line,
            },
          ]}
        >
          <WAIconButton
            name="close"
            label="Закрыть настройки статуса"
            onPress={close}
          />
          <View style={{ flex: 1 }}>
            <Text style={{ color: wa.text, fontSize: 21, fontWeight: "600" }}>
              {editing ? "Видимость статуса" : "Новый статус"}
            </Text>
            <Text style={[w.muted, { marginTop: 2 }]}>
              {editing
                ? "Изменения применятся сразу"
                : "Настройте перед публикацией"}
            </Text>
          </View>
        </View>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 20, gap: 21 }}
        >
          {!!error && (
            <Text
              accessibilityRole="alert"
              style={[w.error, { marginHorizontal: 0 }]}
            >
              {error}
            </Text>
          )}
          {!editing && (
            <>
              <Pressable
                accessibilityLabel="Выбрать фото или видео"
                onPress={() => void pick(initialSource === "camera")}
                disabled={saving}
                style={{
                  minHeight: preview ? 220 : 145,
                  backgroundColor: wa.panel,
                  borderRadius: 20,
                  overflow: "hidden",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 11,
                  borderWidth: 1,
                  borderColor: wa.line,
                }}
              >
                {preview ? (
                  <Image
                    source={{ uri: preview }}
                    style={{ width: "100%", height: 220 }}
                    resizeMode="cover"
                  />
                ) : (
                  <>
                    <Ionicons
                      name={
                        asset
                          ? "videocam-outline"
                          : initialSource === "camera"
                            ? "camera-outline"
                            : "images-outline"
                      }
                      size={34}
                      color={wa.green}
                    />
                    <Text style={w.text}>
                      {asset
                        ? "Видео выбрано"
                        : initialSource === "camera"
                          ? "Снять фото или видео"
                          : "Добавить фото или видео"}
                    </Text>
                    <Text style={w.muted}>
                      {asset?.fileName || "Видео до 60 секунд · до 50 МБ"}
                    </Text>
                  </>
                )}
              </Pressable>
              <View style={[w.row, { gap: 18, justifyContent: "center" }]}>
                <Pressable onPress={() => void pick(false)} disabled={saving}>
                  <Text style={{ color: wa.green }}>Галерея</Text>
                </Pressable>
                <Pressable onPress={() => void pick(true)} disabled={saving}>
                  <Text style={{ color: wa.green }}>Камера</Text>
                </Pressable>
              </View>
              <TextInput
                accessibilityLabel="Подпись к статусу"
                placeholder="Добавить подпись…"
                placeholderTextColor={wa.muted}
                value={caption}
                onChangeText={setCaption}
                maxLength={255}
                editable={!saving}
                multiline
                style={[w.input, { minHeight: 65 }]}
              />
            </>
          )}
          {!!editing && (
            <View style={[w.row, { gap: 14 }]}>
              {preview && (
                <StatusMediaImage uri={preview} token={token} style={{ width: 64, height: 76, borderRadius: 10 }}/>
              )}
              <View style={{ flex: 1 }}>
                <Text style={w.text}>
                  {editing.caption ||
                    (editing.type === "video" ? "Видеостатус" : "Фотостатус")}
                </Text>
                <Text style={[w.muted, { marginTop: 5 }]}>
                  {editing.categories.map((c) => c.name).join(" · ")}
                </Text>
              </View>
            </View>
          )}
          {!editing && (
            <View style={{ gap: 12 }}>
              <Text
                style={{
                  color: wa.muted,
                  fontSize: 13,
                  fontWeight: "600",
                  textTransform: "uppercase",
                  letterSpacing: 0.7,
                }}
              >
                Категории
              </Text>
              <Text style={w.muted}>Выберите одну или несколько</Text>
              {loading ? (
                <ActivityIndicator color={wa.green} />
              ) : categories.length ? (
                <View
                  style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
                >
                  {categories.map((c) => (
                    <WAChip
                      key={c.id}
                      label={c.name}
                      active={selected.includes(c.id)}
                      onPress={() => {
                        if (!saving)
                          setSelected((current) =>
                            current.includes(c.id)
                              ? current.filter((id) => id !== c.id)
                              : [...current, c.id],
                          );
                      }}
                    />
                  ))}
                </View>
              ) : (
                <Text style={w.muted}>Пока нет активных категорий.</Text>
              )}
            </View>
          )}
          <View style={{ gap: 12 }}>
            <Text
              style={{
                color: wa.muted,
                fontSize: 13,
                fontWeight: "600",
                textTransform: "uppercase",
                letterSpacing: 0.7,
              }}
            >
              Кто увидит статус
            </Text>
            <View
              style={{
                backgroundColor: wa.panel,
                borderRadius: 17,
                overflow: "hidden",
              }}
            >
              {audiences.map((item, index) => (
                <Pressable
                  key={item.key}
                  accessibilityRole="radio"
                  accessibilityLabel={item.title}
                  accessibilityState={{ checked: visibility === item.key }}
                  disabled={saving}
                  onPress={() => setVisibility(item.key)}
                  style={[
                    w.row,
                    {
                      padding: 14,
                      gap: 12,
                      borderBottomColor: wa.line,
                      borderBottomWidth: index < 3 ? 0.5 : 0,
                    },
                  ]}
                >
                  <Ionicons
                    name={item.icon}
                    size={23}
                    color={visibility === item.key ? wa.green : wa.muted}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={w.text}>{item.title}</Text>
                    <Text style={[w.muted, { fontSize: 12, marginTop: 3 }]}>
                      {item.description}
                    </Text>
                  </View>
                  <Ionicons
                    name={
                      visibility === item.key
                        ? "checkmark-circle"
                        : "ellipse-outline"
                    }
                    size={23}
                    color={visibility === item.key ? wa.green : wa.viewed}
                  />
                </Pressable>
              ))}
            </View>
            {visibility === "except" && (
              <View style={{ gap: 8 }}>
                <Text style={w.muted}>Не показывать этим друзьям:</Text>
                {friends.length ? (
                  friends.map((f) => (
                    <Pressable
                      accessibilityRole="checkbox"
                      accessibilityState={{
                        checked: excluded.includes(f.user.id),
                      }}
                      key={f.id}
                      disabled={saving}
                      onPress={() =>
                        setExcluded((current) =>
                          current.includes(f.user.id)
                            ? current.filter((id) => id !== f.user.id)
                            : [...current, f.user.id],
                        )
                      }
                      style={[w.row, { paddingVertical: 10, gap: 12 }]}
                    >
                      <Ionicons
                        name={
                          excluded.includes(f.user.id)
                            ? "checkbox"
                            : "square-outline"
                        }
                        size={23}
                        color={wa.green}
                      />
                      <Text style={w.text}>
                        {f.user.name}
                      </Text>
                    </Pressable>
                  ))
                ) : (
                  <Text style={w.muted}>Пока нет подтверждённых друзей.</Text>
                )}
              </View>
            )}
          </View>
          {!editing && (
            <View style={{ gap: 12 }}>
              <Text
                style={{
                  color: wa.muted,
                  fontSize: 13,
                  fontWeight: "600",
                  textTransform: "uppercase",
                  letterSpacing: 0.7,
                }}
              >
                Исчезнет через
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {[1, 6, 12, 24, 48, 168].map((h) => (
                  <WAChip
                    key={h}
                    label={
                      h < 24 ? h + " ч" : h === 24 ? "24 ч" : h / 24 + " дн"
                    }
                    active={hours === h}
                    onPress={() => {
                      if (!saving) setHours(h);
                    }}
                  />
                ))}
              </View>
            </View>
          )}
        </ScrollView>
        <View
          style={{
            paddingHorizontal: 20,
            paddingTop: 12,
            paddingBottom: Math.max(16, insets.bottom),
            borderTopWidth: 0.5,
            borderTopColor: wa.line,
          }}
        >
          <Pressable
            accessibilityRole="button"
            onPress={() => void save()}
            disabled={saving || loading}
            style={[w.button, { opacity: saving || loading ? 0.5 : 1 }]}
          >
            {saving ? (
              <ActivityIndicator color={wa.onAccent} />
            ) : (
              <Text
                style={{ color: wa.onAccent, fontSize: 17, fontWeight: "600" }}
              >
                {editing ? "Сохранить" : "Опубликовать статус"}
              </Text>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

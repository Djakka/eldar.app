import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useAuth } from "../../contexts/AuthContext";
import BusinessProfileDetails from "../../components/BusinessProfileDetails";
import LocationField from "../../components/LocationField";
import { useSocialTheme } from "../../components/social-ui";
import { businessAPI, errorMessage } from "../../services/api";
import type {
  BusinessFields,
  BusinessPhoto,
  BusinessProfile,
} from "../../services/types";

const fields: {
  key: keyof BusinessFields;
  label: string;
  hint?: string;
  limit: number;
}[] = [
  { key: "business_name", label: "Название магазина", limit: 255 },
  { key: "business_type", label: "Вид деятельности", limit: 100 },
  { key: "business_category", label: "Категория", limit: 100 },
  { key: "business_description", label: "Описание", limit: 1000 },
  { key: "address", label: "Адрес магазина", limit: 255 },
  { key: "business_hours", label: "Часы работы", limit: 255 },
  { key: "website", label: "Сайт", limit: 255 },
  { key: "instagram", label: "Instagram", hint: "@имя или ссылка", limit: 255 },
  { key: "telegram", label: "Telegram", hint: "@имя или ссылка", limit: 255 },
  {
    key: "whatsapp",
    label: "WhatsApp",
    hint: "+7 900 123-45-67 или ссылка",
    limit: 255,
  },
];
type MediaTarget = "cover" | "avatar" | BusinessPhoto["type"];

export default function BusinessScreen() {
  const { palette, ui } = useSocialTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const userId = user?.id;
  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [form, setForm] = useState<BusinessFields | null>(null);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      let active = true;
      setLoading(true);
      setError("");
      void businessAPI
        .getMine()
        .then(
          ({ data }) => {
            if (active) setProfile(data);
          },
          (error) => {
            if (!active) return;
            setProfile(null);
            setError(
              errorMessage(error, "Не удалось загрузить бизнес-профиль."),
            );
          },
        )
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [userId, reload]),
  );

  const edit = () => {
    if (!profile) return;
    setFormError("");
    setForm(
      Object.fromEntries([
        ...fields.map(({ key }) => [key, String(profile[key] || "")]),
        ["location_lat", String(profile.location_lat ?? "")],
        ["location_lng", String(profile.location_lng ?? "")],
      ]) as BusinessFields,
    );
  };

  const save = async () => {
    Keyboard.dismiss();
    if (!form || lock.current) return;
    if (!form.business_name.trim()) {
      setFormError("Укажите название магазина.");
      return;
    }
    lock.current = true;
    setBusy(true);
    setFormError("");
    try {
      const { data } = await businessAPI.updateProfile(form);
      setProfile(data.profile);
      setForm(null);
    } catch (error) {
      setFormError(errorMessage(error, "Не удалось сохранить бизнес-профиль."));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  const upload = async (target: MediaTarget) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.8,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      const limit = target === "avatar" ? 2 : 5;
      if ((asset.fileSize ?? asset.file?.size ?? 0) > limit * 1024 * 1024) {
        setError("Выберите фотографию размером до " + limit + " МБ.");
        return;
      }
      const data = new FormData();
      const field =
        target === "cover" || target === "avatar" ? target : "photo";
      const name = asset.fileName || field + ".jpg";
      if (Platform.OS === "web")
        data.append(
          field,
          asset.file || (await (await fetch(asset.uri)).blob()),
          name,
        );
      else
        data.append(field, {
          uri: asset.uri,
          name,
          type: asset.mimeType || "image/jpeg",
        } as unknown as Blob);
      if (target === "cover") {
        const { data: cover } = await businessAPI.uploadCover(data);
        setProfile((current) => current && { ...current, ...cover });
      } else if (target === "avatar") {
        const { data: avatar } = await businessAPI.uploadAvatar(data);
        setProfile((current) => current && { ...current, ...avatar });
      } else {
        data.append("type", target);
        const { data: photo } = await businessAPI.addPhoto(data);
        setProfile(
          (current) =>
            current && { ...current, photos: [...current.photos, photo] },
        );
      }
    } catch (error) {
      setError(errorMessage(error, "Не удалось загрузить фотографию."));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  const removePhoto = (photo: BusinessPhoto) => {
    const remove = async () => {
      if (lock.current) return;
      lock.current = true;
      setBusy(true);
      setError("");
      try {
        await businessAPI.deletePhoto(photo.id);
        setProfile(
          (current) =>
            current && {
              ...current,
              photos: current.photos.filter((item) => item.id !== photo.id),
            },
        );
      } catch (error) {
        setError(errorMessage(error, "Не удалось удалить фотографию."));
      } finally {
        lock.current = false;
        setBusy(false);
      }
    };
    if (Platform.OS === "web") {
      if (window.confirm("Удалить фотографию?")) void remove();
      return;
    }
    Alert.alert("Удалить фотографию?", undefined, [
      { text: "Отмена", style: "cancel" },
      { text: "Удалить", style: "destructive", onPress: () => void remove() },
    ]);
  };

  return (
    <View style={ui.screen}>
      <View
        style={{
          paddingHorizontal: 20,
          paddingTop: insets.top + 12,
          paddingBottom: 12,
        }}
      >
        <Text style={ui.title}>Мой бизнес</Text>
      </View>
      {!!error && (
        <Text accessibilityRole="alert" style={ui.error}>
          {error}
        </Text>
      )}
      {!user ? (
        <View style={{ padding: 20 }}>
          <Pressable
            accessibilityRole="button"
            style={ui.button}
            onPress={() => router.push("/login")}
          >
            <Text style={{ color: palette.onAccent }}>Войти</Text>
          </Pressable>
        </View>
      ) : loading ? (
        <ActivityIndicator color={palette.green} style={{ marginTop: 35 }} />
      ) : !profile ? (
        <Pressable
          accessibilityRole="button"
          style={{ padding: 20 }}
          onPress={() => setReload((value) => value + 1)}
        >
          <Text style={{ color: palette.green }}>Попробовать ещё раз</Text>
        </Pressable>
      ) : !profile.business_name ? (
        <View style={{ alignItems: "center", padding: 24, gap: 16 }}>
          <Ionicons name="storefront-outline" size={42} color={palette.green} />
          <Text style={ui.title}>Откройте свой магазин</Text>
          <Text style={[ui.muted, { textAlign: "center", lineHeight: 21 }]}>
            Создайте бизнес-профиль, чтобы публиковать объявления в каталоге.
          </Text>
          <Pressable
            accessibilityRole="button"
            style={ui.button}
            onPress={edit}
          >
            <Text style={{ color: palette.onAccent, fontWeight: "600" }}>
              Создать бизнес-профиль
            </Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{
            width: "100%",
            maxWidth: 760,
            alignSelf: "center",
            paddingBottom: 110 + insets.bottom,
          }}
        >
          <BusinessProfileDetails
            profile={profile}
            editor={{
              busy,
              changeCover: () => void upload("cover"),
              changeAvatar: () => void upload("avatar"),
              addPhoto: (type) => void upload(type),
              removePhoto,
            }}
          >
            {busy && <ActivityIndicator color={palette.green} />}
            <Pressable
              accessibilityRole="button"
              style={ui.button}
              onPress={() => router.push("/listing/create")}
            >
              <Text style={{ color: palette.onAccent, fontWeight: "600" }}>
                Добавить объявление
              </Text>
            </Pressable>
            <View style={[ui.row, { flexWrap: "wrap" }]}>
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={edit}
                style={ui.chip}
              >
                <Text style={{ color: palette.green }}>Редактировать</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                style={ui.chip}
                onPress={() =>
                  router.push({
                    pathname: "/business/[userId]",
                    params: { userId: profile.id },
                  })
                }
              >
                <Text style={{ color: palette.green }}>
                  Как видят покупатели
                </Text>
              </Pressable>
            </View>
          </BusinessProfileDetails>
        </ScrollView>
      )}
      {!!form && (
        <Modal
          animationType="slide"
          presentationStyle="fullScreen"
          onRequestClose={() => {
            if (!busy) setForm(null);
          }}
        >
          <KeyboardAvoidingView
            enabled={Platform.OS === "ios"}
            behavior="padding"
            style={ui.screen}
          >
            <View
              style={{
                flex: 1,
                width: "100%",
                maxWidth: 760,
                alignSelf: "center",
                paddingHorizontal: 20,
                paddingTop: insets.top + 16,
                paddingBottom: Math.max(20, insets.bottom),
                gap: 14,
              }}
            >
              <Text style={ui.title}>
                {profile?.business_name
                  ? "Редактировать магазин"
                  : "Новый магазин"}
              </Text>
              <ScrollView
                style={{ flex: 1 }}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ gap: 14, paddingBottom: 12 }}
              >
                {fields.map(({ key, label, hint, limit }) => (
                  <View key={key} style={{ gap: 6 }}>
                    <Text style={ui.muted}>{label}</Text>
                    <TextInput
                      accessibilityLabel={label}
                      placeholder={hint}
                      placeholderTextColor={palette.muted}
                      style={ui.input}
                      editable={!busy}
                      value={form[key]}
                      maxLength={limit}
                      autoCapitalize={
                        hint || key === "website" ? "none" : "sentences"
                      }
                      multiline={key === "business_description"}
                      onChangeText={(value) =>
                        setForm(
                          (current) => current && { ...current, [key]: value },
                        )
                      }
                    />
                  </View>
                ))}
                <LocationField
                  latitude={form.location_lat || ""}
                  longitude={form.location_lng || ""}
                  disabled={busy}
                  onChange={(latitude, longitude) =>
                    setForm(
                      (current) =>
                        current && {
                          ...current,
                          location_lat: latitude,
                          location_lng: longitude,
                        },
                    )
                  }
                />
              </ScrollView>
              {!!formError && (
                <Text accessibilityRole="alert" style={ui.error}>
                  {formError}
                </Text>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Сохранить бизнес-профиль"
                disabled={busy}
                style={ui.button}
                onPress={() => void save()}
              >
                <Text style={{ color: palette.onAccent, fontWeight: "600" }}>
                  {busy ? "Сохранение…" : "Сохранить"}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={() => setForm(null)}
                style={{ alignSelf: "center", padding: 5 }}
              >
                <Text style={ui.muted}>Отмена</Text>
              </Pressable>
            </View>
          </KeyboardAvoidingView>
        </Modal>
      )}
    </View>
  );
}

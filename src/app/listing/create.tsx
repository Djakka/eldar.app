import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as ImagePicker from "expo-image-picker";
import { isAxiosError } from "axios";
import { useAuth } from "../../contexts/AuthContext";
import { useAppTheme } from "../../contexts/AppThemeContext";
import { businessAPI, errorMessage, listingsAPI } from "../../services/api";
import { createClientId } from "../../services/clientId";
import { listingTypes } from "../../services/listings";
import { WAChip, WAIconButton } from "../../components/whatsapp-ui";
import { useSocialTheme } from "../../components/social-ui";

export default function CreateListingScreen() {
  const { colors } = useAppTheme();
  const { ui } = useSocialTheme();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [city, setCity] = useState("");
  const [type, setType] = useState("sell");
  const [asset, setAsset] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [storeName, setStoreName] = useState<string | null>(null);
  const [checkingStore, setCheckingStore] = useState(true);
  const [storeError, setStoreError] = useState("");
  const [reload, setReload] = useState(0);
  const lock = useRef(false);
  const active = useRef(false);
  useFocusEffect(
    useCallback(() => {
      active.current = true;
      return () => {
        active.current = false;
      };
    }, []),
  );
  useFocusEffect(
    useCallback(() => {
      if (!user?.id) return;
      let current = true;
      setCheckingStore(true);
      setStoreError("");
      void businessAPI
        .getMine()
        .then(
          ({ data }) => {
            if (current) setStoreName(data.business_name);
          },
          (error) => {
            if (!current) return;
            setStoreError(
              errorMessage(error, "Не удалось проверить бизнес-профиль."),
            );
          },
        )
        .finally(() => {
          if (current) setCheckingStore(false);
        });
      return () => {
        current = false;
      };
    }, [user?.id, reload]),
  );
  const pending = useRef<{ payload: string; id: string } | null>(null);
  const inputStyle = {
    backgroundColor: colors.field,
    color: colors.text,
    borderRadius: 14,
    padding: 14,
    fontSize: 16,
  };

  const pickPhoto = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        quality: 0.8,
      });
      if (result.canceled || !result.assets[0]) return;
      if ((result.assets[0].fileSize || 0) > 5 * 1024 * 1024) {
        setError("Выберите фотографию размером до 5 МБ.");
        return;
      }
      setAsset(result.assets[0]);
      setError("");
    } catch {
      setError("Не удалось выбрать фотографию. Попробуйте ещё раз.");
    }
  };
  const publish = async () => {
    if (lock.current || !storeName) return;
    if (!title.trim()) {
      setError("Введите название объявления.");
      return;
    }
    const amount = price.trim().replace(",", ".");
    if (amount && !/^\d{1,10}(\.\d{1,2})?$/.test(amount)) {
      setError("Укажите цену в рублях, не более двух цифр после запятой.");
      return;
    }
    lock.current = true;
    setSaving(true);
    setError("");
    const payload = JSON.stringify([
      title.trim(),
      description.trim(),
      amount,
      city.trim(),
      type,
      asset?.uri,
    ]);
    if (pending.current?.payload !== payload)
      pending.current = { payload, id: createClientId() };
    try {
      const data = new FormData();
      data.append("title", title.trim());
      data.append("description", description.trim());
      data.append("city", city.trim());
      data.append("type", type);
      data.append("client_id", pending.current.id);
      if (amount) data.append("price", amount);
      if (asset) {
        if (Platform.OS === "web")
          data.append(
            "image",
            asset.file || (await (await fetch(asset.uri)).blob()),
            asset.fileName || "listing.jpg",
          );
        else
          data.append("image", {
            uri: asset.uri,
            name: asset.fileName || "listing.jpg",
            type: asset.mimeType || "image/jpeg",
          } as any);
      }
      const response = await listingsAPI.create(data);
      if (active.current)
        router.replace({
          pathname: "/listing/[listingId]",
          params: { listingId: response.data.id },
        });
    } catch (error) {
      if (active.current) {
        if (
          isAxiosError(error) &&
          error.response?.data?.code === "BUSINESS_PROFILE_REQUIRED"
        ) {
          setStoreName(null);
        }
        setError(
          errorMessage(
            error,
            "Не удалось опубликовать объявление. Данные сохранены, повторите попытку.",
          ),
        );
      }
    } finally {
      lock.current = false;
      if (active.current) setSaving(false);
    }
  };
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
          paddingHorizontal: 16,
          paddingTop: insets.top + 12,
          paddingBottom: 16,
        }}
      >
        <WAIconButton
          name="chevron-back"
          label="Назад в каталог"
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/catalog")
          }
        />
        <Text
          style={{
            color: colors.text,
            fontSize: 23,
            fontWeight: "700",
            flex: 1,
          }}
        >
          Новое объявление
        </Text>
      </View>
      {checkingStore ? (
        <ActivityIndicator color={colors.green} style={{ marginTop: 35 }} />
      ) : storeError || !storeName ? (
        <View style={{ padding: 24, gap: 16 }}>
          <Text style={storeError ? ui.error : ui.text}>
            {storeError ||
              "Создайте бизнес-профиль, чтобы публиковать объявления от имени магазина."}
          </Text>
          <Pressable
            accessibilityRole="button"
            style={ui.button}
            onPress={() => {
              if (storeError) setReload((value) => value + 1);
              else router.replace("/business");
            }}
          >
            <Text style={{ color: colors.onAccent, fontWeight: "600" }}>
              {storeError ? "Попробовать ещё раз" : "Создать бизнес-профиль"}
            </Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            padding: 16,
            paddingBottom: 32,
            gap: 18,
            width: "100%",
            maxWidth: 760,
            alignSelf: "center",
          }}
        >
          <View style={{ gap: 6 }}>
            <Text style={{ color: colors.text, fontWeight: "600" }}>
              Магазин · {storeName}
            </Text>
            <Text style={{ color: colors.muted, lineHeight: 21 }}>
              Покупатели смогут открыть профиль магазина и написать вам.
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Добавить фотографию объявления"
            disabled={saving}
            onPress={() => void pickPhoto()}
            style={{
              height: 210,
              backgroundColor: colors.field,
              borderRadius: 18,
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
              gap: 10,
            }}
          >
            {asset ? (
              <Image
                source={{ uri: asset.uri }}
                style={{ width: "100%", height: "100%" }}
                resizeMode="cover"
              />
            ) : (
              <>
                <Ionicons
                  name="camera-outline"
                  size={40}
                  color={colors.green}
                />
                <Text style={{ color: colors.text, fontWeight: "600" }}>
                  Добавить фотографию
                </Text>
                <Text style={{ color: colors.muted, fontSize: 12 }}>
                  Необязательно · до 5 МБ
                </Text>
              </>
            )}
          </Pressable>
          {asset && (
            <Pressable
              disabled={saving}
              accessibilityRole="button"
              onPress={() => setAsset(null)}
            >
              <Text style={{ color: colors.danger }}>Удалить фотографию</Text>
            </Pressable>
          )}
          <View style={{ flexDirection: "row", gap: 8 }}>
            {listingTypes.map((option) => (
              <WAChip
                key={option.key}
                label={option.label}
                active={type === option.key}
                onPress={() => {
                  if (!saving) setType(option.key);
                }}
              />
            ))}
          </View>
          <View style={{ gap: 8 }}>
            <Text style={{ color: colors.text, fontWeight: "600" }}>
              Название
            </Text>
            <TextInput
              accessibilityLabel="Название объявления"
              value={title}
              onChangeText={setTitle}
              editable={!saving}
              maxLength={255}
              placeholder="Что вы предлагаете?"
              placeholderTextColor={colors.muted}
              style={inputStyle}
            />
          </View>
          <View style={{ gap: 8 }}>
            <Text style={{ color: colors.text, fontWeight: "600" }}>
              Описание
            </Text>
            <TextInput
              accessibilityLabel="Описание объявления"
              value={description}
              onChangeText={setDescription}
              editable={!saving}
              maxLength={5000}
              multiline
              textAlignVertical="top"
              placeholder="Состояние, особенности, условия продажи или услуги"
              placeholderTextColor={colors.muted}
              style={[inputStyle, { minHeight: 125 }]}
            />
          </View>
          <View style={{ gap: 8 }}>
            <Text style={{ color: colors.text, fontWeight: "600" }}>
              Цена, ₽
            </Text>
            <TextInput
              accessibilityLabel="Цена объявления"
              value={price}
              onChangeText={setPrice}
              editable={!saving}
              keyboardType="decimal-pad"
              maxLength={13}
              placeholder="Оставьте пустым, если договорная"
              placeholderTextColor={colors.muted}
              style={inputStyle}
            />
          </View>
          <View style={{ gap: 8 }}>
            <Text style={{ color: colors.text, fontWeight: "600" }}>Город</Text>
            <TextInput
              accessibilityLabel="Город объявления"
              value={city}
              onChangeText={setCity}
              editable={!saving}
              maxLength={100}
              placeholder="Где находится товар или оказывается услуга"
              placeholderTextColor={colors.muted}
              style={inputStyle}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/business")}
            disabled={saving}
            style={{
              padding: 16,
              borderRadius: 14,
              backgroundColor: colors.panel,
              gap: 7,
            }}
          >
            <Text style={{ color: colors.green, fontWeight: "600" }}>
              Редактировать бизнес-профиль
            </Text>
            <Text style={{ color: colors.muted, lineHeight: 20 }}>
              Название магазина, адрес и часы работы будут видны в ваших
              объявлениях.
            </Text>
          </Pressable>
          {!!error && (
            <Text
              accessibilityRole="alert"
              style={{
                color: colors.errorText,
                backgroundColor: colors.errorBg,
                padding: 14,
                borderRadius: 12,
              }}
            >
              {error}
            </Text>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Опубликовать объявление"
            disabled={saving || !title.trim()}
            onPress={() => void publish()}
            style={{
              padding: 17,
              borderRadius: 26,
              backgroundColor: colors.green,
              alignItems: "center",
              opacity: saving || !title.trim() ? 0.5 : 1,
            }}
          >
            {saving ? (
              <ActivityIndicator color={colors.onAccent} />
            ) : (
              <Text
                style={{
                  color: colors.onAccent,
                  fontWeight: "700",
                  fontSize: 17,
                }}
              >
                Опубликовать объявление
              </Text>
            )}
          </Pressable>
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  );
}

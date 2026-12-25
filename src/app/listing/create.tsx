import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Keyboard,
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
import {
  appendMedia,
  chooseLibrary,
  preparePickedAsset,
} from "../../services/mediaUpload";
import LocationField from "../../components/LocationField";
import PhotoGallery from "../../components/PhotoGallery";
import { validCoordinates } from "../../services/location";
import KeyboardDoneBar from "../../components/KeyboardDoneBar";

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
  const [assets, setAssets] = useState<ImagePicker.ImagePickerAsset[]>([]);
  const asset = assets[0] || null;
  const [picking, setPicking] = useState(false);
  const pickLock = useRef(false);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const [address, setAddress] = useState("");
  const [point, setPoint] = useState({ latitude: "", longitude: "" });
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
    borderRadius: 0,
    padding: 14,
    fontSize: 16,
  };

  const pickPhoto = async () => {
    if (pickLock.current || saving) return;
    if (assets.length >= 10) {
      setError(
        "Можно добавить до 10 фотографий. Удалите лишнюю, чтобы выбрать другую.",
      );
      return;
    }
    pickLock.current = true;
    setPicking(true);
    Keyboard.dismiss();
    try {
      const result = await chooseLibrary({
        mediaTypes: ["images"],
        allowsEditing: false,
        allowsMultipleSelection: true,
        orderedSelection: true,
        selectionLimit: 10 - assets.length,
      });
      if (result.canceled || !result.assets[0]) return;
      const photos: ImagePicker.ImagePickerAsset[] = [];
      for (const original of result.assets.slice(0, 10 - assets.length)) {
        const photo = await preparePickedAsset(original);
        if ((photo.fileSize || photo.file?.size || 0) > 5 * 1024 * 1024)
          throw new Error("Выберите фотографию размером до 5 МБ.");
        photos.push(photo);
      }
      setAssets((current) => [...current, ...photos].slice(0, 10));
      setError("");
    } catch (error) {
      setError(
        errorMessage(
          error,
          "Не удалось выбрать фотографию. Попробуйте ещё раз.",
        ),
      );
    } finally {
      pickLock.current = false;
      setPicking(false);
    }
  };
  const publish = async () => {
    Keyboard.dismiss();
    if (lock.current || !storeName) return;
    if (
      (point.latitude || point.longitude) &&
      !validCoordinates(point.latitude, point.longitude)
    ) {
      setError("Укажите корректные широту и долготу или уберите геолокацию.");
      return;
    }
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
      assets.map((value) => value.uri),
      address.trim(),
      point,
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
      data.append("address", address.trim());
      if (validCoordinates(point.latitude, point.longitude)) {
        data.append("location_lat", point.latitude);
        data.append("location_lng", point.longitude);
      }
      if (amount) data.append("price", amount);
      for (const photo of assets) await appendMedia(data, "images[]", photo);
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
      enabled={Platform.OS === "ios"}
      behavior="padding"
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
          keyboardDismissMode="on-drag"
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
            disabled={saving || picking}
            onPress={() => void pickPhoto()}
            style={{
              height: 210,
              backgroundColor: colors.field,
              borderRadius: 0,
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
                resizeMode="contain"
              />
            ) : (
              <>
                <Ionicons
                  name="camera-outline"
                  size={40}
                  color={colors.green}
                />
                <Text style={{ color: colors.text, fontWeight: "600" }}>
                  Добавить до 10 фотографий
                </Text>
                <Text style={{ color: colors.muted, fontSize: 12 }}>
                  Без обрезки · до 5 МБ на фото
                </Text>
              </>
            )}
          </Pressable>
          {picking && <ActivityIndicator color={colors.green} />}
          <Text style={{ color: colors.muted }}>
            Выбрано {assets.length} из 10 · первое фото — обложка
          </Text>
          {assets.length > 0 && (
            <ScrollView horizontal contentContainerStyle={{ gap: 12 }}>
              {assets.map((photo, index) => (
                <View key={photo.uri + index} style={{ width: 110, gap: 5 }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Посмотреть фото ${index + 1}`}
                    onPress={() => {
                      Keyboard.dismiss();
                      setPreviewIndex(index);
                    }}
                  >
                    <Image
                      source={{ uri: photo.uri }}
                      style={{
                        width: 110,
                        height: 110,
                        backgroundColor: colors.field,
                      }}
                      resizeMode="contain"
                    />
                  </Pressable>
                  <Pressable
                    disabled={saving || picking}
                    onPress={() =>
                      setAssets((current) =>
                        current.filter((_, position) => position !== index),
                      )
                    }
                    style={{ paddingVertical: 8 }}
                  >
                    <Text style={{ color: colors.danger }}>
                      Убрать {index + 1}
                    </Text>
                  </Pressable>
                  {index > 0 && (
                    <Pressable
                      disabled={saving || picking}
                      onPress={() =>
                        setAssets((current) => [
                          current[index],
                          ...current.filter(
                            (_, position) => position !== index,
                          ),
                        ])
                      }
                      style={{ paddingVertical: 8 }}
                    >
                      <Text style={{ color: colors.green }}>На обложку</Text>
                    </Pressable>
                  )}
                </View>
              ))}
            </ScrollView>
          )}
          {asset && (
            <Pressable
              disabled={saving}
              accessibilityRole="button"
              onPress={() => setAssets([])}
            >
              <Text style={{ color: colors.danger }}>
                Убрать все фотографии
              </Text>
            </Pressable>
          )}
          <View style={{ flexDirection: "row", gap: 8 }}>
            {listingTypes.map((option) => (
              <WAChip
                key={option.key}
                borderRadius={0}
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
              inputAccessoryViewID={
                Platform.OS === "ios" ? "listing-create-keyboard" : undefined
              }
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
          <View style={{ gap: 8 }}>
            <Text style={{ color: colors.text, fontWeight: "600" }}>
              Адрес объявления
            </Text>
            <TextInput
              accessibilityLabel="Адрес объявления"
              value={address}
              onChangeText={setAddress}
              editable={!saving}
              maxLength={255}
              placeholder="Если отличается от адреса магазина"
              placeholderTextColor={colors.muted}
              style={inputStyle}
            />
          </View>
          <LocationField
            latitude={point.latitude}
            longitude={point.longitude}
            disabled={saving}
            onChange={(latitude, longitude) =>
              setPoint({ latitude, longitude })
            }
          />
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
            disabled={saving || picking || !title.trim()}
            onPress={() => void publish()}
            style={{
              padding: 17,
              borderRadius: 0,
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
      <PhotoGallery
        images={assets.map((photo) => photo.uri)}
        index={previewIndex}
        onClose={() => setPreviewIndex(null)}
      />
      <KeyboardDoneBar id="listing-create-keyboard" />
    </KeyboardAvoidingView>
  );
}

import { useState, type ReactNode } from "react";
import {
  Image,
  Linking,
  Modal,
  Pressable,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSocialTheme } from "./social-ui";
import { WAIconButton } from "./whatsapp-ui";
import { mediaUrl } from "../services/api";
import type { BusinessPhoto, BusinessProfile } from "../services/types";
import { LocationSummary } from "./LocationField";

const photoSections = [
  { type: "portfolio", label: "Товары и работы" },
  { type: "office", label: "Фотографии магазина" },
] as const;

export default function BusinessProfileDetails({
  profile,
  children,
  editor,
}: {
  profile: BusinessProfile;
  children: ReactNode;
  editor?: {
    busy: boolean;
    changeCover: () => void;
    changeAvatar: () => void;
    addPhoto: (type: BusinessPhoto["type"]) => void;
    removePhoto: (photo: BusinessPhoto) => void;
  };
}) {
  const { palette, ui } = useSocialTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const photoSize = (Math.min(width, 760) - 56) / 3;
  const [preview, setPreview] = useState<{
    url: string;
    photo?: BusinessPhoto;
  } | null>(null);
  const [linkError, setLinkError] = useState("");
  const links = [
    {
      name: "Instagram",
      icon: "logo-instagram" as const,
      url: profile.instagram,
    },
    {
      name: "Telegram",
      icon: "paper-plane-outline" as const,
      url: profile.telegram,
    },
    { name: "WhatsApp", icon: "logo-whatsapp" as const, url: profile.whatsapp },
  ];
  const openLink = async (url: string) => {
    setLinkError("");
    try {
      await Linking.openURL(url);
    } catch {
      setLinkError("Не удалось открыть ссылку.");
    }
  };

  return (
    <>
      {(profile.cover_image || editor) && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            editor ? "Изменить обложку магазина" : "Открыть обложку магазина"
          }
          disabled={editor?.busy}
          onPress={() => {
            if (editor) editor.changeCover();
            else if (profile.cover_image)
              setPreview({ url: profile.cover_image });
          }}
          style={{
            height: 210,
            backgroundColor: palette.field,
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
          }}
        >
          {profile.cover_image ? (
            <Image
              source={{ uri: mediaUrl(profile.cover_image) }}
              style={{ width: "100%", height: "100%" }}
              resizeMode="cover"
            />
          ) : (
            <>
              <Ionicons name="image-outline" size={30} color={palette.muted} />
              <Text style={ui.text}>Добавить обложку магазина</Text>
            </>
          )}
        </Pressable>
      )}
      <View style={{ padding: 20, backgroundColor: palette.panel, gap: 14 }}>
        <View style={ui.row}>
          <Pressable
            accessibilityRole={editor ? "button" : undefined}
            accessibilityLabel={
              editor ? "Изменить логотип магазина" : undefined
            }
            disabled={!editor || editor.busy}
            onPress={editor?.changeAvatar}
            style={{
              width: 66,
              height: 66,
              borderRadius: 16,
              backgroundColor: palette.field,
              overflow: "hidden",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {profile.avatar_url ? (
              <Image
                source={{ uri: mediaUrl(profile.avatar_url) }}
                style={{ width: 66, height: 66 }}
              />
            ) : (
              <Ionicons
                name={editor ? "camera-outline" : "storefront-outline"}
                size={28}
                color={palette.green}
              />
            )}
          </Pressable>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[ui.title, { fontSize: 25 }]}>
              {profile.business_name}
            </Text>
            {!!profile.business_type && (
              <Text style={ui.muted}>{profile.business_type}</Text>
            )}
            {!!profile.business_category && (
              <Text style={ui.muted}>{profile.business_category}</Text>
            )}
          </View>
        </View>
        {!!profile.business_description && (
          <Text style={[ui.text, { lineHeight: 23 }]}>
            {profile.business_description}
          </Text>
        )}
        <LocationSummary
          latitude={profile.location_lat}
          longitude={profile.location_lng}
          address={profile.address}
        />
        {!!profile.address && (
          <View style={ui.row}>
            <Ionicons name="location-outline" size={22} color={palette.green} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={ui.muted}>Адрес</Text>
              <Text selectable style={ui.text}>
                {profile.address}
              </Text>
            </View>
          </View>
        )}
        {!!profile.business_hours && (
          <View style={ui.row}>
            <Ionicons name="time-outline" size={22} color={palette.green} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={ui.muted}>Часы работы</Text>
              <Text style={ui.text}>{profile.business_hours}</Text>
            </View>
          </View>
        )}
        {!!profile.website && (
          <Text selectable style={ui.text}>
            {profile.website}
          </Text>
        )}
        {links.some((link) => link.url) && (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {links.map(
              ({ name, icon, url }) =>
                url && (
                  <Pressable
                    key={name}
                    accessibilityRole="link"
                    accessibilityLabel={name}
                    onPress={() => void openLink(url)}
                    style={[ui.chip, ui.row, { gap: 6 }]}
                  >
                    <Ionicons name={icon} size={18} color={palette.green} />
                    <Text style={ui.text}>{name}</Text>
                  </Pressable>
                ),
            )}
          </View>
        )}
        {!!linkError && (
          <Text accessibilityRole="alert" style={ui.error}>
            {linkError}
          </Text>
        )}
        {children}
      </View>
      {photoSections.map(({ type, label }) => {
        const photos = profile.photos.filter((photo) => photo.type === type);
        if (!editor && !photos.length) return null;
        return (
          <View key={type} style={{ padding: 20, gap: 12 }}>
            <View style={ui.row}>
              <Text style={[ui.title, { flex: 1, fontSize: 18 }]}>{label}</Text>
              {editor && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Добавить фото · ${label}`}
                  disabled={editor.busy}
                  onPress={() => editor.addPhoto(type)}
                >
                  <Text style={{ color: palette.green }}>Добавить</Text>
                </Pressable>
              )}
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {photos.map((photo) => (
                <Pressable
                  key={photo.id}
                  accessibilityRole="button"
                  accessibilityLabel={photo.caption || "Открыть фото магазина"}
                  onPress={() => setPreview({ url: photo.url, photo })}
                  style={{ width: photoSize, gap: 5 }}
                >
                  <Image
                    source={{ uri: mediaUrl(photo.url) }}
                    style={{
                      width: photoSize,
                      height: photoSize,
                      borderRadius: 10,
                      backgroundColor: palette.field,
                    }}
                  />
                  {!!photo.caption && (
                    <Text style={ui.muted}>{photo.caption}</Text>
                  )}
                </Pressable>
              ))}
            </View>
          </View>
        );
      })}
      {preview && (
        <Modal animationType="fade" onRequestClose={() => setPreview(null)}>
          <View
            style={[
              ui.screen,
              { paddingTop: insets.top + 12, paddingBottom: insets.bottom },
            ]}
          >
            <View
              style={[
                ui.row,
                { justifyContent: "space-between", paddingHorizontal: 16 },
              ]}
            >
              <WAIconButton
                name="close"
                label="Закрыть фотографию"
                onPress={() => setPreview(null)}
              />
              {editor && preview.photo && (
                <WAIconButton
                  name="trash-outline"
                  label="Удалить фотографию"
                  onPress={() => {
                    const photo = preview.photo;
                    setPreview(null);
                    if (photo) editor.removePhoto(photo);
                  }}
                />
              )}
            </View>
            <Image
              source={{ uri: mediaUrl(preview.url) }}
              style={{ flex: 1 }}
              resizeMode="contain"
            />
          </View>
        </Modal>
      )}
    </>
  );
}

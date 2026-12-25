import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useAppTheme } from "../../contexts/AppThemeContext";
import { useAuth } from "../../contexts/AuthContext";
import { useStatusFeed } from "../../contexts/StatusFeedContext";
import { errorMessage, listingsAPI, mediaUrl } from "../../services/api";
import { formatListingPrice, listingTypes } from "../../services/listings";
import type { ListingItem, StatusGroup } from "../../services/types";
import { StatusAvatar, WAIconButton } from "../../components/whatsapp-ui";
import StatusViewer from "../../components/StatusViewer";
import PhotoGallery from "../../components/PhotoGallery";
import { LocationSummary } from "../../components/LocationField";

export default function ListingDetailsScreen() {
  const { listingId } = useLocalSearchParams<{ listingId: string }>();
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const feed = useStatusFeed();
  const insets = useSafeAreaInsets();
  const [listing, setListing] = useState<ListingItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [viewing, setViewing] = useState<StatusGroup | null>(null);
  const [photoIndex, setPhotoIndex] = useState<number | null>(null);
  const photos = (
    listing?.images?.length
      ? listing.images
      : listing?.image
        ? [listing.image]
        : []
  ).map(mediaUrl);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      setListing(null);
      void listingsAPI
        .get(Number(listingId))
        .then(
          (response) => {
            if (active) {
              setListing(response.data);
              setError("");
            }
          },
          (error) => {
            if (active)
              setError(
                errorMessage(error, "Объявление недоступно или удалено."),
              );
          },
        )
        .finally(() => {
          if (active) setLoading(false);
        });
      void feed.refresh();
      return () => {
        active = false;
      };
    }, [listingId, reload, feed.refresh]),
  );
  const seller = listing?.user;
  const mine = !!seller && seller.id === user?.id;
  const group = feed.groups.find((group) => group.user.id === seller?.id);
  const closeViewer = useCallback(() => {
    setViewing(null);
    void feed.refresh();
  }, [feed.refresh]);
  const profile = () => {
    if (!seller) return;
    if (!user) router.push("/login");
    else
      router.push({
        pathname: "/profile/[userId]",
        params: { userId: seller.id },
      });
  };
  const write = () => {
    if (!seller) return;
    if (!user) router.push("/login");
    else
      router.push({
        pathname: "/chat/[userId]",
        params: {
          userId: seller.id,
          name: seller.name,
        },
      });
  };
  const openBusiness = () => {
    if (!seller) return;
    router.push({
      pathname: "/business/[userId]",
      params: { userId: seller.id },
    });
  };
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          paddingHorizontal: 16,
          paddingTop: insets.top + 12,
          paddingBottom: 12,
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
            fontSize: 21,
            fontWeight: "600",
            flex: 1,
          }}
        >
          Объявление
        </Text>
        {mine && <Text style={{ color: colors.green }}>Ваше объявление</Text>}
      </View>
      {loading ? (
        <ActivityIndicator style={{ marginTop: 50 }} color={colors.green} />
      ) : !listing ? (
        <View style={{ padding: 24, gap: 18 }}>
          <Text style={{ color: colors.errorText }}>{error}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => setReload((value) => value + 1)}
          >
            <Text style={{ color: colors.green }}>Попробовать ещё раз</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <ScrollView
            contentContainerStyle={{
              paddingBottom: 28,
              width: "100%",
              maxWidth: 850,
              alignSelf: "center",
            }}
          >
            {photos.length ? (
              <View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Посмотреть фотографии объявления"
                  onPress={() => setPhotoIndex(0)}
                >
                  <Image
                    source={{ uri: photos[0] }}
                    style={{
                      width: "100%",
                      aspectRatio: 4 / 3,
                      backgroundColor: colors.field,
                    }}
                    resizeMode="contain"
                  />
                  <Text
                    style={{
                      color: colors.text,
                      backgroundColor: colors.panel,
                      padding: 12,
                      textAlign: "center",
                    }}
                  >
                    Фото 1 из {photos.length} · Нажмите для просмотра
                  </Text>
                </Pressable>
                {photos.length > 1 && (
                  <ScrollView
                    horizontal
                    contentContainerStyle={{ gap: 8, padding: 12 }}
                  >
                    {photos.map((uri, index) => (
                      <Pressable
                        key={uri + index}
                        accessibilityRole="button"
                        accessibilityLabel={`Фото ${index + 1} объявления`}
                        onPress={() => setPhotoIndex(index)}
                      >
                        <Image
                          source={{ uri }}
                          style={{
                            width: 82,
                            height: 82,
                            backgroundColor: colors.field,
                          }}
                          resizeMode="contain"
                        />
                      </Pressable>
                    ))}
                  </ScrollView>
                )}
              </View>
            ) : (
              <View
                style={{
                  height: 150,
                  marginHorizontal: 16,
                  borderRadius: 18,
                  backgroundColor: colors.panel,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name="image-outline" size={46} color={colors.muted} />
                <Text style={{ color: colors.muted, marginTop: 8 }}>
                  Без фотографии
                </Text>
              </View>
            )}
            <View style={{ padding: 20, gap: 12 }}>
              <Text
                style={{ color: colors.green, fontSize: 30, fontWeight: "700" }}
              >
                {formatListingPrice(listing.price)}
              </Text>
              <Text
                selectable
                style={{
                  color: colors.text,
                  fontSize: 24,
                  lineHeight: 31,
                  fontWeight: "700",
                }}
              >
                {listing.title}
              </Text>
              <Text style={{ color: colors.muted }}>
                {listingTypes.find((type) => type.key === listing.type)
                  ?.label || "Объявление"}
                {listing.city ? " · " + listing.city : ""} ·{" "}
                {new Date(listing.created_at).toLocaleDateString("ru-RU")}
              </Text>
              <LocationSummary
                latitude={listing.location_lat}
                longitude={listing.location_lng}
                address={listing.address}
              />
              {!!seller?.business_name && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Открыть бизнес-профиль"
                  onPress={openBusiness}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                    padding: 12,
                    borderRadius: 14,
                    backgroundColor: colors.panel,
                  }}
                >
                  {seller.business_avatar_url ? (
                    <Image
                      source={{ uri: mediaUrl(seller.business_avatar_url) }}
                      style={{ width: 38, height: 38, borderRadius: 9 }}
                    />
                  ) : (
                    <Ionicons
                      name="storefront-outline"
                      size={25}
                      color={colors.green}
                    />
                  )}
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text
                      style={{
                        color: colors.text,
                        fontWeight: "600",
                        fontSize: 17,
                      }}
                    >
                      {seller.business_name}
                    </Text>
                    <Text style={{ color: colors.green }}>
                      Профиль магазина
                    </Text>
                  </View>
                  <Ionicons
                    name="chevron-forward"
                    size={20}
                    color={colors.green}
                  />
                </Pressable>
              )}
              {!!listing.description && (
                <View style={{ marginTop: 12, gap: 10 }}>
                  <Text
                    style={{
                      color: colors.text,
                      fontSize: 19,
                      fontWeight: "600",
                    }}
                  >
                    Описание
                  </Text>
                  <Text
                    selectable
                    style={{ color: colors.text, fontSize: 16, lineHeight: 25 }}
                  >
                    {listing.description}
                  </Text>
                </View>
              )}
            </View>
            {seller && (
              <View
                style={{
                  marginHorizontal: 16,
                  padding: 18,
                  backgroundColor: colors.panel,
                  borderRadius: 20,
                  gap: 16,
                }}
              >
                <Text style={{ color: colors.muted, fontSize: 13 }}>
                  Автор объявления
                </Text>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                  }}
                >
                  <StatusAvatar
                    person={seller}
                    group={group}
                    token={feed.token}
                    size={62}
                    onPress={() => (group ? setViewing(group) : profile())}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Открыть профиль автора"
                    onPress={profile}
                    style={{ flex: 1, gap: 4 }}
                  >
                    <Text
                      style={{
                        color: colors.text,
                        fontSize: 20,
                        fontWeight: "600",
                      }}
                    >
                      {seller.name}
                    </Text>
                  </Pressable>
                  <Ionicons
                    name="chevron-forward"
                    size={20}
                    color={colors.muted}
                  />
                </View>
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={profile}
                    style={{
                      padding: 12,
                      backgroundColor: colors.field,
                      borderRadius: 14,
                      flex: 1,
                      alignItems: "center",
                    }}
                  >
                    <Text style={{ color: colors.text }}>Профиль автора</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Статусы автора"
                    disabled={!!user && !mine && !group && !feed.error}
                    onPress={() => {
                      if (!user) router.push("/login");
                      else if (mine) router.push("/statuses");
                      else if (group) setViewing(group);
                      else void feed.refresh();
                    }}
                    style={{
                      padding: 12,
                      backgroundColor: colors.field,
                      borderRadius: 14,
                      flex: 1,
                      alignItems: "center",
                    }}
                  >
                    <Text
                      style={{
                        color: group || mine ? colors.green : colors.muted,
                        textAlign: "center",
                      }}
                    >
                      {mine
                        ? "Мои статусы"
                        : group
                          ? `Статусы · ${group.statuses.length}`
                          : !user
                            ? "Войти и смотреть статусы"
                            : feed.error
                              ? "Обновить статусы"
                              : feed.loading
                                ? "Загрузка статусов…"
                                : "Нет доступных статусов"}
                    </Text>
                  </Pressable>
                </View>
                {seller.business_name &&
                  (seller.business_type ||
                    seller.business_description ||
                    seller.address ||
                    seller.business_hours ||
                    seller.website) && (
                    <View
                      style={{
                        gap: 12,
                        borderTopWidth: 1,
                        borderTopColor: colors.line,
                        paddingTop: 16,
                      }}
                    >
                      {!!seller.business_type && (
                        <Text style={{ color: colors.green }}>
                          {seller.business_type}
                        </Text>
                      )}
                      {!!seller.business_description && (
                        <Text style={{ color: colors.text, lineHeight: 22 }}>
                          {seller.business_description}
                        </Text>
                      )}
                      {!!seller.address && (
                        <Text
                          selectable
                          style={{ color: colors.text, lineHeight: 22 }}
                        >
                          Адрес · {seller.address}
                        </Text>
                      )}
                      {!!seller.business_hours && (
                        <Text style={{ color: colors.text }}>
                          Часы работы · {seller.business_hours}
                        </Text>
                      )}
                      {!!seller.website && (
                        <Text selectable style={{ color: colors.muted }}>
                          Сайт · {seller.website}
                        </Text>
                      )}
                    </View>
                  )}
              </View>
            )}
          </ScrollView>
          {seller && (
            <View
              style={{
                borderTopWidth: 1,
                borderTopColor: colors.line,
                padding: 16,
                paddingBottom: Math.max(16, insets.bottom),
                backgroundColor: colors.panel,
              }}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  mine ? "Управлять бизнес-профилем" : "Написать автору"
                }
                onPress={() => (mine ? router.push("/business") : write())}
                style={{
                  flexDirection: "row",
                  gap: 10,
                  justifyContent: "center",
                  alignItems: "center",
                  padding: 16,
                  backgroundColor: colors.green,
                  borderRadius: 26,
                }}
              >
                <Ionicons
                  name={mine ? "storefront-outline" : "chatbubble-outline"}
                  size={22}
                  color={colors.onAccent}
                />
                <Text
                  style={{
                    color: colors.onAccent,
                    fontSize: 17,
                    fontWeight: "700",
                  }}
                >
                  {mine
                    ? "Управлять бизнес-профилем"
                    : user
                      ? "Написать автору"
                      : "Войти и написать автору"}
                </Text>
              </Pressable>
            </View>
          )}
        </>
      )}
      <StatusViewer
        group={viewing}
        token={feed.token}
        mine={false}
        onClose={closeViewer}
        onViewed={feed.markViewed}
      />
      <PhotoGallery
        images={photos}
        index={photoIndex}
        onClose={() => setPhotoIndex(null)}
      />
    </View>
  );
}

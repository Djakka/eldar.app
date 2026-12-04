import { Image, Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useAppTheme } from "../contexts/AppThemeContext";
import { useAuth } from "../contexts/AuthContext";
import { useStatusFeed } from "../contexts/StatusFeedContext";
import { mediaUrl } from "../services/api";
import { formatListingPrice, listingTypes } from "../services/listings";
import type { ListingItem, StatusGroup } from "../services/types";
import { StatusAvatar } from "./whatsapp-ui";

export default function ListingCard({
  item,
  width,
  layout,
  onPress,
  onViewStatus,
}: {
  item: ListingItem;
  width: number;
  layout: "grid" | "list";
  onPress: () => void;
  onViewStatus: (group: StatusGroup) => void;
}) {
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const feed = useStatusFeed();
  const seller = item.user;
  const group = feed.groups.find((group) => group.user.id === seller?.id);
  const profile = () => {
    if (!seller) return;
    if (seller.business_name)
      router.push({
        pathname: "/business/[userId]",
        params: { userId: seller.id },
      });
    else if (!user) router.push("/login");
    else
      router.push({
        pathname: "/profile/[userId]",
        params: { userId: seller.id },
      });
  };
  const list = layout === "list";
  return (
    <View
      style={{
        width,
        backgroundColor: colors.panel,
        borderRadius: 18,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: colors.line,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={"Открыть объявление " + item.title}
        onPress={onPress}
        style={{ flexDirection: list ? "row" : "column" }}
      >
        <View
          style={{
            backgroundColor: colors.field,
            width: list ? 112 : "100%",
            height: list ? 125 : 158,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {item.image ? (
            <Image
              source={{ uri: mediaUrl(item.image) }}
              style={{ width: "100%", height: "100%" }}
              resizeMode="cover"
            />
          ) : (
            <Ionicons name="image-outline" size={38} color={colors.muted} />
          )}
        </View>
        <View style={{ padding: 12, flex: list ? 1 : undefined, gap: 5 }}>
          <Text
            numberOfLines={1}
            style={{ color: colors.green, fontSize: 19, fontWeight: "700" }}
          >
            {formatListingPrice(item.price)}
          </Text>
          <Text
            numberOfLines={2}
            style={{
              color: colors.text,
              fontSize: 16,
              fontWeight: "600",
              minHeight: list ? undefined : 40,
            }}
          >
            {item.title}
          </Text>
          <Text numberOfLines={1} style={{ color: colors.muted, fontSize: 12 }}>
            {listingTypes.find((type) => type.key === item.type)?.label ||
              "Объявление"}
            {item.city ? " · " + item.city : ""}
          </Text>
        </View>
      </Pressable>
      {seller && (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            padding: 10,
            borderTopWidth: 0.5,
            borderTopColor: colors.line,
          }}
        >
          <StatusAvatar
            person={seller}
            group={group}
            token={feed.token}
            size={34}
            onPress={() => (group ? onViewStatus(group) : profile())}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              seller.business_name
                ? "Профиль магазина " + seller.business_name
                : "Профиль автора " + seller.name
            }
            onPress={profile}
            style={{ flex: 1, gap: 2 }}
          >
            <Text
              numberOfLines={1}
              style={{ color: colors.text, fontSize: 12, fontWeight: "500" }}
            >
              {seller.business_name || seller.name}
            </Text>
            {!!seller.business_name && (
              <Text
                numberOfLines={1}
                style={{ color: colors.muted, fontSize: 11 }}
              >
                {seller.name}
              </Text>
            )}
          </Pressable>
        </View>
      )}
    </View>
  );
}

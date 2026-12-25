import { useMemo, memo, type ComponentProps } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Person, StatusGroup } from "../services/types";
import { useAppTheme, type AppColors } from "../contexts/AppThemeContext";
import StatusMediaImage from "./StatusMediaImage";
const createStyles = (wa: AppColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: wa.bg },
    title: {
      fontSize: 36,
      fontWeight: "700",
      letterSpacing: -0.9,
      color: wa.text,
    },
    text: { color: wa.text, fontSize: 16 },
    muted: { color: wa.muted, fontSize: 14 },
    row: { flexDirection: "row", alignItems: "center" },
    section: {
      color: wa.muted,
      fontSize: 16,
      fontWeight: "600",
      paddingHorizontal: 20,
      paddingTop: 25,
      paddingBottom: 12,
      backgroundColor: wa.bg,
    },
    error: {
      color: wa.errorText,
      padding: 14,
      marginHorizontal: 20,
      borderRadius: 12,
      backgroundColor: wa.errorBg,
    },
    empty: {
      color: wa.muted,
      fontSize: 15,
      lineHeight: 23,
      padding: 30,
      textAlign: "center",
    },
    input: {
      backgroundColor: wa.field,
      color: wa.text,
      padding: 14,
      borderRadius: 14,
      fontSize: 16,
    },
    button: {
      padding: 15,
      backgroundColor: wa.green,
      alignItems: "center",
      borderRadius: 25,
    },
    separator: { height: StyleSheet.hairlineWidth, backgroundColor: wa.line },
  });
export function useWhatsAppTheme() {
  const { colors: wa } = useAppTheme();
  const w = useMemo(() => createStyles(wa), [wa]);
  return { wa, w };
}
export function WAIconButton({
  name,
  label,
  onPress,
  green = false,
  size = 40,
  borderRadius = size / 2,
}: {
  name: ComponentProps<typeof Ionicons>["name"];
  label: string;
  onPress: () => void;
  green?: boolean;
  size?: number;
  borderRadius?: number;
}) {
  const { wa, w } = useWhatsAppTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={name === "chevron-back" || name === "arrow-back" ? 10 : 4}
      style={{
        width:
          name === "chevron-back" || name === "arrow-back"
            ? Math.max(48, size)
            : size,
        height:
          name === "chevron-back" || name === "arrow-back"
            ? Math.max(48, size)
            : size,
        borderRadius,
        backgroundColor: green ? wa.green : wa.panel,
        borderWidth: green ? 0 : 1,
        borderColor: wa.line,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Ionicons
        name={name}
        size={
          name === "chevron-back" || name === "arrow-back"
            ? 30
            : size > 38
              ? 24
              : 19
        }
        color={green ? wa.onAccent : wa.text}
      />
    </Pressable>
  );
}
export function WAHeader({
  title,
  children,
  right,
  onMore,
  moreBorderRadius,
}: {
  title: string;
  children?: React.ReactNode;
  right?: React.ReactNode;
  onMore: () => void;
  moreBorderRadius?: number;
}) {
  const { wa, w } = useWhatsAppTheme();

  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        paddingTop: insets.top + 12,
        paddingHorizontal: 20,
        backgroundColor: wa.bg,
        gap: 17,
        paddingBottom: 10,
      }}
    >
      <View
        style={[w.row, { justifyContent: "space-between", paddingBottom: 0 }]}
      >
        <WAIconButton
          name="ellipsis-horizontal"
          label="Меню"
          onPress={onMore}
          borderRadius={moreBorderRadius}
        />
        <View style={[w.row, { gap: 12 }]}>{right}</View>
      </View>
      <Text accessibilityRole="header" style={w.title}>
        {title}
      </Text>
      {children}
    </View>
  );
}
export function WASearch({
  value,
  onChangeText,
  placeholder = "Поиск",
  action,
  borderRadius = 26,
}: {
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  action?: React.ReactNode;
  borderRadius?: number;
}) {
  const { wa, w } = useWhatsAppTheme();

  return (
    <View
      style={[
        w.row,
        {
          backgroundColor: wa.field,
          borderRadius,
          paddingHorizontal: 13,
          height: 46,
          gap: 9,
        },
      ]}
    >
      <Ionicons name="search" color={wa.muted} size={21} />
      <TextInput
        accessibilityLabel={placeholder}
        placeholder={placeholder}
        placeholderTextColor={wa.muted}
        value={value}
        onChangeText={onChangeText}
        style={{ flex: 1, color: wa.text, fontSize: 17, paddingVertical: 8 }}
        maxLength={100}
        autoCapitalize="none"
        clearButtonMode="while-editing"
      />
      {action}
    </View>
  );
}
export function WAChip({
  label,
  active,
  onPress,
  borderRadius = 22,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  borderRadius?: number;
}) {
  const { wa, w } = useWhatsAppTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={{
        paddingHorizontal: 14,
        paddingVertical: 7,
        borderRadius,
        borderWidth: 1,
        borderColor: active ? wa.greenBorder : wa.line,
        backgroundColor: active ? wa.greenDark : wa.panel,
      }}
    >
      <Text
        style={{
          color: active ? wa.selectedText : wa.muted,
          fontSize: 15,
          fontWeight: "600",
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
export function ago(value?: string) {
  if (!value) return "";
  const minutes = Math.max(
    0,
    Math.floor((Date.now() - new Date(value).getTime()) / 60000),
  );
  if (minutes < 1) return "Только что";
  if (minutes < 60) return minutes + " мин. назад";
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours + " ч. назад";
  if (hours < 48) return "Вчера";
  return new Date(value).toLocaleDateString("ru-RU");
}
export function chatTime(value: string) {
  const date = new Date(value);
  const today = new Date();
  if (date.toDateString() === today.toDateString())
    return date.toLocaleTimeString("ru-RU", {
      hour: "2-digit",
      minute: "2-digit",
    });
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  return date.toDateString() === yesterday.toDateString()
    ? "Вчера"
    : date.toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
}
export const StatusAvatar = memo(function StatusAvatar({
  person,
  group,
  token = "",
  size = 62,
  thumbnail = false,
  onPress,
}: {
  person: Person;
  group?: StatusGroup;
  token?: string;
  size?: number;
  thumbnail?: boolean;
  onPress: () => void;
}) {
  const { wa, w } = useWhatsAppTheme();

  const statuses = group?.statuses || [];
  const ring = statuses.length > 0;
  const inset = ring ? 5 : 2;
  const preview = thumbnail
    ? statuses.find((s) => s.type === "image")
    : undefined;
  const uri = preview?.media_url || person.avatar_url;
  const pieces = useMemo(() => {
    if (statuses.length <= 1) return [];
    const count = Math.min(statuses.length, 24);
    const gap = Math.min(9, (360 / count) * 0.2);
    const span = 360 / count - gap;
    return Array.from({ length: count }, (_, index) => {
      const status = statuses[Math.floor((index * statuses.length) / count)];
      const color = status.is_viewed ? wa.viewed : wa.green;
      return (
        <View
          key={index}
          pointerEvents="none"
          style={{
            position: "absolute",
            width: size,
            height: size,
            transform: [{ rotate: (index * 360) / count + gap / 2 + "deg" }],
          }}
        >
          <View
            style={{
              position: "absolute",
              right: 0,
              width: size / 2,
              height: size,
              overflow: "hidden",
            }}
          >
            <View
              style={{
                position: "absolute",
                left: -size / 2,
                width: size,
                height: size,
                borderRadius: size / 2,
                borderWidth: 2.5,
                borderColor: "transparent",
                borderTopColor: color,
                borderRightColor: color,
                transform: [{ rotate: span - 135 + "deg" }],
              }}
            />
          </View>
        </View>
      );
    });
  }, [statuses, size]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        (ring ? "Посмотреть статус " : "Открыть профиль ") + person.name
      }
      onPress={onPress}
      style={{
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {statuses.length === 1 && (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: 2.5,
            borderColor: statuses[0].is_viewed ? wa.viewed : wa.green,
          }}
        />
      )}
      {pieces}
      {uri ? (
        <StatusMediaImage
          uri={uri}
          token={token}
          protectedMedia={!!preview}
          style={{
            width: size - inset * 2,
            height: size - inset * 2,
            borderRadius: size / 2,
            backgroundColor: wa.panel,
          }}
        />
      ) : (
        <View
          style={{
            width: size - inset * 2,
            height: size - inset * 2,
            borderRadius: size / 2,
            backgroundColor: wa.avatar,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text
            style={{
              color: wa.avatarText,
              fontSize: size * 0.36,
              fontWeight: "500",
            }}
          >
            {person.name?.charAt(0).toUpperCase()}
          </Text>
        </View>
      )}
    </Pressable>
  );
});

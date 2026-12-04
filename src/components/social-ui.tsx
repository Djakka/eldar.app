import { useMemo } from "react";
import { useAppTheme, type AppColors } from "../contexts/AppThemeContext";
import {
  Text,
  TouchableOpacity,
  View,
  StyleSheet,
  TextInput,
  Image,
} from "react-native";
import { mediaUrl } from "../services/api";
import type { Person } from "../services/types";
const createPalette = (colors: AppColors) => ({
  ...colors,
  white: colors.text,
});
const createStyles = (palette: ReturnType<typeof createPalette>) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: palette.bg },
    header: {
      paddingTop: 50,
      padding: 16,
      backgroundColor: palette.panel,
      gap: 12,
    },
    title: { color: palette.white, fontSize: 23, fontWeight: "700" },
    text: { color: palette.white, fontSize: 15 },
    muted: { color: palette.muted, fontSize: 13 },
    row: { flexDirection: "row", alignItems: "center", gap: 12 },
    input: {
      backgroundColor: palette.field,
      color: palette.white,
      padding: 12,
      borderRadius: 12,
    },
    button: {
      backgroundColor: palette.green,
      padding: 12,
      borderRadius: 12,
      alignItems: "center",
    },
    chip: {
      backgroundColor: palette.field,
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderRadius: 18,
    },
    error: {
      padding: 14,
      backgroundColor: palette.errorBg,
      color: palette.errorText,
    },
    empty: { color: palette.muted, textAlign: "center", padding: 32 },
  });
export function useSocialTheme() {
  const { colors } = useAppTheme();
  return useMemo(() => {
    const palette = createPalette(colors);
    return { palette, ui: createStyles(palette) };
  }, [colors]);
}
export function SearchField(props: {
  value: string;
  onChangeText: (s: string) => void;
  placeholder: string;
}) {
  const { palette, ui } = useSocialTheme();

  return (
    <TextInput
      {...props}
      placeholderTextColor={palette.muted}
      style={ui.input}
      maxLength={100}
      autoCapitalize="none"
      clearButtonMode="while-editing"
    />
  );
}
export function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const { palette, ui } = useSocialTheme();

  return (
    <TouchableOpacity
      onPress={onPress}
      style={[ui.chip, active && { backgroundColor: palette.green }]}
    >
      <Text style={{ color: active ? palette.onAccent : palette.white }}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}
export function Avatar({ person }: { person: Person }) {
  const { palette, ui } = useSocialTheme();

  return person.avatar_url ? (
    <Image
      source={{ uri: mediaUrl(person.avatar_url) }}
      style={{ width: 48, height: 48, borderRadius: 24 }}
    />
  ) : (
    <View
      style={{
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: palette.avatar,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ color: palette.avatarText, fontSize: 22 }}>
        {person.name?.charAt(0).toUpperCase()}
      </Text>
    </View>
  );
}

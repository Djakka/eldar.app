import { router } from "expo-router";
import { Keyboard, Pressable, Text } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useAppTheme } from "../contexts/AppThemeContext";

export default function BackButton({
  onPress,
  label = "Назад",
}: {
  onPress?: () => void;
  label?: string;
}) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={() => {
        Keyboard.dismiss();
        if (onPress) onPress();
        else if (router.canGoBack()) router.back();
        else router.replace("/");
      }}
      style={{
        minWidth: 76,
        minHeight: 48,
        flexDirection: "row",
        alignItems: "center",
        gap: 2,
        paddingRight: 8,
      }}
    >
      <Ionicons name="chevron-back" color={colors.green} size={30} />
      <Text style={{ color: colors.green, fontSize: 16 }}>Назад</Text>
    </Pressable>
  );
}

import {
  InputAccessoryView,
  Keyboard,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";
import { useAppTheme } from "../contexts/AppThemeContext";
export default function KeyboardDoneBar({ id }: { id: string }) {
  const { colors } = useAppTheme();
  if (Platform.OS !== "ios") return null;
  return (
    <InputAccessoryView nativeID={id} backgroundColor={colors.panel}>
      <View
        style={{
          flexDirection: "row",
          justifyContent: "flex-end",
          paddingHorizontal: 12,
          borderTopWidth: 1,
          borderTopColor: colors.line,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Скрыть клавиатуру"
          onPress={Keyboard.dismiss}
          style={{ padding: 14 }}
        >
          <Text
            style={{ color: colors.green, fontWeight: "600", fontSize: 17 }}
          >
            Готово
          </Text>
        </Pressable>
      </View>
    </InputAccessoryView>
  );
}

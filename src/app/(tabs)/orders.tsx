import { useAppTheme } from "../../contexts/AppThemeContext";
import { View, Text } from "react-native";
export default function OrdersScreen() {
  const { colors } = useAppTheme();

  return (
    <View
      style={{
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: colors.bg,
      }}
    >
      <Text style={{ color: colors.text }}>Orders</Text>
    </View>
  );
}

import Ionicons from "@expo/vector-icons/Ionicons";
import { Tabs } from "expo-router";
import { View, type ColorValue } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useWhatsAppTheme } from "../../components/whatsapp-ui";
export default function TabsLayout() {
  const { wa, w } = useWhatsAppTheme();

  const insets = useSafeAreaInsets();
  const icon = (name: keyof typeof Ionicons.glyphMap) =>
    function TabIcon({
      focused,
      color,
    }: {
      focused: boolean;
      color: ColorValue;
    }) {
      return (
        <View
          style={{
            width: 46,
            height: 29,
            borderRadius: 18,
            backgroundColor: focused ? wa.field : "transparent",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name={name} size={24} color={color} />
        </View>
      );
    };
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: wa.text,
        tabBarInactiveTintColor: wa.muted,
        tabBarStyle: {
          position: "absolute",
          backgroundColor: wa.panel,
          borderTopWidth: 0,
          borderWidth: 1,
          borderColor: wa.line,
          borderRadius: 35,
          marginHorizontal: 14,
          bottom: Math.max(10, insets.bottom),
          height: 70,
          paddingTop: 8,
          paddingBottom: 8,
          elevation: 0,
        },
        tabBarLabelStyle: { fontSize: 10, fontWeight: "500", marginTop: 2 },
        sceneStyle: { backgroundColor: wa.bg },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: "Чаты", tabBarIcon: icon("chatbubbles-outline") }}
      />
      <Tabs.Screen
        name="statuses"
        options={{
          title: "Статус",
          tabBarIcon: icon("radio-outline"),
          tabBarButtonTestID: "tab-statuses",
        }}
      />
      <Tabs.Screen
        name="catalog"
        options={{
          title: "Каталог",
          tabBarIcon: icon("grid-outline"),
          tabBarButtonTestID: "tab-catalog",
        }}
      />
      <Tabs.Screen
        name="business"
        options={{ title: "Бизнес", tabBarIcon: icon("business-outline") }}
      />
      <Tabs.Screen name="orders" options={{ href: null }} />
      <Tabs.Screen
        name="profile"
        options={{ title: "Вы", tabBarIcon: icon("person-circle-outline") }}
      />
      <Tabs.Screen name="messages" options={{ href: null }} />
    </Tabs>
  );
}

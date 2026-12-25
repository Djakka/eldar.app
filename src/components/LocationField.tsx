import { useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  Linking,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSocialTheme } from "./social-ui";
import {
  currentCoordinates,
  mapUrl,
  validCoordinates,
} from "../services/location";
import { errorMessage } from "../services/api";

export function LocationSummary({
  latitude,
  longitude,
  address,
}: {
  latitude?: unknown;
  longitude?: unknown;
  address?: string | null;
}) {
  const { palette, ui } = useSocialTheme();
  const [error, setError] = useState("");
  const coordinates = validCoordinates(latitude, longitude);
  if (!coordinates && !address?.trim()) return null;
  return (
    <View style={{ gap: 6 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Открыть местоположение на карте"
        style={[ui.row, { paddingVertical: 12 }]}
        onPress={() => {
          const url = coordinates
            ? mapUrl(coordinates)
            : "https://www.google.com/maps/search/?api=1&query=" +
              encodeURIComponent(address!.trim());
          void Linking.openURL(url).catch(() =>
            setError("Не удалось открыть карту."),
          );
        }}
      >
        <Ionicons name="location-outline" color={palette.green} size={26} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text
            style={{ color: palette.green, fontWeight: "600", fontSize: 16 }}
          >
            Открыть на карте
          </Text>
          <Text style={ui.muted}>
            {address ||
              (coordinates &&
                `${coordinates.latitude.toFixed(6)}, ${coordinates.longitude.toFixed(6)}`)}
          </Text>
        </View>
      </Pressable>
      {!!error && <Text style={ui.error}>{error}</Text>}
    </View>
  );
}

export default function LocationField({
  latitude,
  longitude,
  onChange,
  disabled = false,
}: {
  latitude: string;
  longitude: string;
  onChange: (latitude: string, longitude: string) => void;
  disabled?: boolean;
}) {
  const { palette, ui } = useSocialTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <View style={{ gap: 10 }}>
      <Text style={[ui.text, { fontWeight: "600" }]}>Геолокация</Text>
      <Text style={ui.muted}>
        Добавьте точку на карте с телефона или укажите координаты вручную.
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Определить местоположение"
        disabled={disabled || busy}
        style={ui.button}
        onPress={() => {
          void (async () => {
            Keyboard.dismiss();
            setBusy(true);
            setError("");
            try {
              const coordinates = await currentCoordinates();
              onChange(
                coordinates.latitude.toFixed(6),
                coordinates.longitude.toFixed(6),
              );
            } catch (error) {
              setError(
                errorMessage(error, "Не удалось определить местоположение."),
              );
            } finally {
              setBusy(false);
            }
          })();
        }}
      >
        {busy ? (
          <ActivityIndicator color={palette.onAccent} />
        ) : (
          <Text style={{ color: palette.onAccent, fontWeight: "600" }}>
            Определить местоположение
          </Text>
        )}
      </Pressable>
      <View style={[ui.row, { alignItems: "flex-start" }]}>
        <View style={{ flex: 1, gap: 5 }}>
          <Text style={ui.muted}>Широта</Text>
          <TextInput
            accessibilityLabel="Широта"
            value={latitude}
            onChangeText={(value) =>
              onChange(value.replace(",", "."), longitude)
            }
            keyboardType="numbers-and-punctuation"
            returnKeyType="done"
            onSubmitEditing={Keyboard.dismiss}
            editable={!disabled && !busy}
            placeholder="43.318"
            placeholderTextColor={palette.muted}
            style={ui.input}
          />
        </View>
        <View style={{ flex: 1, gap: 5 }}>
          <Text style={ui.muted}>Долгота</Text>
          <TextInput
            accessibilityLabel="Долгота"
            value={longitude}
            onChangeText={(value) =>
              onChange(latitude, value.replace(",", "."))
            }
            keyboardType="numbers-and-punctuation"
            returnKeyType="done"
            onSubmitEditing={Keyboard.dismiss}
            editable={!disabled && !busy}
            placeholder="45.698"
            placeholderTextColor={palette.muted}
            style={ui.input}
          />
        </View>
      </View>
      {!!error && (
        <Text accessibilityRole="alert" style={ui.error}>
          {error}
        </Text>
      )}
      <LocationSummary latitude={latitude} longitude={longitude} />
      {(latitude || longitude) && (
        <Pressable
          accessibilityRole="button"
          disabled={disabled || busy}
          onPress={() => onChange("", "")}
          style={{ paddingVertical: 10 }}
        >
          <Text style={{ color: palette.green }}>Убрать геолокацию</Text>
        </Pressable>
      )}
    </View>
  );
}

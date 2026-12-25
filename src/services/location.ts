import * as Location from "expo-location";
import { Linking } from "react-native";

export type Coordinates = { latitude: number; longitude: number };
export function validCoordinates(
  lat: unknown,
  lng: unknown,
): Coordinates | null {
  if (
    lat === null ||
    lat === undefined ||
    lat === "" ||
    lng === null ||
    lng === undefined ||
    lng === ""
  )
    return null;
  const latitude = Number(lat),
    longitude = Number(lng);
  return Number.isFinite(latitude) &&
    Math.abs(latitude) <= 90 &&
    Number.isFinite(longitude) &&
    Math.abs(longitude) <= 180
    ? { latitude, longitude }
    : null;
}
export const mapUrl = ({ latitude, longitude }: Coordinates) =>
  `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;

export async function currentCoordinates(): Promise<Coordinates> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted)
    throw new Error(
      "Разрешите геолокацию в настройках телефона или укажите координаты вручную.",
    );
  if (!(await Location.hasServicesEnabledAsync()))
    throw new Error(
      "Включите геолокацию на телефоне или укажите координаты вручную.",
    );
  const last = await Location.getLastKnownPositionAsync({
    maxAge: 60000,
    requiredAccuracy: 200,
  });
  if (last) return last.coords;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const position = await Promise.race([
      Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () =>
            reject(
              new Error(
                "Не удалось определить местоположение. Попробуйте ещё раз или укажите координаты вручную.",
              ),
            ),
          20000,
        );
      }),
    ]);
    return position.coords;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export const openLocation = (coordinates: Coordinates) =>
  Linking.openURL(mapUrl(coordinates));

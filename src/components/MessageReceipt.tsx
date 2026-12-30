import Ionicons from "@expo/vector-icons/Ionicons";
import { useAppTheme } from "../contexts/AppThemeContext";

export default function MessageReceipt({
  readAt,
  messageId,
  size = 16,
}: {
  readAt: string | null;
  messageId: number;
  size?: number;
}) {
  const { dark } = useAppTheme();
  return (
    <Ionicons
      name={readAt ? "checkmark-done" : "checkmark"}
      size={size}
      color={
        readAt ? (dark ? "#53BDEB" : "#087CB0") : dark ? "#A4B5BE" : "#637781"
      }
      accessibilityRole="image"
      accessibilityLabel={readAt ? "Прочитано" : "Отправлено, не прочитано"}
      testID={`${readAt ? "message-read" : "message-sent"}-${messageId}`}
    />
  );
}

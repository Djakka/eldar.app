import {
  KeyboardAvoidingView,
  Platform,
  type KeyboardAvoidingViewProps,
} from "react-native";
import useKeyboardVisible from "../hooks/useKeyboardVisible";

export default function KeyboardScreen(
  props: Omit<KeyboardAvoidingViewProps, "behavior" | "enabled">,
) {
  const keyboardVisible = useKeyboardVisible();
  return (
    <KeyboardAvoidingView
      {...props}
      behavior="padding"
      enabled={Platform.OS === "ios" || keyboardVisible}
    />
  );
}

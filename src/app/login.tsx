import { useAppTheme } from "../contexts/AppThemeContext";
import { router } from "expo-router";
import { useState } from "react";
import {
  Alert,
  Image,
  InputAccessoryView,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuth } from "../contexts/AuthContext";

const KEYBOARD_ACCESSORY_ID = "youder-login-keyboard";

export default function LoginScreen() {
  const { colors } = useAppTheme();

  const { sendCode, verifyCode } = useAuth();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSendCode = async () => {
    Keyboard.dismiss();
    const cleanPhone = phone.replace(/[^0-9]/g, "");
    if (cleanPhone.length < 7) {
      Alert.alert("Error", "Enter valid phone");
      return;
    }
    setLoading(true);
    try {
      await sendCode(cleanPhone);
      setCodeSent(true);
      Alert.alert("Code", "8844 (test)");
    } catch (error: any) {
      Alert.alert(
        "Error",
        error?.response?.data?.message || "Failed to send code",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyCode = async () => {
    Keyboard.dismiss();
    const cleanPhone = phone.replace(/[^0-9]/g, "");
    if (code.length !== 4) {
      Alert.alert("Error", "Enter 4-digit code");
      return;
    }
    setLoading(true);
    try {
      await verifyCode(cleanPhone, code);
      router.replace("/");
    } catch (error: any) {
      Alert.alert("Ошибка", error?.response?.data?.message || "Неверный код");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{
        flex: 1,
        backgroundColor: colors.bg,
      }}
    >
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          paddingHorizontal: 24,
          paddingVertical: 40,
        }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <View style={{ alignItems: "center", marginBottom: 48 }}>
          <Image
            source={require("../../assets/images/youder-icon.png")}
            accessibilityLabel="Логотип Youder"
            style={{
              width: 96,
              height: 96,
              backgroundColor: "#ffffff",
              borderRadius: 22,
              marginBottom: 16,
            }}
          />
          <Text
            style={{
              color: colors.text,
              fontSize: 28,
              fontWeight: "bold",
              marginBottom: 8,
            }}
          >
            Youder
          </Text>
          <Text style={{ color: colors.muted }}>Enter your phone number</Text>
        </View>

        {!codeSent ? (
          <>
            <View
              style={{
                backgroundColor: colors.panel,
                borderRadius: 12,
                padding: 24,
                marginBottom: 24,
              }}
            >
              <Text
                style={{ color: colors.muted, fontSize: 14, marginBottom: 8 }}
              >
                Phone
              </Text>
              <TextInput
                testID="login-phone"
                style={{
                  backgroundColor: colors.field,
                  color: colors.text,
                  borderRadius: 8,
                  paddingHorizontal: 16,
                  paddingVertical: 14,
                  fontSize: 18,
                }}
                placeholder="+7 (999) 123-45-67"
                placeholderTextColor={colors.muted}
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                inputAccessoryViewID={
                  Platform.OS === "ios" ? KEYBOARD_ACCESSORY_ID : undefined
                }
              />
            </View>
            <TouchableOpacity
              style={{
                paddingVertical: 16,
                borderRadius: 12,
                backgroundColor: loading ? colors.muted : colors.green,
              }}
              onPress={handleSendCode}
              disabled={loading}
            >
              <Text
                style={{
                  color: colors.text,
                  textAlign: "center",
                  fontWeight: "bold",
                  fontSize: 18,
                }}
              >
                {loading ? "Sending..." : "Send Code"}
              </Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <View
              style={{
                backgroundColor: colors.panel,
                borderRadius: 12,
                padding: 24,
                marginBottom: 24,
              }}
            >
              <Text
                style={{ color: colors.muted, fontSize: 14, marginBottom: 8 }}
              >
                Verification Code
              </Text>
              <TextInput
                testID="login-code"
                style={{
                  backgroundColor: colors.field,
                  color: colors.text,
                  borderRadius: 8,
                  paddingHorizontal: 16,
                  paddingVertical: 14,
                  fontSize: 24,
                  textAlign: "center",
                  letterSpacing: 8,
                }}
                placeholder="0000"
                placeholderTextColor={colors.muted}
                value={code}
                onChangeText={setCode}
                keyboardType="number-pad"
                inputAccessoryViewID={
                  Platform.OS === "ios" ? KEYBOARD_ACCESSORY_ID : undefined
                }
                maxLength={4}
              />
            </View>
            <TouchableOpacity
              style={{
                paddingVertical: 16,
                borderRadius: 12,
                marginBottom: 12,
                backgroundColor: loading ? colors.muted : colors.green,
              }}
              onPress={handleVerifyCode}
              disabled={loading}
            >
              <Text
                style={{
                  color: colors.text,
                  textAlign: "center",
                  fontWeight: "bold",
                  fontSize: 18,
                }}
              >
                {loading ? "Verifying..." : "Verify Code"}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                Keyboard.dismiss();
                setCodeSent(false);
                setCode("");
              }}
            >
              <Text style={{ textAlign: "center", color: colors.muted }}>
                Change phone number
              </Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
      {Platform.OS === "ios" && (
        <InputAccessoryView
          nativeID={KEYBOARD_ACCESSORY_ID}
          backgroundColor={colors.panel}
        >
          <View
            style={{
              flexDirection: "row",
              justifyContent: "flex-end",
              borderTopWidth: 1,
              borderTopColor: colors.field,
              paddingHorizontal: 12,
            }}
          >
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Скрыть клавиатуру"
              testID="login-keyboard-done"
              onPress={Keyboard.dismiss}
              style={{ paddingHorizontal: 16, paddingVertical: 14 }}
            >
              <Text
                style={{ color: colors.green, fontWeight: "600", fontSize: 17 }}
              >
                Готово
              </Text>
            </TouchableOpacity>
          </View>
        </InputAccessoryView>
      )}
    </KeyboardAvoidingView>
  );
}

import { useLocalSearchParams } from "expo-router";
import ChatScreen from "../../components/ChatScreen";

export default function DirectChatRoute() {
  const { userId, name } = useLocalSearchParams<{
    userId: string;
    name?: string;
  }>();
  return <ChatScreen key={userId} chatId={Number(userId)} name={name} />;
}

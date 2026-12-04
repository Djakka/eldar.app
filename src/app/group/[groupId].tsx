import { useLocalSearchParams } from "expo-router";
import ChatScreen from "../../components/ChatScreen";

export default function GroupChatRoute() {
  const { groupId, name } = useLocalSearchParams<{
    groupId: string;
    name?: string;
  }>();
  return (
    <ChatScreen key={groupId} chatId={Number(groupId)} name={name} isGroup />
  );
}

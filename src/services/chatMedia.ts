import type { ChatMediaType, ChatMessage } from "./types";

export const mediaLabels: Record<ChatMediaType, string> = {
  image: "Фото",
  video: "Видео",
  voice: "Голосовое сообщение",
};

export function chatPreview(message: ChatMessage) {
  const label = message.attachment && mediaLabels[message.attachment.type];
  return label
    ? message.text
      ? `${label} · ${message.text}`
      : label
    : message.text;
}

export function audioTime(milliseconds: number) {
  const seconds = Math.floor(Math.max(0, milliseconds) / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

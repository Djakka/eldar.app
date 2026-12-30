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

export function mergeChatMessages(
  previous: ChatMessage[],
  items: ChatMessage[],
  readIds: number[],
  acknowledgedAt = new Date().toISOString(),
) {
  const map = new Map(previous.map((message) => [message.id, message]));
  for (const message of items) {
    const stored = map.get(message.id);
    map.set(message.id, {
      ...stored,
      ...message,
      read_at: stored?.read_at || message.read_at,
    });
  }
  const read = new Set(readIds);
  return [...map.values()]
    .map((message) =>
      message.is_mine && read.has(message.id) && !message.read_at
        ? { ...message, read_at: acknowledgedAt }
        : message,
    )
    .sort((a, b) => b.id - a.id);
}

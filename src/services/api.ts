import AsyncStorage from "@react-native-async-storage/async-storage";
import axios from "axios";
import { API_URL } from "../config/api";
import type {
  BusinessFields,
  BusinessPhoto,
  BusinessProfile,
  ChatMediaDraft,
  ChatMessage,
  GroupConversation,
  ListingItem,
  MessagePage,
  PersonalProfile,
  Visibility,
} from "./types";

const api = axios.create({
  baseURL: API_URL,
  timeout: 20000,
  headers: { Accept: "application/json", "Content-Type": "application/json" },
});

api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem("auth_token");
  if (token && !config.headers.Authorization)
    config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const businessAPI = {
  getProfile: (userId: number) =>
    api.get<BusinessProfile>(`/business/${userId}`),
  getMine: () => api.get<BusinessProfile>("/business/me"),
  updateProfile: (data: BusinessFields) =>
    api.put<{ profile: BusinessProfile }>("/business/profile", data),
  uploadCover: (formData: FormData) =>
    api.post<{ cover_image: string }>("/business/cover", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
  uploadAvatar: (formData: FormData) =>
    api.post<{ avatar_url: string }>("/business/avatar", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
  addPhoto: (formData: FormData) =>
    api.post<BusinessPhoto>("/business/photos", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
  deletePhoto: (id: number) => api.delete(`/business/photos/${id}`),
};

export const listingsAPI = {
  getAll: (params?: {
    search?: string;
    type?: string;
    sort?: string;
    city?: string;
    min_price?: string;
    max_price?: string;
  }) => api.get<ListingItem[]>("/listings", { params }),
  get: (id: number) => api.get<ListingItem>(`/listings/${id}`),
  create: (data: FormData) =>
    api.post<ListingItem>("/listings", data, {
      timeout: 120000,
      headers: { "Content-Type": "multipart/form-data" },
    }),
};

export const authAPI = {
  sendCode: (phone: string) => api.post("/send-code", { phone }),
  verifyCode: (phone: string, code: string) =>
    api.post("/verify-code", { phone, code }),
  getUser: (token?: string) =>
    api.get(
      "/user",
      token ? { headers: { Authorization: `Bearer ${token}` } } : undefined,
    ),
  logout: (token?: string) =>
    api.post(
      "/logout",
      undefined,
      token ? { headers: { Authorization: `Bearer ${token}` } } : undefined,
    ),
  updateProfile: (data: any) => api.put("/profile", data),
};

export const statusAPI = {
  getAll: (params?: { search?: string; category_id?: number }) =>
    api.get("/statuses", { params }),
  getCategories: () => api.get("/categories"),
  update: (
    id: number,
    data: { visibility: Visibility; excluded_user_ids: number[] },
  ) => api.patch("/statuses/" + id, data),
  getMy: () => api.get("/statuses/my"),
  createBatch: (formData: FormData) =>
    api.post("/statuses/batch", formData, {
      timeout: 180000,
      headers: { "Content-Type": "multipart/form-data" },
    }),
  create: (formData: FormData) =>
    api.post("/statuses", formData, {
      timeout: 120000,
      headers: { "Content-Type": "multipart/form-data" },
    }),
  delete: (id: number) => api.delete(`/statuses/${id}`),
  markAsViewed: (statusId: number) => api.post(`/statuses/${statusId}/view`),
  getViews: (statusId: number) => api.get(`/statuses/${statusId}/views`),
};

function sendChatMessage(
  url: string,
  text: string,
  clientId: string,
  receiverId?: number,
  draft?: ChatMediaDraft | null,
) {
  if (!draft) {
    return api.post<ChatMessage>(url, {
      receiver_id: receiverId,
      text,
      client_id: clientId,
    });
  }
  const form = new FormData();
  form.append("text", text);
  form.append("client_id", clientId);
  form.append("type", draft.type);
  if (receiverId !== undefined) form.append("receiver_id", String(receiverId));
  if (draft.duration_ms) form.append("duration_ms", String(draft.duration_ms));
  if (draft.file) form.append("file", draft.file, draft.name);
  else
    form.append("file", {
      uri: draft.uri,
      name: draft.name,
      type: draft.mime,
    } as unknown as Blob);
  return api.post<ChatMessage>(url, form, {
    headers: { "Content-Type": "multipart/form-data" },
    timeout: 180000,
  });
}

export const messageAPI = {
  getConversations: () => api.get("/conversations"),
  deleteConversation: (userId: number) =>
    api.delete(`/conversations/${userId}`),
  getMessages: (
    userId: number,
    params?: {
      after_id?: number;
      before_id?: number;
      receipt_after_id?: number;
    },
  ) => api.get<MessagePage>(`/messages/${userId}`, { params }),
  send: (
    receiverId: number,
    text: string,
    clientId: string,
    draft?: ChatMediaDraft | null,
  ) => sendChatMessage("/messages", text, clientId, receiverId, draft),
  getUnreadCount: () => api.get("/messages-unread-count"),
  getSuggested: () => api.get("/suggested"),
  searchUsers: (params: { search?: string; filter?: string }) =>
    api.get("/search-users", { params }),
};

export const userAPI = {
  getProfile: (userId: number) => api.get<PersonalProfile>(`/users/${userId}`),
  getAll: (search?: string) =>
    api.get("/users", { params: search ? { search } : {} }),
};

export const groupAPI = {
  getAll: () => api.get<GroupConversation[]>("/groups"),
  get: (id: number) => api.get<GroupConversation>(`/groups/${id}`),
  create: (name: string, memberIds: number[], clientId: string) =>
    api.post<GroupConversation>("/groups", {
      name,
      member_ids: memberIds,
      client_id: clientId,
    }),
  getMessages: (
    groupId: number,
    params?: {
      after_id?: number;
      before_id?: number;
      receipt_after_id?: number;
    },
  ) => api.get<MessagePage>(`/groups/${groupId}/messages`, { params }),
  send: (
    groupId: number,
    text: string,
    clientId: string,
    draft?: ChatMediaDraft | null,
  ) =>
    sendChatMessage(
      `/groups/${groupId}/messages`,
      text,
      clientId,
      undefined,
      draft,
    ),
};

export const friendAPI = {
  getAll: () => api.get("/friends"),
  request: (userId: number) => api.post("/friends/" + userId),
  accept: (id: number) => api.put("/friends/" + id + "/accept"),
  remove: (id: number) => api.delete("/friends/" + id),
};
export const errorMessage = (
  error: any,
  fallback = "Не удалось загрузить данные. Проверьте соединение.",
) => {
  const validation = error?.response?.data?.errors;
  if (validation)
    return Object.values(validation).flat().slice(0, 3).join("\n");
  if (error?.response?.status === 413)
    return "Файлы слишком большие. Выберите меньше файлов или уменьшите их размер.";
  return (
    error?.response?.data?.message ||
    (error instanceof Error &&
    !axios.isAxiosError(error) &&
    /[А-Яа-яЁё]/.test(error.message)
      ? error.message
      : fallback)
  );
};
export const mediaUrl = (url: string) =>
  url.replace(/^https?:\/\/[^/]+/, API_URL.replace(/\/api$/, ""));
export default api;

export type Person = {
  id: number;
  name: string;
  phone?: string;
  business_name?: string;
  business_type?: string;
  avatar_url?: string;
  is_online?: boolean;
  account_status?: string;
};
export type Friendship = {
  id: number;
  status: "pending" | "accepted";
  direction: "incoming" | "outgoing";
  user: Person;
};
export type Category = { id: number; name: string };
export type Visibility = "public" | "friends" | "except" | "hidden";
export type StatusItem = {
  id: number;
  type: "image" | "video";
  media_url: string;
  caption?: string;
  duration: number;
  created_at: string;
  expires_at: string;
  categories: Category[];
  visibility?: Visibility;
  excluded_user_ids?: number[];
  views_count?: number;
  is_viewed?: boolean;
};
export type StatusGroup = {
  user: Person;
  statuses: StatusItem[];
  has_new_statuses: boolean;
};
export type ChatMediaType = "image" | "video" | "voice";
export type ChatMediaDraft = {
  type: ChatMediaType;
  uri: string;
  name: string;
  mime: string;
  file?: Blob;
  duration_ms?: number;
};
export type ChatAttachment = {
  type: ChatMediaType;
  url: string;
  duration_ms: number | null;
};
export type ChatMessage = {
  id: number;
  client_id: string | null;
  text: string;
  is_mine: boolean;
  created_at: string;
  read_at: string | null;
  sender?: Person;
  attachment?: ChatAttachment | null;
};
export type GroupConversation = {
  id: number;
  name: string;
  creator_id: number;
  created_at: string;
  members: Person[];
  last_message: ChatMessage | null;
  unread_count: number;
};
export type Conversation = {
  user: Person;
  last_message: ChatMessage;
  unread_count: number;
};
export type MessagePage = {
  messages: ChatMessage[];
  has_more: boolean;
  read_message_ids: number[];
};
export type ListingSeller = Person & {
  business_avatar_url?: string | null;
  business_description?: string | null;
  address?: string | null;
  business_hours?: string | null;
  website?: string | null;
};
export type ListingItem = {
  id: number;
  title: string;
  description: string | null;
  price: string | number | null;
  city: string | null;
  type: string;
  image: string | null;
  images?: string[];
  address?: string | null;
  location_lat?: string | number | null;
  location_lng?: string | number | null;
  created_at: string;
  user: ListingSeller | null;
};
export type PersonalProfile = Person & {
  bio?: string | null;
  has_business_profile: boolean;
};
export type BusinessFields = {
  business_name: string;
  business_type: string;
  business_description: string;
  business_category: string;
  address: string;
  business_hours: string;
  website: string;
  instagram: string;
  telegram: string;
  whatsapp: string;
  location_lat: string;
  location_lng: string;
};
export type BusinessPhoto = {
  id: number;
  url: string;
  type: "portfolio" | "office";
  caption: string | null;
};
export type BusinessProfile = {
  [Field in keyof BusinessFields]: string | null;
} & {
  id: number;
  name: string;
  avatar_url: string | null;
  cover_image: string | null;
  photos: BusinessPhoto[];
};

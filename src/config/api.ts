function getApiUrl() {
  const configuredUrl = process.env.EXPO_PUBLIC_API_URL;
  if (configuredUrl) return configuredUrl.replace(/\/$/, "");

  return "https://151.248.122.155/api";
}

export const API_URL = getApiUrl();
export const BASE_URL = API_URL.replace("/api", "");
export const STORAGE_URL = API_URL.replace("/api", "/storage");

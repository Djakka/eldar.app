import { Platform } from 'react-native';

function getApiUrl() {
    const configuredUrl = process.env.EXPO_PUBLIC_API_URL;
    if (configuredUrl) return configuredUrl.replace(/\/$/, '');

    if (Platform.OS === 'android') return 'http://10.0.2.2:8875/api';
    if (Platform.OS === 'ios') return 'http://localhost:8875/api';
    return 'http://localhost:8875/api';
}

export const API_URL = getApiUrl();
export const BASE_URL = API_URL.replace('/api', '');
export const STORAGE_URL = API_URL.replace('/api', '/storage');

export type SettingsTabId = 'account' | 'appearance' | 'player' | 'audio' | 'info' | 'youtube';

export interface SettingsTab {
  id: SettingsTabId;
  label: string;
  icon: string;
}

export interface YouTubeDeviceAuthStatus {
  status: 'idle' | 'pending' | 'success' | 'error';
  userCode?: string;
  verificationUrl?: string;
  error?: string;
}

export interface YouTubeStatusResponse {
  hasCookies: boolean;
  hasPoToken: boolean;
  hasVisitorData: boolean;
  hasOauth: boolean;
  deviceAuth: YouTubeDeviceAuthStatus;
}

export type YouTubeConfigKey = 'cookies' | 'poToken' | 'visitorData' | 'oauth';

export interface YouTubeStatusCardItem {
  key: YouTubeConfigKey;
  icon: string;
  labelKey: string;
  isConfigured: boolean;
}

export interface YouTubeDeviceCodeResponse {
  status: string;
  userCode?: string;
  verificationUrl?: string;
  error?: string;
}

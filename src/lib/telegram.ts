type TelegramWebApp = {
  ready: () => void;
  expand: () => void;
  close: () => void;
  initDataUnsafe?: {
    user?: {
      id?: number;
      first_name?: string;
      username?: string;
    };
  };
  HapticFeedback?: {
    notificationOccurred?: (type: 'success' | 'warning' | 'error') => void;
    impactOccurred?: (style: 'light' | 'medium' | 'heavy') => void;
  };
  showPopup?: (params: { title?: string; message: string; buttons?: Array<{ type: 'ok' | 'close' }> }) => void;
};

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebApp;
    };
  }
}

export function getTelegramWebApp() {
  if (typeof window === 'undefined') return undefined;
  return window.Telegram?.WebApp;
}

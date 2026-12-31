export type AnalyticsEventName =
  | 'quiz_step'
  | 'quiz_complete'
  | 'similar_search'
  | 'compare_open'
  | 'affiliate_click'
  | 'preset_click'
  | 'share_link'
  | 'share_card_download'
  | 'rotation_build'
  | 'view_mode_switch'
  | 'catalog_view_mode'
  | 'share_whatsapp'
  | 'price_history_window'
  | 'price_target_simulate'
  | 'duel_complete'
  | 'watchlist_save_target'
  | 'pwa_install_click';

export type AnalyticsPayload = Record<string, string | number | boolean | null | undefined>;

declare global {
  interface Window {
    umami?: { track: (name: string, data?: AnalyticsPayload) => void };
    plausible?: (name: string, opts?: { props?: AnalyticsPayload }) => void;
    gtag?: (command: string, name: string, params?: AnalyticsPayload) => void;
  }
}

export function trackEvent(name: AnalyticsEventName, payload: AnalyticsPayload = {}): void {
  if (typeof window === 'undefined') return;

  const provider = process.env.NEXT_PUBLIC_ANALYTICS_PROVIDER;

  if (provider === 'umami' && window.umami) {
    window.umami.track(name, payload);
    return;
  }

  if (provider === 'plausible' && window.plausible) {
    window.plausible(name, { props: payload });
    return;
  }

  if (provider === 'ga4' && window.gtag) {
    window.gtag('event', name, payload);
    return;
  }

  if (process.env.NODE_ENV === 'development') {
    console.debug(`[SaranSepatu Analytics] ${name}`, payload);
  }
}

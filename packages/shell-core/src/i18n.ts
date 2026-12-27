export type TranslationDict = Record<string, string>;

const RTL_LOCALES = new Set(['ar', 'ur', 'he', 'fa']);

export interface I18nManagerOptions {
  locale?: string;
  fallbackLocale?: string;
  dictionaries?: Record<string, TranslationDict>;
  rootElement?: HTMLElement | null;
}

export class I18nManager {
  private locale: string;
  private readonly fallbackLocale: string;
  private readonly dictionaries = new Map<string, TranslationDict>();
  private readonly rootElement: HTMLElement | null;

  constructor(options: I18nManagerOptions = {}) {
    this.fallbackLocale = (options.fallbackLocale ?? 'en').toLowerCase();
    this.locale = (options.locale ?? this.fallbackLocale).toLowerCase();
    this.rootElement = options.rootElement ?? null;
    if (options.dictionaries) {
      for (const [loc, dict] of Object.entries(options.dictionaries)) {
        this.register(loc, dict);
      }
    }
    this.applyDirection();
  }

  register(locale: string, dict: TranslationDict): void {
    const key = locale.trim().toLowerCase();
    const existing = this.dictionaries.get(key) ?? {};
    this.dictionaries.set(key, { ...existing, ...dict });
  }

  setLocale(locale: string): void {
    this.locale = locale.trim().toLowerCase() || this.fallbackLocale;
    this.applyDirection();
  }

  getLocale(): string {
    return this.locale;
  }

  isRtl(locale?: string): boolean {
    const target = (locale ?? this.locale).trim().toLowerCase();
    const base = target.split('-')[0] ?? target;
    return RTL_LOCALES.has(base);
  }

  t(key: string, params?: Record<string, string | number>): string {
    const base = this.locale.split('-')[0] ?? this.locale;
    const raw =
      this.dictionaries.get(this.locale)?.[key] ??
      this.dictionaries.get(base)?.[key] ??
      this.dictionaries.get(this.fallbackLocale)?.[key] ??
      key;
    if (!params) return raw;
    return raw.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, token: string) =>
      token in params ? String(params[token]) : `{{${token}}}`
    );
  }

  private applyDirection(): void {
    const el =
      this.rootElement ??
      (typeof document !== 'undefined'
        ? (document.documentElement as unknown as HTMLElement)
        : null);
    if (!el || typeof el.setAttribute !== 'function') return;
    el.setAttribute('lang', this.locale);
    el.setAttribute('dir', this.isRtl(this.locale) ? 'rtl' : 'ltr');
  }
}

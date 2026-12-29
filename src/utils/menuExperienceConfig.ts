import { Language, MenuCategory, MenuItem } from '../types/cafe';

export type LocalizedTextMap = Record<Language, string>;

export type BannerLinkType = 'none' | 'category' | 'item' | 'url';

export interface MarqueeBannerItem {
  id: string;
  imageUrl: string;
  title: LocalizedTextMap;
  linkType: BannerLinkType;
  linkTarget: string;
  sortOrder: number;
  isActive: boolean;
}

export interface AnnouncementTickerConfig {
  enabled: boolean;
  scrollSpeedSeconds: number;
  bgColor: string;
  textColor: string;
  messages: LocalizedTextMap[];
}

export type MoodId = 'refreshing' | 'coffee' | 'energy' | 'sweet';

export interface MoodCategoryDef {
  id: MoodId;
  emoji: string;
  label: LocalizedTextMap;
  subtitle: LocalizedTextMap;
  categoryIds: string[];
  featuredItemIds: string[];
}

export interface MoodPickerConfig {
  enabled: boolean;
  title: LocalizedTextMap;
  subtitle: LocalizedTextMap;
  bestSellerItemIds: string[];
  moods: MoodCategoryDef[];
}

export interface MenuExperienceConfig {
  bannerScrollSpeedSeconds: number;
  bannersEnabled: boolean;
  banners: MarqueeBannerItem[];
  ticker: AnnouncementTickerConfig;
  moodPicker: MoodPickerConfig;
  updatedAt?: unknown;
}

export const MENU_EXPERIENCE_STORAGE_KEY = 'freshly_menu_experience_v1';
export const MOOD_PICKER_DISMISS_KEY = 'freshly_mood_picker_dismissed_v1';

/**
 * Mandatory category display order requested for Celiano:
 * 1) Hot Drinks
 * 2) Iced Coffee
 * 3) Milkshakes
 * 4+) All remaining categories in their existing relative order.
 */
export const CATEGORY_PRIORITY_IDS: readonly string[] = [
  'hot_drinks',
  'iced_coffee',
  'milkshake',
];

export function sortCategoriesByPriority(categories: MenuCategory[]): MenuCategory[] {
  const priorityMap = new Map<string, number>();
  CATEGORY_PRIORITY_IDS.forEach((id, idx) => priorityMap.set(id, idx));

  return [...categories].sort((a, b) => {
    const pa = priorityMap.has(a.id) ? (priorityMap.get(a.id) as number) : CATEGORY_PRIORITY_IDS.length + 1;
    const pb = priorityMap.has(b.id) ? (priorityMap.get(b.id) as number) : CATEGORY_PRIORITY_IDS.length + 1;
    if (pa !== pb) return pa - pb;
    return (a.sortOrder ?? 999) - (b.sortOrder ?? 999);
  });
}

export function getLocalizedText(
  map: Partial<LocalizedTextMap> | undefined,
  lang: Language,
  fallback = ''
): string {
  if (!map) return fallback;
  const direct = map[lang];
  if (typeof direct === 'string' && direct.trim()) return direct.trim();
  if (typeof map.en === 'string' && map.en.trim()) return map.en.trim();
  if (typeof map.ar === 'string' && map.ar.trim()) return map.ar.trim();
  for (const key of ['fr', 'de', 'ru'] as Language[]) {
    const v = map[key];
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return fallback;
}

export const DEFAULT_MENU_EXPERIENCE: MenuExperienceConfig = {
  bannersEnabled: true,
  bannerScrollSpeedSeconds: 34,
  banners: [
    {
      id: 'bnr_hot_signature',
      imageUrl: '/freshly-images/hd_spanish_latte.webp?v=celiano3',
      title: {
        en: 'Signature Hot Coffee — Brewed Fresh',
        ar: 'مشروبات القهوة الساخنة — محضّرة طازجاً',
        fr: 'Café Chaud Signature — Fraîchement Préparé',
        de: 'Signature Heißkaffee — Frisch Gebrüht',
        ru: 'Фирменный горячий кофе — свежесваренный',
      },
      linkType: 'category',
      linkTarget: 'hot_drinks',
      sortOrder: 1,
      isActive: true,
    },
    {
      id: 'bnr_iced_coffee',
      imageUrl: '/freshly-images/ic_spanish.webp?v=celiano3',
      title: {
        en: 'Iced Coffee Favorites — Chilled to Perfection',
        ar: 'أفضل مشروبات الآيس كوفي المثلجة',
        fr: 'Cafés Glacés — Fraîcheur Absolue',
        de: 'Eiskaffee-Favoriten — Perfekt Gekühlt',
        ru: 'Хиты айс кофе — идеальная прохлада',
      },
      linkType: 'category',
      linkTarget: 'iced_coffee',
      sortOrder: 2,
      isActive: true,
    },
    {
      id: 'bnr_milkshakes',
      imageUrl: '/freshly-images/ms_pistachio.webp?v=celiano3',
      title: {
        en: 'Creamy Milkshakes — Pistachio, Oreo & More',
        ar: 'ميلك شيك كريمي — بيستاشيو، أوريو وأكثر',
        fr: 'Milkshakes Onctueux — Pistache, Oreo & Plus',
        de: 'Cremige Milchshakes — Pistazie, Oreo & Mehr',
        ru: 'Нежные милкшейки — фисташка, Oreo и другое',
      },
      linkType: 'category',
      linkTarget: 'milkshake',
      sortOrder: 3,
      isActive: true,
    },
    {
      id: 'bnr_mojito_fresh',
      imageUrl: '/freshly-images/mj_blue_ocean.webp?v=celiano3',
      title: {
        en: 'Blue Ocean Mojito — Instant Refreshment',
        ar: 'موهيتو بلو أوشن — انتعاش فوري',
        fr: 'Mojito Blue Ocean — Fraîcheur Instantanée',
        de: 'Blue Ocean Mojito — Sofortige Erfrischung',
        ru: 'Мохито Blue Ocean — мгновенная свежесть',
      },
      linkType: 'category',
      linkTarget: 'mojito',
      sortOrder: 4,
      isActive: true,
    },
    {
      id: 'bnr_matcha',
      imageUrl: '/freshly-images/mc_strawberry.webp?v=celiano3',
      title: {
        en: 'Ceremonial Matcha — Focus & Clean Energy',
        ar: 'ماتشا فاخرة — تركيز وطاقة نقية',
        fr: 'Matcha Cérémoniel — Concentration & Énergie',
        de: 'Zeremonieller Matcha — Fokus & Energie',
        ru: 'Церемониальная матча — фокус и энергия',
      },
      linkType: 'category',
      linkTarget: 'matcha',
      sortOrder: 5,
      isActive: true,
    },
  ],
  ticker: {
    enabled: true,
    scrollSpeedSeconds: 28,
    bgColor: '#05384C',
    textColor: '#FFFFFF',
    messages: [
      {
        en: 'LCJ DRINKS Hot Drinks, Iced Coffee & creamy Milkshakes made to order.',
        ar: 'مشروبات ساخنة طازجة من LCJ DRINKS، آيس كوفي مثلج، وميلك شيك كريمي يُحضّر فور طلبك.',
        fr: 'Boissons chaudes, cafés glacés et milkshakes préparés à la commande.',
        de: 'Frisch zubereitete Heißgetränke, Eiskaffee & cremige Milchshakes.',
        ru: 'Горячие напитки, айс кофе и нежные милкшейки готовятся специально для вас.',
      },
      {
        en: 'Tap "Mood" anytime to get 3 personalized drink picks in seconds.',
        ar: 'اضغط على "مزاجك" في أي وقت لترشيح ٣ مشروبات تناسب مودك فوراً.',
        fr: 'Touchez « Humeur » pour découvrir 3 boissons recommandées.',
        de: 'Tippe auf „Stimmung“ für 3 passende Getränkeempfehlungen.',
        ru: 'Нажмите «Настроение», чтобы получить 3 рекомендации за секунду.',
      },
      {
        en: 'Live Order Tracking — follow every step from Received to Ready.',
        ar: 'تتبّع طلبك مباشرة — تابع كل خطوة من الاستلام حتى الجاهزية.',
        fr: 'Suivi de commande en direct — de la réception à la remise.',
        de: 'Live-Bestellverfolgung — von Eingegangen bis Abholbereit.',
        ru: 'Отслеживание заказа онлайн — от принятия до готовности.',
      },
    ],
  },
  moodPicker: {
    enabled: true,
    title: {
      en: "What's your mood right now?",
      ar: 'مزاجك إيه دلوقتي؟',
      fr: 'Quelle est votre envie du moment ?',
      de: 'Wonach ist dir gerade?',
      ru: 'Какое у вас сейчас настроение?',
    },
    subtitle: {
      en: 'Pick a vibe and we will suggest 3 LCJ DRINKS favorites made fresh.',
      ar: 'اختار مودك وهنرشحلك ٣ مشروبات طازجة تظبط يومك.',
      fr: 'Choisissez une ambiance pour 3 recommandations fraîches.',
      de: 'Wähle deinen Vibe für 3 frisch zubereitete Favoriten.',
      ru: 'Выберите настроение — подберём 3 идеальных напитка.',
    },
    bestSellerItemIds: ['hd_spanish_latte', 'ic_spanish', 'ms_pistachio'],
    moods: [
      {
        id: 'refreshing',
        emoji: '🧊',
        label: {
          en: 'Refreshing & Cold',
          ar: 'منعش وبارد',
          fr: 'Frais & Glacé',
          de: 'Erfrischend & Kalt',
          ru: 'Освежающий и холодный',
        },
        subtitle: {
          en: 'Mojitos, Smoothies & Fresh Juices',
          ar: 'موهيتو، سموزي وعصائر فريش',
          fr: 'Mojitos, Smoothies & Jus Frais',
          de: 'Mojitos, Smoothies & Frische Säfte',
          ru: 'Мохито, смузи и свежие соки',
        },
        categoryIds: ['mojito', 'smoothie', 'fresh_juice'],
        featuredItemIds: ['mj_blue_ocean', 'sm_mango', 'fj_orange'],
      },
      {
        id: 'coffee',
        emoji: '☕',
        label: {
          en: 'Coffee Boost',
          ar: 'قهوة تظبط الدماغ',
          fr: 'Boost Café',
          de: 'Kaffee-Kick',
          ru: 'Заряд кофе',
        },
        subtitle: {
          en: 'Hot Drinks & Iced Coffee',
          ar: 'مشروبات ساخنة وآيس كوفي',
          fr: 'Boissons Chaudes & Café Glacé',
          de: 'Heißgetränke & Eiskaffee',
          ru: 'Горячие напитки и айс кофе',
        },
        categoryIds: ['hot_drinks', 'iced_coffee'],
        featuredItemIds: ['hd_turkish', 'hd_spanish_latte', 'ic_caramel'],
      },
      {
        id: 'energy',
        emoji: '⚡',
        label: {
          en: 'Energy & Focus',
          ar: 'طاقة وتركيز',
          fr: 'Énergie & Focus',
          de: 'Energie & Fokus',
          ru: 'Энергия и фокус',
        },
        subtitle: {
          en: 'Energy, Matcha & Asian Drinks',
          ar: 'إنرجي، ماتشا ومشروبات آسيوية',
          fr: 'Énergie, Matcha & Boissons Asiatiques',
          de: 'Energie, Matcha & Asiatische Drinks',
          ru: 'Энергия, матча и азиатские напитки',
        },
        categoryIds: ['energy_refresh', 'matcha', 'asian_drinks'],
        featuredItemIds: ['en_mix_mango', 'mc_classic', 'ad_brown_sugar'],
      },
      {
        id: 'sweet',
        emoji: '🍫',
        label: {
          en: 'Sweet & Creamy',
          ar: 'حلو وكريمي',
          fr: 'Doux & Crémeux',
          de: 'Süß & Cremig',
          ru: 'Сладкий и нежный',
        },
        subtitle: {
          en: 'Milkshakes & Frappe',
          ar: 'ميلك شيك وفرابيه',
          fr: 'Milkshakes & Frappé',
          de: 'Milchshakes & Frappé',
          ru: 'Милкшейки и фраппе',
        },
        categoryIds: ['milkshake', 'frappe'],
        featuredItemIds: ['ms_oreo', 'ms_lotus', 'fr_caramel_cookies'],
      },
    ],
  },
};

function sanitizeLocalizedText(raw: unknown, fallback: LocalizedTextMap): LocalizedTextMap {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  const obj = raw as Record<string, unknown>;
  return {
    en: typeof obj.en === 'string' && obj.en.trim() ? obj.en.slice(0, 220) : fallback.en,
    ar: typeof obj.ar === 'string' && obj.ar.trim() ? obj.ar.slice(0, 220) : fallback.ar,
    fr: typeof obj.fr === 'string' && obj.fr.trim() ? obj.fr.slice(0, 220) : fallback.fr,
    de: typeof obj.de === 'string' && obj.de.trim() ? obj.de.slice(0, 220) : fallback.de,
    ru: typeof obj.ru === 'string' && obj.ru.trim() ? obj.ru.slice(0, 220) : fallback.ru,
  };
}

function isSafeColor(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed)) return trimmed;
  return fallback;
}

export function normalizeMenuExperience(raw: unknown): MenuExperienceConfig {
  if (!raw || typeof raw !== 'object') {
    return structuredClone(DEFAULT_MENU_EXPERIENCE);
  }
  const src = raw as Partial<MenuExperienceConfig>;

  const bannersEnabled = typeof src.bannersEnabled === 'boolean' ? src.bannersEnabled : DEFAULT_MENU_EXPERIENCE.bannersEnabled;
  const bannerScrollSpeedSeconds =
    typeof src.bannerScrollSpeedSeconds === 'number' && Number.isFinite(src.bannerScrollSpeedSeconds)
      ? Math.max(10, Math.min(90, Math.round(src.bannerScrollSpeedSeconds)))
      : DEFAULT_MENU_EXPERIENCE.bannerScrollSpeedSeconds;

  const banners: MarqueeBannerItem[] = Array.isArray(src.banners) && src.banners.length > 0
    ? src.banners
        .filter((b): b is MarqueeBannerItem => Boolean(b && typeof b === 'object' && typeof b.imageUrl === 'string' && b.imageUrl.trim()))
        .slice(0, 12)
        .map((b, idx) => {
          const rawImg = b.imageUrl.trim().slice(0, 500);
          const versionedImg =
            rawImg.includes('/freshly-images/') && !rawImg.includes('celiano3')
              ? `${rawImg.split('?')[0]}?v=celiano3`
              : rawImg;
          return {
            id: typeof b.id === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(b.id) ? b.id : `bnr_${idx + 1}`,
            imageUrl: versionedImg,
            title: sanitizeLocalizedText(b.title, DEFAULT_MENU_EXPERIENCE.banners[0].title),
            linkType: (b.linkType === 'category' || b.linkType === 'item' || b.linkType === 'url' ? b.linkType : 'none') as BannerLinkType,
            linkTarget: typeof b.linkTarget === 'string' ? b.linkTarget.trim().slice(0, 300) : '',
            sortOrder: typeof b.sortOrder === 'number' && Number.isFinite(b.sortOrder) ? b.sortOrder : idx + 1,
            isActive: typeof b.isActive === 'boolean' ? b.isActive : true,
          };
        })
        .sort((a, b) => a.sortOrder - b.sortOrder)
    : structuredClone(DEFAULT_MENU_EXPERIENCE.banners);

  const rawTicker = src.ticker;
  const tickerMessages = Array.isArray(rawTicker?.messages) && rawTicker.messages.length > 0
    ? rawTicker.messages
        .slice(0, 10)
        .map((m, idx) =>
          sanitizeLocalizedText(
            m,
            DEFAULT_MENU_EXPERIENCE.ticker.messages[idx % DEFAULT_MENU_EXPERIENCE.ticker.messages.length]
          )
        )
    : structuredClone(DEFAULT_MENU_EXPERIENCE.ticker.messages);

  const ticker: AnnouncementTickerConfig = {
    enabled: typeof rawTicker?.enabled === 'boolean' ? rawTicker.enabled : DEFAULT_MENU_EXPERIENCE.ticker.enabled,
    scrollSpeedSeconds:
      typeof rawTicker?.scrollSpeedSeconds === 'number' && Number.isFinite(rawTicker.scrollSpeedSeconds)
        ? Math.max(10, Math.min(90, Math.round(rawTicker.scrollSpeedSeconds)))
        : DEFAULT_MENU_EXPERIENCE.ticker.scrollSpeedSeconds,
    bgColor: isSafeColor(rawTicker?.bgColor, DEFAULT_MENU_EXPERIENCE.ticker.bgColor),
    textColor: isSafeColor(rawTicker?.textColor, DEFAULT_MENU_EXPERIENCE.ticker.textColor),
    messages: tickerMessages,
  };

  const rawMood = src.moodPicker;
  const defaultMoods = DEFAULT_MENU_EXPERIENCE.moodPicker.moods;
  const moods: MoodCategoryDef[] = defaultMoods.map((def) => {
    const incoming = Array.isArray(rawMood?.moods)
      ? rawMood.moods.find((m) => m && m.id === def.id)
      : undefined;
    if (!incoming) return structuredClone(def);
    return {
      id: def.id,
      emoji: typeof incoming.emoji === 'string' && incoming.emoji.trim() ? incoming.emoji.slice(0, 8) : def.emoji,
      label: sanitizeLocalizedText(incoming.label, def.label),
      subtitle: sanitizeLocalizedText(incoming.subtitle, def.subtitle),
      categoryIds:
        Array.isArray(incoming.categoryIds) && incoming.categoryIds.length > 0
          ? incoming.categoryIds.filter((x): x is string => typeof x === 'string').slice(0, 6)
          : [...def.categoryIds],
      featuredItemIds:
        Array.isArray(incoming.featuredItemIds)
          ? incoming.featuredItemIds.filter((x): x is string => typeof x === 'string' && Boolean(x.trim())).slice(0, 6)
          : [...def.featuredItemIds],
    };
  });

  const bestSellerItemIds =
    Array.isArray(rawMood?.bestSellerItemIds) && rawMood.bestSellerItemIds.length > 0
      ? rawMood.bestSellerItemIds.filter((x): x is string => typeof x === 'string' && Boolean(x.trim())).slice(0, 6)
      : [...DEFAULT_MENU_EXPERIENCE.moodPicker.bestSellerItemIds];

  return {
    bannersEnabled,
    bannerScrollSpeedSeconds,
    banners,
    ticker,
    moodPicker: {
      enabled: typeof rawMood?.enabled === 'boolean' ? rawMood.enabled : DEFAULT_MENU_EXPERIENCE.moodPicker.enabled,
      title: sanitizeLocalizedText(rawMood?.title, DEFAULT_MENU_EXPERIENCE.moodPicker.title),
      subtitle: sanitizeLocalizedText(rawMood?.subtitle, DEFAULT_MENU_EXPERIENCE.moodPicker.subtitle),
      bestSellerItemIds,
      moods,
    },
  };
}

export function loadLocalMenuExperience(): MenuExperienceConfig {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return structuredClone(DEFAULT_MENU_EXPERIENCE);
    }
    const raw = window.localStorage.getItem(MENU_EXPERIENCE_STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_MENU_EXPERIENCE);
    return normalizeMenuExperience(JSON.parse(raw));
  } catch {
    return structuredClone(DEFAULT_MENU_EXPERIENCE);
  }
}

export function saveLocalMenuExperience(config: MenuExperienceConfig): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const { updatedAt: _drop, ...clean } = config;
    void _drop;
    window.localStorage.setItem(MENU_EXPERIENCE_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore quota errors
  }
}

/**
 * Resolves up to `count` live menu items matching the preferred IDs, falling back to
 * matching category items so the Mood Picker never renders an empty card row.
 */
export function resolveMoodItems(
  items: MenuItem[],
  preferredIds: string[],
  fallbackCategoryIds: string[],
  count = 3
): MenuItem[] {
  const available = items.filter((i) => i.available !== false);
  const byId = new Map<string, MenuItem>();
  available.forEach((i) => byId.set(i.id, i));

  const picked: MenuItem[] = [];
  const used = new Set<string>();

  for (const id of preferredIds) {
    const found = byId.get(id);
    if (found && !used.has(found.id)) {
      picked.push(found);
      used.add(found.id);
      if (picked.length >= count) return picked;
    }
  }

  const catSet = new Set(fallbackCategoryIds);
  const catPool = available.filter(
    (i) => !used.has(i.id) && (catSet.size === 0 || catSet.has(i.categoryId))
  );
  // Prefer featured items first
  catPool.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));

  for (const item of catPool) {
    picked.push(item);
    used.add(item.id);
    if (picked.length >= count) return picked;
  }

  return picked;
}

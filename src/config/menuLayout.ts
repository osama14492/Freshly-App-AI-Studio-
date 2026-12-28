export interface MenuCategoryMeta {
  id: string;
  labelAr: string;
  labelEn: string;
  order: number;
  coverImage: string;
  group: 'coffee' | 'fresh' | 'special' | 'extras';
}

export const MENU_LAYOUT: MenuCategoryMeta[] = [
  { id: 'hot_drinks',     labelAr: 'ساخن',          labelEn: 'Hot Drinks',   order: 1,  coverImage: '/freshly-images/hd_cappuccino.webp?v=celiano3',  group: 'coffee' },
  { id: 'coffee',         labelAr: 'قهوة',          labelEn: 'Coffee',       order: 2,  coverImage: '/freshly-images/hd_cappuccino.webp?v=celiano3',  group: 'coffee' },
  { id: 'iced_coffee',    labelAr: 'قهوة باردة',    labelEn: 'Iced Coffee',  order: 3,  coverImage: '/freshly-images/ic_caramel.webp?v=celiano3',     group: 'coffee' },
  { id: 'frappe',         labelAr: 'فرابيه',        labelEn: 'Frappe',       order: 4,  coverImage: '/freshly-images/fr_caramel.webp?v=celiano3',     group: 'coffee' },
  { id: 'blended_drinks', labelAr: 'بلندد',         labelEn: 'Blended',      order: 5,  coverImage: '/freshly-images/fr_caramel.webp?v=celiano3',     group: 'coffee' },

  { id: 'fresh_juice',    labelAr: 'عصائر طبيعية',  labelEn: 'Fresh Juice',  order: 6,  coverImage: '/freshly-images/fj_orange.webp?v=celiano3',      group: 'fresh' },
  { id: 'fresh_juices',   labelAr: 'عصائر طبيعية',  labelEn: 'Fresh Juices', order: 6,  coverImage: '/freshly-images/fj_orange.webp?v=celiano3',      group: 'fresh' },
  { id: 'smoothie',       labelAr: 'سموذي',         labelEn: 'Smoothie',     order: 7,  coverImage: '/freshly-images/sm_strawberry.webp?v=celiano3',  group: 'fresh' },
  { id: 'smoothies',      labelAr: 'سموذي',         labelEn: 'Smoothies',    order: 7,  coverImage: '/freshly-images/sm_strawberry.webp?v=celiano3',  group: 'fresh' },
  { id: 'mojito',         labelAr: 'موهيتو',        labelEn: 'Mojito',       order: 8,  coverImage: '/freshly-images/mj_red_sea.webp?v=celiano3',     group: 'fresh' },

  { id: 'milkshake',      labelAr: 'ميلك شيك',      labelEn: 'Milkshake',    order: 9,  coverImage: '/freshly-images/ms_mango.webp?v=celiano3',       group: 'special' },
  { id: 'milkshakes',     labelAr: 'ميلك شيك',      labelEn: 'Milkshakes',   order: 9,  coverImage: '/freshly-images/ms_mango.webp?v=celiano3',       group: 'special' },
  { id: 'iced_tea',       labelAr: 'آيس تي',        labelEn: 'Iced Tea',     order: 10, coverImage: '/freshly-images/it_peach.webp?v=celiano3',       group: 'special' },
  { id: 'matcha',         labelAr: 'ماتشا',         labelEn: 'Matcha',       order: 11, coverImage: '/freshly-images/mc_classic.webp?v=celiano3',     group: 'special' },
  { id: 'asian_drinks',   labelAr: 'آسيوي وبوبا',   labelEn: 'Asian Drinks', order: 12, coverImage: '/freshly-images/ad_milk_tea.webp?v=celiano3',    group: 'special' },
  { id: 'energy_refresh', labelAr: 'طاقة',          labelEn: 'Energy',       order: 13, coverImage: '/freshly-images/en_mix_classic.webp?v=celiano3', group: 'special' },

  { id: 'soft_drinks',    labelAr: 'غازية وسناكس',  labelEn: 'Soft Drinks',  order: 14, coverImage: '/freshly-images/sd_redbull_can.webp?v=celiano3', group: 'extras' },
  { id: 'fruit_platters', labelAr: 'أطباق فواكه',   labelEn: 'Fruit Plates', order: 15, coverImage: '/freshly-images/fp_large.webp?v=celiano3',       group: 'extras' },
  { id: 'add_ons',        labelAr: 'إضافات',        labelEn: 'Add-ons',      order: 16, coverImage: '/freshly-images/ad_brown_sugar.webp?v=celiano3', group: 'extras' },
];

export const MENU_LAYOUT_MAP: Record<string, MenuCategoryMeta> = Object.fromEntries(
  MENU_LAYOUT.map((c) => [c.id.toLowerCase(), c])
);

export function getCategoryOrder(id: string): number {
  const key = String(id || '').trim().toLowerCase();
  return MENU_LAYOUT_MAP[key]?.order ?? 99;
}

export function sortMenuCategories<T extends { id?: string; key?: string }>(categories: T[]): T[] {
  return [...categories].sort((a, b) => {
    const orderA = getCategoryOrder(a.id || a.key || '');
    const orderB = getCategoryOrder(b.id || b.key || '');
    return orderA - orderB;
  });
}

export function sortMenuItems<T extends { category?: string; categoryId?: string; name?: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const orderA = getCategoryOrder(a.category || a.categoryId || '');
    const orderB = getCategoryOrder(b.category || b.categoryId || '');
    if (orderA !== orderB) return orderA - orderB;
    return String(a.name || '').localeCompare(String(b.name || ''));
  });
}

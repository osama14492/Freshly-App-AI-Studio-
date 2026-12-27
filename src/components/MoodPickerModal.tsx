import React, { useMemo, useState } from 'react';
import { ArrowRight, Plus, Sparkles, X } from 'lucide-react';
import { CafeSettings, Currency, Language, MenuCategory, MenuItem } from '../types/cafe';
import {
  MOOD_PICKER_DISMISS_KEY,
  MoodId,
  MoodPickerConfig,
  getLocalizedText,
  resolveMoodItems,
} from '../utils/menuExperienceConfig';
import { formatMoney, getItemPriceInCurrency } from '../utils/currency';
import {
  getCategoryName,
  getItemName,
  resolveAssetUrl,
} from './LocalizedHelper';

function getShortDrinkTitle(fullName: string): string {
  const parts = fullName.split(/\s*[:：]\s*/);
  if (parts.length >= 2) {
    const tail = parts.slice(1).join(' · ').trim();
    if (tail) return tail;
  }
  return fullName;
}

interface MoodPickerModalProps {
  open: boolean;
  onClose: () => void;
  config: MoodPickerConfig;
  lang: Language;
  currency: Currency;
  settings: CafeSettings;
  items: MenuItem[];
  categories: MenuCategory[];
  onAddToCart: (item: MenuItem) => void;
  onViewCategory: (categoryId: string) => void;
}

const UI_COPY: Record<
  Language,
  {
    bestSellersTab: string;
    bestSellersSubtitle: string;
    addToOrder: string;
    viewCategory: string;
    dontShowAgain: string;
    addedLabel: string;
    closeLabel: string;
    badge: string;
    emptyState: string;
  }
> = {
  en: {
    bestSellersTab: 'Best Sellers',
    bestSellersSubtitle: 'Most loved Celiano drinks right now',
    addToOrder: 'Add to Order',
    viewCategory: 'View Category',
    dontShowAgain: "Don't show again this session",
    addedLabel: 'Added',
    closeLabel: 'Close',
    badge: 'Smart Drink Picker',
    emptyState: 'No matching drinks available right now.',
  },
  ar: {
    bestSellersTab: 'الأكثر مبيعاً',
    bestSellersSubtitle: 'أكثر مشروبات سيليانو طلباً اليوم',
    addToOrder: 'أضف للطلب',
    viewCategory: 'عرض القسم',
    dontShowAgain: 'لا تُظهر هذه النافذة مجدداً في هذه الجلسة',
    addedLabel: 'تمت الإضافة',
    closeLabel: 'إغلاق',
    badge: 'اختيار ذكي للمشروبات',
    emptyState: 'لا توجد مشروبات مطابقة متاحة حالياً.',
  },
  fr: {
    bestSellersTab: 'Meilleures Ventes',
    bestSellersSubtitle: 'Les boissons Celiano les plus commandées',
    addToOrder: 'Ajouter',
    viewCategory: 'Voir la catégorie',
    dontShowAgain: 'Ne plus afficher pour cette session',
    addedLabel: 'Ajouté',
    closeLabel: 'Fermer',
    badge: 'Sélection Intelligente',
    emptyState: 'Aucune boisson disponible pour le moment.',
  },
  de: {
    bestSellersTab: 'Bestseller',
    bestSellersSubtitle: 'Die beliebtesten Celiano-Drinks',
    addToOrder: 'Hinzufügen',
    viewCategory: 'Kategorie ansehen',
    dontShowAgain: 'In dieser Sitzung nicht mehr zeigen',
    addedLabel: 'Hinzugefügt',
    closeLabel: 'Schließen',
    badge: 'Smarte Drink-Auswahl',
    emptyState: 'Aktuell keine passenden Getränke verfügbar.',
  },
  ru: {
    bestSellersTab: 'Хиты продаж',
    bestSellersSubtitle: 'Самые популярные напитки Celiano',
    addToOrder: 'В заказ',
    viewCategory: 'Открыть раздел',
    dontShowAgain: 'Не показывать снова в этой сессии',
    addedLabel: 'Добавлено',
    closeLabel: 'Закрыть',
    badge: 'Умный подбор напитков',
    emptyState: 'Подходящие напитки временно недоступны.',
  },
};

export const MoodPickerModal: React.FC<MoodPickerModalProps> = ({
  open,
  onClose,
  config,
  lang,
  currency,
  settings,
  items,
  categories,
  onAddToCart,
  onViewCategory,
}) => {
  const [activeMood, setActiveMood] = useState<'best_sellers' | MoodId>('best_sellers');
  const [addedId, setAddedId] = useState<string | null>(null);
  const [dontShow, setDontShow] = useState(false);

  const copy = UI_COPY[lang] || UI_COPY.en;
  const isRtl = lang === 'ar';

  const selectedMoodDef = useMemo(
    () => (activeMood === 'best_sellers' ? null : config.moods.find((m) => m.id === activeMood) || null),
    [activeMood, config.moods]
  );

  const recommendedItems = useMemo(() => {
    if (!selectedMoodDef) {
      return resolveMoodItems(
        items,
        config.bestSellerItemIds,
        ['hot_drinks', 'iced_coffee', 'milkshake'],
        3
      );
    }
    return resolveMoodItems(
      items,
      selectedMoodDef.featuredItemIds,
      selectedMoodDef.categoryIds,
      3
    );
  }, [items, config.bestSellerItemIds, selectedMoodDef]);

  const targetCategory = useMemo(() => {
    const firstCatId =
      selectedMoodDef?.categoryIds[0] || recommendedItems[0]?.categoryId || 'hot_drinks';
    return categories.find((c) => c.id === firstCatId) || categories[0] || null;
  }, [selectedMoodDef, recommendedItems, categories]);

  if (!open) return null;

  const handleClose = () => {
    if (dontShow) {
      try {
        window.sessionStorage?.setItem(MOOD_PICKER_DISMISS_KEY, '1');
      } catch {
        // Ignore storage denial
      }
    }
    onClose();
  };

  const handleQuickAdd = (item: MenuItem) => {
    onAddToCart(item);
    setAddedId(item.id);
    window.setTimeout(() => {
      setAddedId((prev) => (prev === item.id ? null : prev));
    }, 900);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#042433]/65 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={getLocalizedText(config.title, lang)}
      dir={isRtl ? 'rtl' : 'ltr'}
      onClick={handleClose}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-[#05384C] text-white px-5 py-4 flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#FCE588]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{copy.badge}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold leading-tight">
              {getLocalizedText(config.title, lang)}
            </h2>
            <p className="text-xs sm:text-sm text-white/80">
              {getLocalizedText(config.subtitle, lang)}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label={copy.closeLabel}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5 text-white" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1 bg-[#F4FAFC]">
          {/* Quick Mood Chips */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveMood('best_sellers')}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold border transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                activeMood === 'best_sellers'
                  ? 'bg-[#05384C] text-white border-[#05384C] shadow-xs'
                  : 'bg-white text-[#05384C] border-slate-200 hover:border-[#05384C]/40'
              }`}
            >
              <span>🔥</span>
              <span>{copy.bestSellersTab}</span>
            </button>
            {config.moods.map((mood) => {
              const active = activeMood === mood.id;
              return (
                <button
                  key={mood.id}
                  type="button"
                  onClick={() => setActiveMood(mood.id)}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold border transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#05384C] text-white border-[#05384C] shadow-xs'
                      : 'bg-white text-[#05384C] border-slate-200 hover:border-[#05384C]/40'
                  }`}
                >
                  <span>{mood.emoji}</span>
                  <span>{getLocalizedText(mood.label, lang)}</span>
                </button>
              );
            })}
          </div>

          {/* Active Section Subtitle + View Category Link */}
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-600">
              {selectedMoodDef
                ? getLocalizedText(selectedMoodDef.subtitle, lang)
                : copy.bestSellersSubtitle}
            </p>
            {targetCategory && (
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onViewCategory(targetCategory.id);
                }}
                className="text-xs font-bold text-[#05384C] hover:text-[#0284C7] inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <span>
                  {copy.viewCategory}: {getCategoryName(targetCategory, lang)}
                </span>
                <ArrowRight className={`w-3.5 h-3.5 ${isRtl ? 'rotate-180' : ''}`} />
              </button>
            )}
          </div>

          {/* 3 Recommended Drink Cards */}
          {recommendedItems.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              {copy.emptyState}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {recommendedItems.map((item) => {
                const rawName = getItemName(item, lang);
                const shortName = getShortDrinkTitle(rawName);
                const price = getItemPriceInCurrency(item, currency, settings);
                const isAdded = addedId === item.id;
                return (
                  <div
                    key={item.id}
                    className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden flex sm:flex-col shadow-xs hover:shadow-md transition-shadow"
                  >
                    <div className="relative w-28 sm:w-full aspect-square shrink-0 bg-[#E9F7FB] overflow-hidden">
                      <img
                        src={resolveAssetUrl(item.imageUrl)}
                        alt={rawName}
                        className="w-full h-full object-cover object-center"
                        loading="lazy"
                      />
                    </div>
                    <div className="p-3 flex flex-col justify-between flex-1 gap-2">
                      <div>
                        <h3 className="text-sm font-extrabold text-[#05384C] line-clamp-2 leading-snug">
                          {shortName}
                        </h3>
                        <p className="text-xs font-bold text-[#0284C7] mt-1 tabular-nums">
                          {formatMoney(price, currency, lang)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleQuickAdd(item)}
                        className={`min-h-[38px] w-full rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          isAdded
                            ? 'bg-emerald-600 text-white'
                            : 'bg-[#05384C] text-white hover:bg-[#0B4F6C]'
                        }`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{isAdded ? copy.addedLabel : copy.addToOrder}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={dontShow}
              onChange={(e) => setDontShow(e.target.checked)}
              className="w-4 h-4 rounded accent-[#05384C]"
            />
            <span>{copy.dontShowAgain}</span>
          </label>
          <button
            type="button"
            onClick={handleClose}
            className="min-h-[38px] px-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-[#05384C] cursor-pointer"
          >
            {copy.closeLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

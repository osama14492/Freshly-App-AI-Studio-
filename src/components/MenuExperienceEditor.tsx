import React, { useState } from 'react';
import {
  Image,
  Megaphone,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Language, MenuCategory, MenuItem } from '../types/cafe';
import {
  BannerLinkType,
  DEFAULT_MENU_EXPERIENCE,
  LocalizedTextMap,
  MarqueeBannerItem,
  MenuExperienceConfig,
  normalizeMenuExperience,
} from '../utils/menuExperienceConfig';
import { getCategoryName, getItemName } from './LocalizedHelper';

interface MenuExperienceEditorProps {
  lang: Language;
  config: MenuExperienceConfig;
  categories: MenuCategory[];
  items: MenuItem[];
  onSave: (next: MenuExperienceConfig) => Promise<void>;
}

const LANG_KEYS: Language[] = ['en', 'ar', 'fr', 'de', 'ru'];

export const MenuExperienceEditor: React.FC<MenuExperienceEditorProps> = ({
  lang,
  config,
  categories,
  items,
  onSave,
}) => {
  const [draft, setDraft] = useState<MenuExperienceConfig>(() =>
    normalizeMenuExperience(config)
  );
  const [editLang, setEditLang] = useState<Language>(lang);
  const [saving, setSaving] = useState(false);

  const isAr = lang === 'ar';

  const updateBanner = (idx: number, patch: Partial<MarqueeBannerItem>) => {
    setDraft((prev) => ({
      ...prev,
      banners: prev.banners.map((b, i) => (i === idx ? { ...b, ...patch } : b)),
    }));
  };

  const updateBannerTitle = (idx: number, targetLang: Language, value: string) => {
    setDraft((prev) => ({
      ...prev,
      banners: prev.banners.map((b, i) =>
        i === idx ? { ...b, title: { ...b.title, [targetLang]: value } } : b
      ),
    }));
  };

  const addBanner = () => {
    setDraft((prev) => ({
      ...prev,
      banners: [
        ...prev.banners,
        {
          id: `bnr_${Date.now()}`,
          imageUrl: '/freshly-images/hd_spanish_latte.webp',
          title: {
            en: 'New Featured Drink',
            ar: 'مشروب مميز جديد',
            fr: 'Nouvelle Boisson',
            de: 'Neues Highlight',
            ru: 'Новый напиток',
          },
          linkType: 'category',
          linkTarget: 'hot_drinks',
          sortOrder: prev.banners.length + 1,
          isActive: true,
        },
      ],
    }));
  };

  const removeBanner = (idx: number) => {
    setDraft((prev) => ({
      ...prev,
      banners: prev.banners.filter((_, i) => i !== idx),
    }));
  };

  const updateTickerMsg = (idx: number, targetLang: Language, value: string) => {
    setDraft((prev) => ({
      ...prev,
      ticker: {
        ...prev.ticker,
        messages: prev.ticker.messages.map((m, i) =>
          i === idx ? { ...m, [targetLang]: value } : m
        ),
      },
    }));
  };

  const addTickerMsg = () => {
    const empty: LocalizedTextMap = {
      en: 'Freshly brewed daily — ask for today’s special!',
      ar: 'محضّر طازجاً يومياً — اسأل عن عرض اليوم!',
      fr: 'Préparé frais chaque jour — demandez la spécialité !',
      de: 'Täglich frisch zubereitet — frag nach dem Tagesangebot!',
      ru: 'Свежеприготовлено каждый день — спросите о спецпредложении!',
    };
    setDraft((prev) => ({
      ...prev,
      ticker: { ...prev.ticker, messages: [...prev.ticker.messages, empty] },
    }));
  };

  const removeTickerMsg = (idx: number) => {
    setDraft((prev) => ({
      ...prev,
      ticker: {
        ...prev.ticker,
        messages: prev.ticker.messages.filter((_, i) => i !== idx),
      },
    }));
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await onSave(normalizeMenuExperience(draft));
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    setDraft(normalizeMenuExperience(DEFAULT_MENU_EXPERIENCE));
  };

  return (
    <div className="bg-white border border-sky-100 rounded-3xl p-5 sm:p-6 space-y-6 shadow-xs">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h3 className="text-base sm:text-lg font-extrabold text-[#05384C] flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#0284C7]" />
            <span>
              {isAr
                ? 'شريط البانرات، شريط الإعلانات، واختيار المزاج'
                : 'Marquee Banners, Ticker & Mood Picker'}
            </span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {isAr
              ? 'جميع التغييرات تُحفظ في السحابة وتنعكس فوراً في منيو العملاء بجميع اللغات.'
              : 'All changes sync to Firestore (with local offline fallback) across all 5 languages.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
            {LANG_KEYS.map((lk) => (
              <button
                key={lk}
                type="button"
                onClick={() => setEditLang(lk)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase cursor-pointer ${
                  editLang === lk
                    ? 'bg-[#05384C] text-white'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                {lk}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleResetDefaults}
            className="min-h-[38px] px-3 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isAr ? 'الافتراضي' : 'Reset'}</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="min-h-[38px] px-4 rounded-xl bg-[#05384C] hover:bg-[#0B4F6C] text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? (isAr ? 'جاري الحفظ...' : 'Saving...') : isAr ? 'حفظ التغييرات' : 'Save Changes'}</span>
          </button>
        </div>
      </div>

      {/* Section 1: Announcement Ticker Bar */}
      <section className="space-y-3 rounded-2xl border border-slate-200 p-4 bg-[#F8FCFE]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-extrabold text-[#05384C] flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-[#0284C7]" />
            <span>{isAr ? 'شريط الإعلانات العلوي (Ticker)' : 'Announcement Ticker Bar'}</span>
          </h4>
          <label className="inline-flex items-center gap-2 text-xs font-bold text-[#05384C] cursor-pointer">
            <input
              type="checkbox"
              checked={draft.ticker.enabled}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  ticker: { ...prev.ticker, enabled: e.target.checked },
                }))
              }
              className="w-4 h-4 accent-[#05384C]"
            />
            <span>{isAr ? 'تفعيل الشريط' : 'Visible'}</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="text-xs font-semibold text-slate-600 space-y-1">
            <span>{isAr ? 'السرعة (ثانية)' : 'Speed (seconds)'}</span>
            <input
              type="number"
              min={10}
              max={90}
              value={draft.ticker.scrollSpeedSeconds}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  ticker: {
                    ...prev.ticker,
                    scrollSpeedSeconds: Number(e.target.value) || 28,
                  },
                }))
              }
              className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 bg-white text-sm"
            />
          </label>
          <label className="text-xs font-semibold text-slate-600 space-y-1">
            <span>{isAr ? 'لون الخلفية' : 'Background Color'}</span>
            <input
              type="color"
              value={draft.ticker.bgColor}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  ticker: { ...prev.ticker, bgColor: e.target.value },
                }))
              }
              className="w-full h-[38px] rounded-xl border border-slate-200 bg-white p-1 cursor-pointer"
            />
          </label>
          <label className="text-xs font-semibold text-slate-600 space-y-1">
            <span>{isAr ? 'لون النص' : 'Text Color'}</span>
            <input
              type="color"
              value={draft.ticker.textColor}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  ticker: { ...prev.ticker, textColor: e.target.value },
                }))
              }
              className="w-full h-[38px] rounded-xl border border-slate-200 bg-white p-1 cursor-pointer"
            />
          </label>
        </div>

        <div className="space-y-2">
          {draft.ticker.messages.map((msg, idx) => (
            <div key={`tm-${idx}`} className="flex items-center gap-2">
              <input
                type="text"
                dir={editLang === 'ar' ? 'rtl' : 'ltr'}
                value={msg[editLang] || ''}
                onChange={(e) => updateTickerMsg(idx, editLang, e.target.value)}
                placeholder={`Ticker message (${editLang.toUpperCase()})`}
                className="flex-1 min-h-[38px] px-3 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm"
              />
              {draft.ticker.messages.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeTickerMsg(idx)}
                  className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 cursor-pointer"
                  aria-label="Remove ticker message"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            onClick={addTickerMsg}
            className="text-xs font-bold text-[#0284C7] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isAr ? 'إضافة رسالة إعلانية' : 'Add Ticker Message'}</span>
          </button>
        </div>
      </section>

      {/* Section 2: Animated Image Ad Banner Strip */}
      <section className="space-y-3 rounded-2xl border border-slate-200 p-4 bg-[#F8FCFE]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-extrabold text-[#05384C] flex items-center gap-2">
            <Image className="w-4 h-4 text-[#0284C7]" />
            <span>{isAr ? 'شريط صور العروض المتحرك' : 'Animated Image Ad Banners'}</span>
          </h4>
          <div className="flex items-center gap-4">
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
              <span>{isAr ? 'السرعة:' : 'Speed (s):'}</span>
              <input
                type="number"
                min={10}
                max={90}
                value={draft.bannerScrollSpeedSeconds}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    bannerScrollSpeedSeconds: Number(e.target.value) || 34,
                  }))
                }
                className="w-16 min-h-[32px] px-2 rounded-lg border border-slate-200 bg-white text-xs"
              />
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#05384C] cursor-pointer">
              <input
                type="checkbox"
                checked={draft.bannersEnabled}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, bannersEnabled: e.target.checked }))
                }
                className="w-4 h-4 accent-[#05384C]"
              />
              <span>{isAr ? 'مفعّل' : 'Enabled'}</span>
            </label>
          </div>
        </div>

        <div className="space-y-3">
          {draft.banners.map((bnr, idx) => (
            <div
              key={bnr.id}
              className="rounded-xl border border-slate-200 bg-white p-3 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center"
            >
              <div className="md:col-span-3 space-y-1">
                <label className="text-[10px] font-bold text-slate-500">
                  {isAr ? 'رابط الصورة' : 'Image URL'}
                </label>
                <input
                  type="text"
                  value={bnr.imageUrl}
                  onChange={(e) => updateBanner(idx, { imageUrl: e.target.value })}
                  className="w-full min-h-[34px] px-2.5 rounded-lg border border-slate-200 text-xs"
                />
              </div>
              <div className="md:col-span-3 space-y-1">
                <label className="text-[10px] font-bold text-slate-500">
                  {isAr ? `العنوان (${editLang.toUpperCase()})` : `Title (${editLang.toUpperCase()})`}
                </label>
                <input
                  type="text"
                  dir={editLang === 'ar' ? 'rtl' : 'ltr'}
                  value={bnr.title[editLang] || ''}
                  onChange={(e) => updateBannerTitle(idx, editLang, e.target.value)}
                  className="w-full min-h-[34px] px-2.5 rounded-lg border border-slate-200 text-xs"
                />
              </div>
              <div className="md:col-span-2 space-y-1">
                <label className="text-[10px] font-bold text-slate-500">
                  {isAr ? 'الإجراء عند الضغط' : 'Click Action'}
                </label>
                <select
                  value={bnr.linkType}
                  onChange={(e) =>
                    updateBanner(idx, { linkType: e.target.value as BannerLinkType })
                  }
                  className="w-full min-h-[34px] px-2 rounded-lg border border-slate-200 text-xs bg-white"
                >
                  <option value="none">None</option>
                  <option value="category">Category</option>
                  <option value="item">Product</option>
                  <option value="url">External URL</option>
                </select>
              </div>
              <div className="md:col-span-2 space-y-1">
                <label className="text-[10px] font-bold text-slate-500">
                  {isAr ? 'الهدف' : 'Target'}
                </label>
                {bnr.linkType === 'category' ? (
                  <select
                    value={bnr.linkTarget}
                    onChange={(e) => updateBanner(idx, { linkTarget: e.target.value })}
                    className="w-full min-h-[34px] px-2 rounded-lg border border-slate-200 text-xs bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {getCategoryName(c, lang)}
                      </option>
                    ))}
                  </select>
                ) : bnr.linkType === 'item' ? (
                  <select
                    value={bnr.linkTarget}
                    onChange={(e) => updateBanner(idx, { linkTarget: e.target.value })}
                    className="w-full min-h-[34px] px-2 rounded-lg border border-slate-200 text-xs bg-white"
                  >
                    {items.map((it) => (
                      <option key={it.id} value={it.id}>
                        {getItemName(it, lang)}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    disabled={bnr.linkType === 'none'}
                    value={bnr.linkTarget}
                    onChange={(e) => updateBanner(idx, { linkTarget: e.target.value })}
                    placeholder="https://..."
                    className="w-full min-h-[34px] px-2.5 rounded-lg border border-slate-200 text-xs disabled:bg-slate-50"
                  />
                )}
              </div>
              <div className="md:col-span-2 flex items-center justify-end gap-2 pt-3 md:pt-4">
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={bnr.sortOrder}
                  onChange={(e) =>
                    updateBanner(idx, { sortOrder: Number(e.target.value) || idx + 1 })
                  }
                  className="w-12 min-h-[32px] px-1.5 rounded-lg border border-slate-200 text-xs text-center"
                  title="Sort Order"
                />
                <input
                  type="checkbox"
                  checked={bnr.isActive}
                  onChange={(e) => updateBanner(idx, { isActive: e.target.checked })}
                  className="w-4 h-4 accent-[#05384C] cursor-pointer"
                  title="Active"
                />
                <button
                  type="button"
                  onClick={() => removeBanner(idx)}
                  className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                  aria-label="Remove banner"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={addBanner}
            className="text-xs font-bold text-[#0284C7] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isAr ? 'إضافة بانر جديد' : 'Add Banner'}</span>
          </button>
        </div>
      </section>

      {/* Section 3: Smart Mood & Best-Seller Picker */}
      <section className="space-y-3 rounded-2xl border border-slate-200 p-4 bg-[#F8FCFE]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-extrabold text-[#05384C] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#0284C7]" />
            <span>{isAr ? 'نافذة المزاج الذكية (Mood Picker)' : 'Smart Mood & Best-Seller Picker'}</span>
          </h4>
          <label className="inline-flex items-center gap-2 text-xs font-bold text-[#05384C] cursor-pointer">
            <input
              type="checkbox"
              checked={draft.moodPicker.enabled}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  moodPicker: { ...prev.moodPicker, enabled: e.target.checked },
                }))
              }
              className="w-4 h-4 accent-[#05384C]"
            />
            <span>{isAr ? 'تفعيل النافذة' : 'Enabled'}</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="text-xs font-semibold text-slate-600 space-y-1">
            <span>{isAr ? `عنوان النافذة (${editLang.toUpperCase()})` : `Modal Title (${editLang.toUpperCase()})`}</span>
            <input
              type="text"
              dir={editLang === 'ar' ? 'rtl' : 'ltr'}
              value={draft.moodPicker.title[editLang] || ''}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  moodPicker: {
                    ...prev.moodPicker,
                    title: { ...prev.moodPicker.title, [editLang]: e.target.value },
                  },
                }))
              }
              className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm"
            />
          </label>
          <label className="text-xs font-semibold text-slate-600 space-y-1">
            <span>
              {isAr
                ? 'أرقام أصناف الأكثر مبيعاً (مفصولة بفاصلة)'
                : 'Best-Seller Item IDs (comma-separated)'}
            </span>
            <input
              type="text"
              value={draft.moodPicker.bestSellerItemIds.join(', ')}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  moodPicker: {
                    ...prev.moodPicker,
                    bestSellerItemIds: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean)
                      .slice(0, 6),
                  },
                }))
              }
              className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 bg-white text-xs font-mono-tabular"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {draft.moodPicker.moods.map((m, idx) => (
            <div key={m.id} className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
              <div className="text-xs font-extrabold text-[#05384C]">
                {m.emoji} {m.label[editLang] || m.label.en}
              </div>
              <input
                type="text"
                dir={editLang === 'ar' ? 'rtl' : 'ltr'}
                value={m.label[editLang] || ''}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    moodPicker: {
                      ...prev.moodPicker,
                      moods: prev.moodPicker.moods.map((md, i) =>
                        i === idx
                          ? { ...md, label: { ...md.label, [editLang]: e.target.value } }
                          : md
                      ),
                    },
                  }))
                }
                placeholder={`Label (${editLang.toUpperCase()})`}
                className="w-full min-h-[34px] px-2.5 rounded-lg border border-slate-200 text-xs"
              />
              <input
                type="text"
                value={m.featuredItemIds.join(', ')}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    moodPicker: {
                      ...prev.moodPicker,
                      moods: prev.moodPicker.moods.map((md, i) =>
                        i === idx
                          ? {
                              ...md,
                              featuredItemIds: e.target.value
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean)
                                .slice(0, 6),
                            }
                          : md
                      ),
                    },
                  }))
                }
                placeholder="hd_spanish_latte, ic_spanish, ms_pistachio"
                className="w-full min-h-[34px] px-2.5 rounded-lg border border-slate-200 text-xs font-mono-tabular"
              />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

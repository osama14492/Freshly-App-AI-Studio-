import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Anchor,
  BellRing,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  FileText,
  Mail,
  Minus,
  Phone,
  Plus,
  QrCode,
  Receipt,
  Search,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Star,
  Tag,
  Volume2,
  VolumeX,
  Wallet,
  Waves,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  CafeOrder,
  CafeSettings,
  CartEntry,
  Currency,
  ExclusiveDeal,
  ItemReview,
  Language,
  MenuCategory,
  MenuItem,
  PaymentMethod,
} from '../types/cafe';
import {
  CATEGORY_THUMBNAILS,
  OCEAN_BACKDROP_IMAGE_PATH,
  YACHT_HERO_IMAGE_PATH,
} from '../data/seedData';
import { TRANSLATIONS } from '../i18n/translations';
import { formatMoney, getAllCurrencyEquivalents, getItemPriceInCurrency } from '../utils/currency';
import {
  getCategoryName,
  getDealTitle,
  getItemDesc,
  getItemName,
  getPromoAdDesc,
  getPromoAdImages,
  getPromoAdTitle,
  resolveAssetUrl,
} from './LocalizedHelper';
import { CoastalLogo } from './CoastalLogo';
import { getAppTheme } from '../constants/themes';
import { getCustomerMenuQrUrl } from '../utils/capacitorBridge';
import { PWAInstallButton } from './PWAInstallButton';
import { startPromoAdAudio, stopPromoAdAudio } from '../utils/audioAndAlerts';

interface CustomerMenuViewProps {
  lang: Language;
  onLanguageChange: (l: Language) => void;
  currency: Currency;
  onCurrencyChange: (c: Currency) => void;
  settings: CafeSettings;
  categories: MenuCategory[];
  items: MenuItem[];
  reviews: ItemReview[];
  deals: ExclusiveDeal[];
  tableNumber: string;
  onTableChange: (t: string) => void;
  activeOrder: CafeOrder | null;
  onPlaceOrder: (payload: {
    cart: CartEntry[];
    tableNumber: string;
    customerAlias: string;
    notes: string;
    paymentMethod: PaymentMethod;
    discountPercent: number;
    promoCode: string;
    visaSubMode?: 'online_gateway' | 'nfc_at_table';
  }) => Promise<CafeOrder | null>;
  pendingCheckoutUrl?: string | null;
  onLookupOrder: (orderId: string) => Promise<void>;
  onSubmitReview: (payload: {
    itemId: string;
    authorName: string;
    rating: number;
    comment: string;
  }) => Promise<void>;
  onOpenReceipt: (order: CafeOrder) => void;
  subView: 'menu' | 'tracker';
  onChangeSubView: (v: 'menu' | 'tracker') => void;
  alertsEnabled: boolean;
  onEnableAlerts: () => void;
  openCartSignal?: number;
  openQrSignal?: number;
  closeModalSignal?: number;
  onModalStateChange?: (open: boolean) => void;
  onCartCountChange?: (count: number) => void;
}

export const CustomerMenuView: React.FC<CustomerMenuViewProps> = ({
  lang,
  onLanguageChange,
  currency,
  onCurrencyChange,
  settings,
  categories,
  items,
  reviews,
  deals,
  tableNumber,
  onTableChange,
  activeOrder,
  onPlaceOrder,
  pendingCheckoutUrl = null,
  onLookupOrder,
  onSubmitReview,
  onOpenReceipt,
  subView,
  onChangeSubView,
  alertsEnabled,
  onEnableAlerts,
  openCartSignal = 0,
  openQrSignal = 0,
  closeModalSignal = 0,
  onModalStateChange,
  onCartCountChange,
}) => {
  const t = TRANSLATIONS[lang];
  const theme = useMemo(() => getAppTheme(settings.appTheme), [settings.appTheme]);

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState<number>(6);
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  const [addedFeedbackId, setAddedFeedbackId] = useState<string | null>(null);

  // Checkout state
  const [customerAlias, setCustomerAlias] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card');
  const [visaSubMode, setVisaSubMode] = useState<'nfc_at_table' | 'online_gateway'>(
    settings.visaOnlineEnabled ? 'online_gateway' : 'nfc_at_table'
  );
  const [cardLast4, setCardLast4] = useState('4242');
  const [promoInput, setPromoInput] = useState('');
  const [appliedDeal, setAppliedDeal] = useState<ExclusiveDeal | null>(null);
  const [promoFeedback, setPromoFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [placing, setPlacing] = useState(false);
  const [roomErr, setRoomErr] = useState(false);
  const [orderSubmitError, setOrderSubmitError] = useState<string | null>(null);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [promoSlideIdx, setPromoSlideIdx] = useState(0);
  const [promoPopupDismissed, setPromoPopupDismissed] = useState(false);
  const [promoSoundMuted, setPromoSoundMuted] = useState(false);
  const [promoAutoplayBlocked, setPromoAutoplayBlocked] = useState(false);

  const menuQrUrl = getCustomerMenuQrUrl();

  // Tracker lookup state
  const [lookupInput, setLookupInput] = useState('');

  // Review form state
  const [reviewAuthor, setReviewAuthor] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const activeDeal = useMemo(() => deals.find((d) => d.active) || null, [deals]);

  const todaysOfferItems = useMemo(() => {
    const featured = items.filter((i) => i.featured && i.available);
    const pool = featured.length >= 4 ? featured : items.filter((i) => i.available);
    return pool.slice(0, 8);
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedCategory !== 'all' && item.categoryId !== selectedCategory) return false;
      if (!q) return true;
      const localizedName = getItemName(item, lang).toLowerCase();
      const localizedDesc = getItemDesc(item, lang).toLowerCase();
      return (
        localizedName.includes(q) ||
        localizedDesc.includes(q) ||
        item.nameEn.toLowerCase().includes(q) ||
        item.nameAr.toLowerCase().includes(q)
      );
    });
  }, [items, selectedCategory, searchQuery, lang]);

  const reviewStatsByItem = useMemo(() => {
    const map: Record<string, { avg: number; count: number; list: ItemReview[] }> = {};
    for (const r of reviews) {
      if (!map[r.itemId]) map[r.itemId] = { avg: 0, count: 0, list: [] };
      map[r.itemId].list.push(r);
      map[r.itemId].count += 1;
      map[r.itemId].avg += r.rating;
    }
    for (const k of Object.keys(map)) {
      map[k].avg = Number((map[k].avg / map[k].count).toFixed(1));
    }
    return map;
  }, [reviews]);

  const addToCart = (item: MenuItem) => {
    if (!item.available) return;
    setCart((prev) => {
      const existing = prev.find((e) => e.item.id === item.id);
      if (existing) {
        return prev.map((e) => (e.item.id === item.id ? { ...e, qty: e.qty + 1 } : e));
      }
      return [...prev, { item, qty: 1 }];
    });
    setAddedFeedbackId(item.id);
    setTimeout(() => setAddedFeedbackId((curr) => (curr === item.id ? null : curr)), 1200);
  };

  const updateCartQty = (itemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((e) => (e.item.id === itemId ? { ...e, qty: e.qty + delta } : e))
        .filter((e) => e.qty > 0)
    );
  };

  const cartItemCount = useMemo(() => cart.reduce((sum, e) => sum + e.qty, 0), [cart]);

  useEffect(() => {
    onCartCountChange?.(cartItemCount);
  }, [cartItemCount, onCartCountChange]);

  useEffect(() => {
    if (openCartSignal > 0) setCartOpen(true);
  }, [openCartSignal]);

  useEffect(() => {
    if (openQrSignal > 0) setQrModalOpen(true);
  }, [openQrSignal]);

  useEffect(() => {
    if (closeModalSignal > 0) {
      setSelectedItem(null);
      setCartOpen(false);
      setQrModalOpen(false);
      stopPromoAdAudio();
      setPromoPopupDismissed(true);
    }
  }, [closeModalSignal]);

  const localeCode =
    lang === 'ar' ? 'ar-EG' : lang === 'fr' ? 'fr-FR' : lang === 'de' ? 'de-DE' : lang === 'ru' ? 'ru-RU' : 'en-US';

  const formattedOfferDate = useMemo(() => {
    const raw = activeDeal?.validDate;
    const d = raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T12:00:00`) : new Date();
    return d.toLocaleDateString(localeCode, {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }, [activeDeal?.validDate, localeCode]);

  const promoAd = useMemo(() => {
    const enabled = settings.promoAdEnabled !== false;
    const autoDate = settings.promoAdAutoDate !== false;
    const images = getPromoAdImages(settings);
    const title = getPromoAdTitle(settings, lang);
    const desc = getPromoAdDesc(settings, lang);
    const categoryId = settings.promoAdCategoryId?.trim() || 'hot_drinks';
    const todayDate = new Date().toLocaleDateString(localeCode, {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    return {
      enabled,
      autoDate,
      images,
      title,
      desc,
      categoryId,
      todayDate,
    };
  }, [settings, lang, localeCode]);

  const safePromoIdx = promoAd.images.length > 0 ? promoSlideIdx % promoAd.images.length : 0;
  const hasPromoAdContent = promoAd.images.length > 0 || Boolean(promoAd.title) || Boolean(promoAd.desc);
  const adPopupOpen = subView === 'menu' && promoAd.enabled && hasPromoAdContent && !promoPopupDismissed;
  const promoSoundActive = settings.promoAdSoundEnabled !== false;

  const closePromoPopup = () => {
    stopPromoAdAudio();
    setPromoAutoplayBlocked(false);
    setPromoPopupDismissed(true);
  };

  useEffect(() => {
    onModalStateChange?.(Boolean(selectedItem || cartOpen || qrModalOpen || adPopupOpen));
  }, [selectedItem, cartOpen, qrModalOpen, adPopupOpen, onModalStateChange]);

  useEffect(() => {
    if (!adPopupOpen || !promoSoundActive || promoSoundMuted) {
      stopPromoAdAudio();
      setPromoAutoplayBlocked(false);
      return;
    }

    let cancelled = false;
    let gestureAttached = false;

    const removeGestureListeners = () => {
      if (!gestureAttached) return;
      gestureAttached = false;
      document.removeEventListener('pointerdown', handleUnlockGesture, true);
      document.removeEventListener('keydown', handleUnlockGesture, true);
    };

    const handleUnlockGesture = (ev: Event) => {
      const target = ev.target as HTMLElement | null;
      if (target?.closest('[data-promo-close="true"]')) {
        removeGestureListeners();
        stopPromoAdAudio();
        return;
      }
      removeGestureListeners();
      if (cancelled) return;
      startPromoAdAudio({
        preset: settings.promoAdSoundPreset || 'freshly_groove',
        customUrl: settings.promoAdAudioDataUrl,
        loop: true,
      }).then((res) => {
        if (!cancelled && res.started) {
          setPromoAutoplayBlocked(false);
        }
      });
    };

    startPromoAdAudio({
      preset: settings.promoAdSoundPreset || 'freshly_groove',
      customUrl: settings.promoAdAudioDataUrl,
      loop: true,
    }).then((res) => {
      if (cancelled) {
        stopPromoAdAudio();
        return;
      }
      if (res.blocked) {
        setPromoAutoplayBlocked(true);
        gestureAttached = true;
        document.addEventListener('pointerdown', handleUnlockGesture, true);
        document.addEventListener('keydown', handleUnlockGesture, true);
      } else {
        setPromoAutoplayBlocked(false);
      }
    });

    return () => {
      cancelled = true;
      removeGestureListeners();
      stopPromoAdAudio();
    };
  }, [
    adPopupOpen,
    promoSoundActive,
    promoSoundMuted,
    settings.promoAdSoundPreset,
    settings.promoAdAudioDataUrl,
  ]);

  const heroLanguages: { code: Language; label: string; flag: string }[] = [
    { code: 'ar', label: 'عربي', flag: '🇪🇬' },
    { code: 'en', label: 'EN', flag: '🇬🇧' },
    { code: 'de', label: 'DE', flag: '🇩🇪' },
    { code: 'fr', label: 'FR', flag: '🇫🇷' },
    { code: 'ru', label: 'RU', flag: '🇷🇺' },
  ];

  const cartCalculations = useMemo(() => {
    const rawSubtotal = cart.reduce(
      (sum, entry) => sum + getItemPriceInCurrency(entry.item, currency, settings) * entry.qty,
      0
    );
    const discountPct = appliedDeal ? appliedDeal.discountPercent : 0;
    const discountAmount = (rawSubtotal * discountPct) / 100;
    const subtotalAfterDiscount = Math.max(0, rawSubtotal - discountAmount);
    const taxAmount = (subtotalAfterDiscount * settings.taxPercent) / 100;
    const serviceAmount = (subtotalAfterDiscount * settings.serviceFeePercent) / 100;
    const total = subtotalAfterDiscount + taxAmount + serviceAmount;
    return {
      rawSubtotal,
      discountPct,
      discountAmount,
      subtotalAfterDiscount,
      taxAmount,
      serviceAmount,
      total,
    };
  }, [cart, currency, settings, appliedDeal]);

  const handleApplyPromo = () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      setPromoFeedback(null);
      return;
    }
    const match = deals.find((d) => d.active && d.promoCode.toUpperCase() === code);
    if (match) {
      setAppliedDeal(match);
      setPromoFeedback({
        ok: true,
        text:
          lang === 'ar'
            ? `تم تطبيق خصم ${match.discountPercent}% (${match.promoCode})`
            : `Applied ${match.discountPercent}% off (${match.promoCode})`,
      });
    } else {
      setPromoFeedback({
        ok: false,
        text: lang === 'ar' ? 'كود الخصم غير صالح أو منتهي' : 'Invalid or inactive promo code',
      });
    }
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanRoom = tableNumber.trim();
    if (!cleanRoom) {
      setRoomErr(true);
      return;
    }
    setRoomErr(false);
    setOrderSubmitError(null);
    if (cart.length === 0 || placing) return;
    setPlacing(true);
    try {
      const created = await onPlaceOrder({
        cart,
        tableNumber: cleanRoom,
        customerAlias: customerAlias.trim() || `${t.roomLabel} ${cleanRoom}`,
        notes:
          paymentMethod === 'card'
            ? `${orderNotes ? orderNotes + ' · ' : ''}${
                visaSubMode === 'online_gateway' ? 'Visa Online Gateway' : 'Visa NFC SoftPOS'
              }${cardLast4 ? ` ****${cardLast4}` : ''}`
            : orderNotes.trim(),
        paymentMethod,
        discountPercent: appliedDeal ? appliedDeal.discountPercent : 0,
        promoCode: appliedDeal ? appliedDeal.promoCode : '',
        visaSubMode: paymentMethod === 'card' ? visaSubMode : undefined,
      });
      if (created) {
        setCart([]);
        setOrderNotes('');
        setCartOpen(false);
        onChangeSubView('tracker');
      }
    } catch (err) {
      setOrderSubmitError(
        err instanceof Error && err.message
          ? err.message
          : lang === 'ar'
            ? 'حدث خطأ أثناء إرسال الطلب، حاول مرة أخرى.'
            : 'Failed to submit order. Please try again.'
      );
    } finally {
      setPlacing(false);
    }
  };

  const handlePostReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem || !reviewAuthor.trim() || !reviewComment.trim() || submittingReview) return;
    setSubmittingReview(true);
    try {
      await onSubmitReview({
        itemId: selectedItem.id,
        authorName: reviewAuthor.trim(),
        rating: reviewRating,
        comment: reviewComment.trim(),
      });
      setReviewAuthor('');
      setReviewComment('');
      setReviewRating(5);
    } finally {
      setSubmittingReview(false);
    }
  };

  const selectCategoryAndScroll = (categoryId: string) => {
    setSelectedCategory(categoryId);
    setVisibleLimit(categoryId === 'all' ? 6 : 200);
    const el = document.getElementById('coastal-menu');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const equivalents = getAllCurrencyEquivalents(cartCalculations.total, currency, settings);

  if (subView === 'tracker') {
    const steps: Array<{ key: CafeOrder['status']; label: string }> = [
      { key: 'pending', label: t.statusPending },
      { key: 'preparing', label: t.statusPreparing },
      { key: 'ready', label: t.statusReady },
      { key: 'served', label: t.statusServed },
    ];
    const currentIndex = activeOrder
      ? steps.findIndex((s) => s.key === activeOrder.status)
      : -1;

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 pb-28">
        <div className="bg-white border border-sky-200 rounded-2xl p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-sky-100">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-[#05384C]">{t.trackOrderTitle}</h2>
              <p className="text-sm text-slate-500 mt-1">{t.noLoginBadge}</p>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (lookupInput.trim()) onLookupOrder(lookupInput.trim());
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value)}
                placeholder={t.trackPlaceholder}
                className="min-h-[44px] px-3.5 rounded-xl border border-sky-200 bg-[#F4FAFC] text-sm text-[#05384C] focus:outline-none focus:border-[#0284C7] w-44 sm:w-52"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-xl bg-[#05384C] text-white text-sm font-medium hover:bg-[#084C64] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.trackBtn}
              </button>
            </form>
          </div>

          {!activeOrder ? (
            <div className="py-12 text-center">
              <Anchor className="w-10 h-10 text-sky-400 mx-auto" />
              <p className="mt-3 text-sm text-slate-600">{t.noActiveOrder}</p>
              <button
                onClick={() => onChangeSubView('menu')}
                className="mt-5 min-h-[44px] px-6 rounded-xl bg-gradient-to-b from-[#F5D27A] to-[#C88E1D] text-[#05293A] text-sm font-bold hover:brightness-105 transition-all cursor-pointer"
              >
                {t.heroCta}
              </button>
            </div>
          ) : (
            <div className="pt-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 bg-[#F4FAFC] border border-sky-100 rounded-xl p-4">
                <div>
                  <div className="text-xs text-slate-500">
                    {activeOrder.orderNumber} · {t.roomLabel} {activeOrder.tableNumber} ·{' '}
                    {activeOrder.customerAlias}
                  </div>
                  <div className="text-lg font-bold text-[#05384C] mt-1">
                    {activeOrder.status === 'cancelled'
                      ? t.statusCancelled
                      : activeOrder.status === 'on_hold'
                        ? t.statusOnHold
                        : steps[Math.max(0, currentIndex)]?.label}
                  </div>
                </div>
                <div className="text-end">
                  <div className="text-lg font-bold text-[#05384C] tabular-nums">
                    {formatMoney(activeOrder.totalAmount, activeOrder.currency, lang)}
                  </div>
                  <div className="text-xs text-slate-500">
                    {activeOrder.paymentMethod.toUpperCase()} ·{' '}
                    {activeOrder.paymentStatus === 'pending_gateway'
                      ? lang === 'ar'
                        ? 'بانتظار السحب بالفيزا / البوابة'
                        : 'Pending Visa / NFC'
                      : activeOrder.paymentStatus}
                  </div>
                </div>
              </div>

              {pendingCheckoutUrl && activeOrder.paymentStatus === 'pending_gateway' && (
                <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-[#05384C]">
                    <div className="font-bold">
                      {lang === 'ar'
                        ? 'بوابة الدفع بالفيزا جاهزة لإتمام السداد'
                        : 'Secure Visa Payment Gateway Ready'}
                    </div>
                    <div className="text-slate-600 mt-0.5">
                      {lang === 'ar'
                        ? 'اضغط الزر لإتمام الدفع بالفيزا بأمان، وسيصل إشعار التأكيد للكاشير.'
                        : 'Tap to complete your Visa payment securely via the payment gateway.'}
                    </div>
                  </div>
                  <a
                    href={pendingCheckoutUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[42px] px-4 rounded-xl bg-[#0F479C] text-white text-xs font-extrabold flex items-center justify-center gap-2 hover:brightness-110 shrink-0"
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>{lang === 'ar' ? 'ادفع بالفيزا الآن' : 'Pay by Visa Now'}</span>
                  </a>
                </div>
              )}

              {activeOrder.status !== 'cancelled' && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {steps.map((step, idx) => {
                    const done = currentIndex >= idx;
                    return (
                      <div
                        key={step.key}
                        className={`rounded-xl p-3.5 border transition-colors ${
                          done
                            ? 'bg-sky-50 border-[#0284C7] text-[#05384C]'
                            : 'bg-white border-slate-200 text-slate-400'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-mono-tabular">0{idx + 1}</span>
                          <CheckCircle2
                            className={`w-4 h-4 ${done ? 'text-[#0284C7]' : 'text-slate-300'}`}
                          />
                        </div>
                        <div className="mt-2 text-xs sm:text-sm font-semibold">{step.label}</div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="border-t border-sky-100 pt-4 space-y-2">
                {activeOrder.items.map((it, i) => (
                  <div key={`${it.itemId}_${i}`} className="flex items-center justify-between text-sm">
                    <span className="text-slate-700">
                      {it.qty} × {it.name}
                    </span>
                    <span className="font-medium text-[#05384C] tabular-nums">
                      {formatMoney(it.unitPrice * it.qty, activeOrder.currency, lang)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  onClick={() => onOpenReceipt(activeOrder)}
                  className="min-h-[44px] px-5 rounded-xl bg-[#05384C] text-white text-sm font-medium flex items-center gap-2 hover:bg-[#084C64] transition-colors cursor-pointer"
                >
                  <Receipt className="w-4 h-4" />
                  <span>{t.viewReceipt}</span>
                </button>
                <button
                  onClick={() => onChangeSubView('menu')}
                  className="min-h-[44px] px-5 rounded-xl border border-sky-200 text-[#05384C] text-sm font-medium hover:bg-sky-50 transition-colors cursor-pointer"
                >
                  {t.navMenu}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`pb-28 ${theme.menuPageBgClass}`}>
      {/* 1. Luxury Hero Banner */}
      <section className={`relative overflow-hidden border-b-2 ${theme.headerBorderClass} ${theme.headerBgClass}`}>
        <img
          src={resolveAssetUrl(YACHT_HERO_IMAGE_PATH)}
          alt={settings.cafeName}
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          className="absolute inset-0"
          style={{
            background: theme.heroOverlay,
          }}
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-8 sm:py-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            {/* Brand Lockup (FRESHLY in Pacifico + Premier Beveridge Co) */}
            <div className="flex items-center gap-3.5">
              <CoastalLogo
                palette={settings.logoPalette}
                logoUrl={settings.logoUrl}
                variant="goldCrest"
                size={60}
                className="shrink-0 drop-shadow-md"
              />
              <div>
                <h1
                  className="font-pacifico text-4xl sm:text-5xl font-normal tracking-wide leading-tight drop-shadow-[0_2px_8px_rgba(0,0,0,0.65)]"
                  style={{
                    background: `linear-gradient(180deg, #FFF7D1 0%, ${theme.accentLightHex} 52%, ${theme.accentHex} 100%)`,
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                  }}
                >
                  FRESHLY
                </h1>
                <div className={`mt-0.5 text-xs sm:text-sm font-bold tracking-[0.18em] ${theme.accentTextClass} drop-shadow uppercase`}>
                  Premier Beveridge Co
                </div>
              </div>
            </div>

            {/* Right Tagline Ribbon + Side-by-Side Currency & Language Buttons + Quick Actions */}
            <div className="flex flex-col items-start md:items-end gap-3">
              <div
                className={`px-5 py-2 rounded-xl border ${theme.offerBannerBorderClass} ${theme.offerBannerGradientClass} ${theme.offerBannerTextClass} shadow-lg font-bold text-sm sm:text-base italic tracking-wide`}
              >
                {settings.tagline || 'Good Drinks... Good Mood'}
              </div>

              {/* Currency & Language Buttons Side-by-Side Directly Under Tagline */}
              <div className="flex flex-wrap items-center gap-2">
                <div className={`inline-flex items-center gap-1 p-1 rounded-xl ${theme.headerBgClass}/90 border ${theme.headerBorderClass} shadow-md`}>
                  {(['EGP', 'USD', 'EUR'] as Currency[]).map((code) => {
                    const active = currency === code;
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() => onCurrencyChange(code)}
                        className={`min-h-[34px] px-3 rounded-lg text-xs font-extrabold tracking-wide transition-all cursor-pointer whitespace-nowrap ${
                          active
                            ? `${theme.pillActiveGradientClass} ${theme.pillActiveTextClass} shadow-sm`
                            : `bg-white/92 ${theme.primaryTextClass} hover:bg-white`
                        }`}
                      >
                        {code}
                      </button>
                    );
                  })}
                </div>

                <div className={`inline-flex flex-wrap items-center gap-1 p-1 rounded-xl ${theme.headerBgClass}/90 border ${theme.headerBorderClass} shadow-md`}>
                  {heroLanguages.map((item) => {
                    const active = lang === item.code;
                    return (
                      <button
                        key={item.code}
                        type="button"
                        onClick={() => onLanguageChange(item.code)}
                        className={`min-h-[34px] px-2.5 rounded-lg text-[11px] sm:text-xs font-bold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
                          active
                            ? `${theme.pillActiveGradientClass} ${theme.pillActiveTextClass} shadow-sm`
                            : `bg-white/92 ${theme.primaryTextClass} hover:bg-white`
                        }`}
                      >
                        <span>{item.label}</span>
                        <span aria-hidden="true">{item.flag}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setQrModalOpen(true)}
                  className={`min-h-[38px] px-3.5 rounded-xl ${theme.headerBgClass}/90 border ${theme.headerBorderClass} ${theme.accentTextClass} text-xs font-semibold flex items-center gap-2 hover:brightness-110 transition-colors cursor-pointer`}
                >
                  <QrCode className={`w-4 h-4 ${theme.accentTextClass}`} />
                  <span>{t.singleQrLabel}</span>
                </button>

                <button
                  type="button"
                  onClick={onEnableAlerts}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer ${
                    alertsEnabled
                      ? 'bg-emerald-900/85 border-emerald-300/60 text-emerald-100'
                      : `bg-white/92 ${theme.surfaceBorderClass} ${theme.primaryTextClass} hover:bg-white`
                  }`}
                >
                  <BellRing className="w-3.5 h-3.5" style={{ color: theme.secondaryHex }} />
                  <span>{alertsEnabled ? t.alertsActive : t.enableAlerts}</span>
                </button>

                <PWAInstallButton lang={lang} variant="hero" theme={theme} />

                {promoAd.enabled && hasPromoAdContent && promoPopupDismissed && (
                  <button
                    type="button"
                    onClick={() => setPromoPopupDismissed(false)}
                    className={`min-h-[38px] px-3.5 rounded-xl bg-white/92 border ${theme.surfaceBorderClass} ${theme.primaryTextClass} text-xs font-semibold flex items-center gap-1.5 hover:bg-white transition-colors cursor-pointer`}
                  >
                    <Sparkles className="w-3.5 h-3.5" style={{ color: theme.accentHex }} />
                    <span>{lang === 'ar' ? 'عرض الإعلان' : 'Promo Ad'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. TODAY'S OFFERS FIRST IN MENU WITH DATE */}
      <section className={`relative overflow-hidden border-b ${theme.surfaceBorderClass}`}>
        <img
          src={resolveAssetUrl(OCEAN_BACKDROP_IMAGE_PATH)}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover opacity-30"
        />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-7">
          {/* Ribbon Header + Offer Date */}
          <div className={`max-w-xl mx-auto rounded-2xl border-2 ${theme.offerBannerBorderClass} px-5 py-3.5 text-center shadow-lg ${theme.offerBannerGradientClass}`}>
            <div className={`flex flex-wrap items-center justify-center gap-2 text-lg sm:text-2xl font-extrabold ${theme.offerBannerTextClass}`}>
              <Star className="w-5 h-5 fill-current" />
              <span>{settings.todaysOffersTitle?.trim() || t.todaysOffersTitle}</span>
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg ${theme.headerBgClass} ${theme.accentTextClass} text-xs font-bold`}>
                <Calendar className="w-3.5 h-3.5" />
                <span>{formattedOfferDate}</span>
              </span>
            </div>
            <div className={`text-xs sm:text-sm font-semibold ${theme.offerBannerTextClass} opacity-90 mt-1`}>
              {settings.todaysOffersSubtitle?.trim() || t.todaysOffersSub}
            </div>
            {activeDeal && (
              <button
                type="button"
                onClick={() => {
                  setPromoInput(activeDeal.promoCode);
                  setAppliedDeal(activeDeal);
                  setCartOpen(true);
                }}
                className={`mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg ${theme.headerBgClass} ${theme.accentTextClass} text-xs font-mono-tabular font-bold hover:brightness-110 cursor-pointer`}
              >
                <Tag className="w-3.5 h-3.5" />
                <span>
                  {getDealTitle(activeDeal, lang)} · {activeDeal.promoCode} (-{activeDeal.discountPercent}%)
                </span>
              </button>
            )}
          </div>

          {/* Today's Offer Product Cards Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 mt-5">
            {todaysOfferItems.map((item) => {
              const unitPrice = getItemPriceInCurrency(item, currency, settings);
              const isAdded = addedFeedbackId === item.id;
              return (
                <article
                  key={`offer_${item.id}`}
                  className={`bg-white rounded-2xl border-2 ${theme.surfaceBorderClass} overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col justify-between`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedItem(item)}
                    className="relative aspect-[4/3] w-full bg-white overflow-hidden block cursor-pointer"
                  >
                    {item.imageUrl && (
                      <img
                        src={resolveAssetUrl(item.imageUrl)}
                        alt={getItemName(item, lang)}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover"
                      />
                    )}
                    {/* Signature Red Special Offer Corner Ribbon */}
                    <span className="absolute top-2 start-2 px-2.5 py-1 rounded-lg bg-[#D91B23] text-white text-[10px] sm:text-xs font-extrabold shadow">
                      {t.specialOfferLabel}
                    </span>
                  </button>

                  <div className="px-2.5 pt-2 pb-1 text-center">
                    <button
                      type="button"
                      onClick={() => setSelectedItem(item)}
                      className={`text-xs sm:text-sm font-bold ${theme.primaryTextClass} hover:opacity-80 line-clamp-1 cursor-pointer`}
                    >
                      {getItemName(item, lang)}
                    </button>
                  </div>

                  {/* Theme Price + Quick Add Bar */}
                  <button
                    type="button"
                    onClick={() => addToCart(item)}
                    className={`mx-2 mb-2 min-h-[38px] px-3 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isAdded
                        ? 'bg-emerald-600 text-white'
                        : `${theme.primaryBtnGradientClass} text-white hover:brightness-110`
                    }`}
                  >
                    <span className={`tabular-nums ${theme.accentTextClass}`}>
                      {formatMoney(unitPrice, currency, lang)}
                    </span>
                    <span className="flex items-center gap-1 text-[11px]">
                      {isAdded ? <CheckCircle2 className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                    </span>
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Ornate Arched "Our Menu" Header */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-6 relative z-10">
        <div className={`max-w-xl mx-auto rounded-2xl border-2 ${theme.menuHeaderBorderClass} ${theme.menuHeaderGradientClass} px-6 py-3 text-center shadow-lg`}>
          <div className="text-xl sm:text-2xl font-extrabold text-white tracking-wide">
            {t.ourMenuTitle}
          </div>
          <div className={`text-xs sm:text-sm ${theme.menuHeaderSubTextClass} mt-0.5`}>{t.chooseFavoriteDrink}</div>
        </div>
      </div>

      {/* 4. Visual Photo Category Cards Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 mt-6">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 sm:gap-4">
          {/* "All Drinks" Photo Card */}
          <button
            type="button"
            onClick={() => selectCategoryAndScroll('all')}
            className={`group rounded-2xl overflow-hidden bg-white border-2 transition-all text-center shadow-xs hover:shadow-md cursor-pointer ${
              selectedCategory === 'all'
                ? theme.catActiveCardClass
                : theme.catIdleCardClass
            }`}
          >
            <div className="aspect-[4/3] w-full overflow-hidden bg-sky-100">
              <img
                src={resolveAssetUrl(YACHT_HERO_IMAGE_PATH)}
                alt={t.allDrinksCard}
                decoding="async"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
            </div>
            <div
              className={`py-2 px-2 text-xs sm:text-sm font-bold truncate ${
                selectedCategory === 'all'
                  ? theme.catActiveBarClass
                  : theme.catIdleBarClass
              }`}
            >
              {t.allDrinksCard}
            </div>
          </button>

          {categories.map((cat) => {
            const active = selectedCategory === cat.id;
            const catThumb =
              cat.imageUrl?.trim() ||
              CATEGORY_THUMBNAILS[cat.id] ||
              items.find((i) => i.categoryId === cat.id && i.imageUrl)?.imageUrl ||
              '/freshly-images/ic_classic.webp';
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => selectCategoryAndScroll(cat.id)}
                className={`group rounded-2xl overflow-hidden bg-white border-2 transition-all text-center shadow-xs hover:shadow-md cursor-pointer ${
                  active
                    ? theme.catActiveCardClass
                    : theme.catIdleCardClass
                }`}
              >
                <div className={`aspect-[4/3] w-full overflow-hidden ${theme.surfaceSoftBgClass}`}>
                  <img
                    src={resolveAssetUrl(catThumb)}
                    alt={getCategoryName(cat, lang)}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div
                  className={`py-2 px-2 text-xs sm:text-sm font-bold truncate ${
                    active
                      ? theme.catActiveBarClass
                      : theme.catIdleBarClass
                  }`}
                >
                  {getCategoryName(cat, lang)}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 5. Search & Full Interactive Menu Catalog */}
      <section id="coastal-menu" className="max-w-7xl mx-auto px-4 sm:px-6 mt-8">
        <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border ${theme.surfaceBorderClass} rounded-2xl p-4 shadow-2xs`}>
          <div className="flex items-center gap-2.5">
            <Waves className="w-5 h-5 shrink-0" style={{ color: theme.secondaryHex }} />
            <h2 className={`text-base sm:text-lg font-extrabold ${theme.primaryTextClass}`}>
              {(() => {
                if (selectedCategory === 'all') return t.allCategories;
                const matched = categories.find((c) => c.id === selectedCategory);
                return matched ? getCategoryName(matched, lang) : t.allCategories;
              })()}
            </h2>
            <span className="text-xs text-slate-500 tabular-nums">({filteredItems.length})</span>
          </div>

          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className={`w-full min-h-[42px] ps-10 pe-4 rounded-xl border ${theme.surfaceBorderClass} ${theme.surfaceSoftBgClass} text-sm ${theme.primaryTextClass} placeholder:text-slate-400 focus:outline-none`}
            />
          </div>
        </div>

        {/* Coordinated Side-by-Side Menu Product Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 mt-6">
          {(searchQuery.trim() ? filteredItems : filteredItems.slice(0, visibleLimit)).map((item) => {
            const unitPrice = getItemPriceInCurrency(item, currency, settings);
            const revStats = reviewStatsByItem[item.id];
            const isAdded = addedFeedbackId === item.id;
            const cat = categories.find((c) => c.id === item.categoryId);

            return (
              <article
                key={item.id}
                className={`bg-white border-2 ${theme.surfaceBorderClass} rounded-2xl overflow-hidden flex flex-col justify-between hover:shadow-md transition-all`}
              >
                <div>
                  <button
                    type="button"
                    onClick={() => setSelectedItem(item)}
                    className={`w-full aspect-[4/3] ${theme.surfaceSoftBgClass} relative overflow-hidden block text-start cursor-pointer`}
                  >
                    {item.imageUrl ? (
                      <img
                        src={resolveAssetUrl(item.imageUrl)}
                        alt={getItemName(item, lang)}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className={`w-full h-full flex flex-col items-center justify-center ${theme.primaryTextClass} opacity-60 gap-2 p-4`}>
                        <Waves className="w-8 h-8" />
                        <span className="text-xs font-medium">{getItemName(item, lang)}</span>
                      </div>
                    )}
                    {!item.available && (
                      <div className="absolute inset-0 bg-slate-900/60 flex items-center justify-center">
                        <span className="text-white text-xs font-semibold tracking-wide">
                          {t.unavailableLabel}
                        </span>
                      </div>
                    )}
                  </button>

                  <div className="p-2.5 sm:p-3.5">
                    <div className="flex items-center justify-between gap-1.5 text-[10px] sm:text-xs text-slate-500">
                      <span className="truncate">
                        {cat ? getCategoryName(cat, lang) : ''}
                        {item.featured ? ` · ${t.featuredLabel}` : ''}
                      </span>
                      <span className={`flex items-center gap-0.5 shrink-0 tabular-nums ${theme.primaryTextClass} font-semibold`}>
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                        <span>{revStats ? `${revStats.avg}` : '5.0'}</span>
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedItem(item)}
                      className="mt-1 text-start w-full cursor-pointer"
                    >
                      <h3 className={`text-xs sm:text-sm font-bold ${theme.primaryTextClass} hover:opacity-80 transition-colors line-clamp-1`}>
                        {getItemName(item, lang)}
                      </h3>
                    </button>

                    <p className="mt-0.5 text-[11px] sm:text-xs text-slate-600 line-clamp-2 leading-snug">
                      {getItemDesc(item, lang)}
                    </p>

                    <div className="mt-1.5 text-[10px] sm:text-[11px] text-slate-400 tabular-nums">
                      {item.prepMinutes} {t.prepMins} · {item.calories} {t.caloriesLabel}
                    </div>
                  </div>
                </div>

                {/* Theme Price + Add Footer */}
                <div className={`px-2.5 sm:px-3.5 pb-3 pt-2 flex items-center justify-between gap-2 border-t ${theme.surfaceBorderClass} ${theme.surfaceSoftBgClass}`}>
                  <div className="min-w-0">
                    <div className={`text-xs sm:text-sm font-extrabold ${theme.primaryTextClass} tabular-nums truncate`}>
                      {formatMoney(unitPrice, currency, lang)}
                    </div>
                    <div className="text-[10px] text-slate-400 tabular-nums">
                      {currency !== 'USD' ? `$${item.priceUsd.toFixed(2)}` : `${item.priceEgp} EGP`}
                    </div>
                  </div>

                  <button
                    disabled={!item.available}
                    onClick={() => addToCart(item)}
                    className={`min-h-[36px] sm:min-h-[40px] px-2.5 sm:px-3.5 rounded-xl text-[11px] sm:text-xs font-bold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      !item.available
                        ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                        : isAdded
                          ? 'bg-emerald-600 text-white'
                          : `${theme.primaryBtnGradientClass} text-white hover:brightness-110`
                    }`}
                  >
                    {isAdded ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Plus className={`w-3.5 h-3.5 ${theme.accentTextClass}`} />}
                    <span className="hidden sm:inline">{isAdded ? t.addedToast : t.addToCart}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        {!searchQuery.trim() && filteredItems.length > visibleLimit && (
          <div className="mt-8 flex justify-center">
            <button
              type="button"
              onClick={() => setVisibleLimit((prev) => prev + 18)}
              className={`min-h-[44px] px-7 rounded-xl ${theme.primaryBtnGradientClass} border ${theme.menuHeaderBorderClass} text-white text-sm font-bold hover:brightness-110 transition-all cursor-pointer shadow`}
            >
              {lang === 'ar'
                ? `عرض المزيد من الأصناف (${filteredItems.length - visibleLimit})`
                : `Show More Items (${filteredItems.length - visibleLimit})`}
            </button>
          </div>
        )}
      </section>

      {/* 6. Storefront Contact Details & Exchange / Refund Policy (5-Language Localized) */}
      <footer className="max-w-7xl mx-auto px-4 sm:px-6 mt-10">
        <div className={`bg-white border ${theme.surfaceBorderClass} rounded-2xl p-5 sm:p-7 space-y-6 shadow-xs`}>
          {/* Contact Information Row */}
          {settings.showContactDetails !== false && (
            <div className={`flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b ${theme.surfaceBorderClass}`}>
              <div>
                <h2 className={`text-base sm:text-lg font-extrabold ${theme.primaryTextClass}`}>
                  {t.contactSectionTitle}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {settings.cafeName}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <a
                  href="mailto:okamel441@gmail.com"
                  className={`min-h-[44px] px-4 rounded-xl border ${theme.surfaceBorderClass} ${theme.surfaceSoftBgClass} ${theme.primaryTextClass} text-xs sm:text-sm font-semibold inline-flex items-center gap-2 hover:opacity-85 transition-opacity`}
                >
                  <Mail className="w-4 h-4 shrink-0" style={{ color: theme.secondaryHex }} />
                  <span className="text-slate-500 font-normal">{t.contactEmailLabel}:</span>
                  <span dir="ltr" className="font-mono-tabular">okamel441@gmail.com</span>
                </a>

                <a
                  href="tel:+201119843222"
                  className={`min-h-[44px] px-4 rounded-xl border ${theme.surfaceBorderClass} ${theme.surfaceSoftBgClass} ${theme.primaryTextClass} text-xs sm:text-sm font-semibold inline-flex items-center gap-2 hover:opacity-85 transition-opacity`}
                >
                  <Phone className="w-4 h-4 shrink-0" style={{ color: theme.secondaryHex }} />
                  <span className="text-slate-500 font-normal">{t.contactPhoneLabel}:</span>
                  <span dir="ltr" className="font-mono-tabular">+201119843222</span>
                </a>
              </div>
            </div>
          )}

          {/* Refund & Exchange Policy */}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <h3 className={`text-base sm:text-lg font-extrabold ${theme.primaryTextClass} flex items-center gap-2`}>
                <ShieldCheck className="w-5 h-5 shrink-0" style={{ color: theme.secondaryHex }} />
                <span>{t.policyTitle}</span>
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-4xl">
                {t.policyIntro}
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Eligible Cases */}
              <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-4 space-y-2.5">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-emerald-950">
                      {t.policyEligibleTitle}
                    </h4>
                    <p className="text-[11px] sm:text-xs text-emerald-800/90 mt-0.5">
                      {t.policyEligibleSub}
                    </p>
                  </div>
                </div>
                <ul className="space-y-1.5 text-xs text-slate-700 ps-5 list-disc leading-relaxed">
                  {t.policyEligibleItems.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              </div>

              {/* Ineligible Cases */}
              <div className="rounded-xl border border-rose-200/80 bg-rose-50/35 p-4 space-y-2.5">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
                  <h4 className="text-xs sm:text-sm font-bold text-rose-950">
                    {t.policyIneligibleTitle}
                  </h4>
                </div>
                <ul className="space-y-1.5 text-xs text-slate-700 ps-5 list-disc leading-relaxed">
                  {t.policyIneligibleItems.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Important Notes & Closing */}
            <div className={`rounded-xl border ${theme.surfaceBorderClass} ${theme.surfaceSoftBgClass} p-4 space-y-2`}>
              <div className={`flex items-center gap-2 text-xs sm:text-sm font-bold ${theme.primaryTextClass}`}>
                <FileText className="w-4 h-4 shrink-0" style={{ color: theme.secondaryHex }} />
                <span>{t.policyNotesTitle}</span>
              </div>
              <ul className="space-y-1 text-xs text-slate-600 ps-5 list-disc leading-relaxed">
                {t.policyNotesItems.map((note, i) => (
                  <li key={i}>{note}</li>
                ))}
              </ul>
              <p className={`pt-2 border-t ${theme.surfaceBorderClass} text-xs sm:text-sm font-bold ${theme.primaryTextClass}`}>
                {t.policyClosing}
              </p>
            </div>
          </div>
        </div>
      </footer>

      {/* Floating Cart Summary Pill on Desktop */}
      {cartItemCount > 0 && (
        <div className="hidden md:flex fixed bottom-20 end-6 z-30">
          <button
            onClick={() => setCartOpen(true)}
            className={`min-h-[48px] px-6 rounded-2xl ${theme.primaryBtnGradientClass} border ${theme.menuHeaderBorderClass} text-white shadow-xl flex items-center gap-4 hover:brightness-110 transition-all cursor-pointer`}
          >
            <div className="flex items-center gap-2">
              <ShoppingBag className={`w-5 h-5 ${theme.accentTextClass}`} />
              <span className="text-sm font-bold">
                {t.cartTitle} ({cartItemCount})
              </span>
            </div>
            <span className={`text-sm font-extrabold tabular-nums ${theme.accentTextClass}`}>
              {formatMoney(cartCalculations.total, currency, lang)}
            </span>
          </button>
        </div>
      )}

      {/* Item Detail & Customer Reviews Modal */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto">
          <div className="w-full max-w-2xl bg-white rounded-3xl border-2 border-sky-200 shadow-2xl overflow-hidden my-auto max-h-[90vh] flex flex-col">
            <div className="relative h-56 sm:h-64 bg-sky-100 shrink-0">
              <img
                src={resolveAssetUrl(selectedItem.imageUrl)}
                alt={getItemName(selectedItem, lang)}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <button
                onClick={() => setSelectedItem(null)}
                className="absolute top-3 end-3 min-h-[40px] min-w-[40px] rounded-full bg-white/95 text-[#05384C] flex items-center justify-center shadow hover:bg-white cursor-pointer"
                aria-label={t.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h3 className="text-xl font-bold text-[#05384C]">{getItemName(selectedItem, lang)}</h3>
                  <p className="mt-1.5 text-sm text-slate-600">{getItemDesc(selectedItem, lang)}</p>
                  <div className="mt-2 text-xs text-slate-500 tabular-nums">
                    {selectedItem.prepMinutes} {t.prepMins} · {selectedItem.calories} {t.caloriesLabel}
                  </div>
                </div>
                <div className="text-end">
                  <div className="text-xl font-bold text-[#05384C] tabular-nums">
                    {formatMoney(getItemPriceInCurrency(selectedItem, currency, settings), currency, lang)}
                  </div>
                  <button
                    disabled={!selectedItem.available}
                    onClick={() => {
                      addToCart(selectedItem);
                      setSelectedItem(null);
                    }}
                    className="mt-2 min-h-[44px] px-5 rounded-xl bg-gradient-to-b from-[#074B63] to-[#042E3F] text-white text-sm font-bold hover:brightness-110 transition-all cursor-pointer"
                  >
                    {t.addToCart}
                  </button>
                </div>
              </div>

              {/* Reviews Section */}
              <div className="border-t border-sky-100 pt-5 space-y-4">
                <h4 className="text-sm font-semibold text-[#05384C] flex items-center gap-2">
                  <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                  <span>{t.reviewsLabel}</span>
                </h4>

                <div className="space-y-3 max-h-48 overflow-y-auto">
                  {(reviewStatsByItem[selectedItem.id]?.list || []).length === 0 ? (
                    <p className="text-xs text-slate-500">{t.noReviewsYet}</p>
                  ) : (
                    reviewStatsByItem[selectedItem.id].list.map((rev) => (
                      <div key={rev.id} className="bg-[#F4FAFC] border border-sky-100 rounded-xl p-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#05384C]">{rev.authorName}</span>
                          <span className="flex items-center gap-0.5 text-amber-500 tabular-nums">
                            {Array.from({ length: rev.rating }).map((_, idx) => (
                              <Star key={idx} className="w-3 h-3 fill-amber-400 text-amber-400" />
                            ))}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">{rev.comment}</p>
                      </div>
                    ))
                  )}
                </div>

                {/* Add Review Form */}
                <form onSubmit={handlePostReview} className="bg-sky-50/50 border border-sky-100 rounded-xl p-4 space-y-3">
                  <div className="text-xs font-semibold text-[#05384C]">{t.writeReview}</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      maxLength={60}
                      value={reviewAuthor}
                      onChange={(e) => setReviewAuthor(e.target.value)}
                      placeholder={t.yourName}
                      className="min-h-[40px] px-3 rounded-lg border border-sky-200 bg-white text-xs text-[#05384C] focus:outline-none focus:border-[#0284C7]"
                    />
                    <div className="flex items-center gap-2 min-h-[40px] px-3 rounded-lg border border-sky-200 bg-white">
                      <span className="text-xs text-slate-500">{t.yourRating}:</span>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setReviewRating(star)}
                          className="p-0.5 cursor-pointer"
                        >
                          <Star
                            className={`w-4 h-4 ${
                              star <= reviewRating
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-slate-300'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea
                    required
                    maxLength={480}
                    rows={2}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder={t.yourComment}
                    className="w-full p-3 rounded-lg border border-sky-200 bg-white text-xs text-[#05384C] focus:outline-none focus:border-[#0284C7]"
                  />
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="min-h-[40px] px-4 rounded-lg bg-[#05384C] text-white text-xs font-medium hover:bg-[#084C64] transition-colors cursor-pointer"
                  >
                    {t.submitReview}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Slide-Over Cart & Integrated Electronic Payment Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/55">
          <div className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl">
            <div
              className={`px-5 pb-4 pt-[calc(1rem+env(safe-area-inset-top,0px))] border-b ${theme.surfaceBorderClass} flex items-center justify-between ${theme.headerBgClass} text-white`}
            >
              <div className="flex items-center gap-2">
                <ShoppingBag className={`w-4 h-4 ${theme.accentTextClass}`} />
                <h3 className="text-base font-bold">
                  {t.cartTitle}
                  {tableNumber.trim() ? ` · ${t.roomLabel} ${tableNumber.trim()}` : ''}
                </h3>
              </div>
              <button
                onClick={() => setCartOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-sky-100 hover:bg-white/10 cursor-pointer"
                aria-label={t.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleCheckout}
              className="flex-1 overflow-y-auto p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] space-y-5"
            >
              {cart.length === 0 ? (
                <div className="py-12 text-center">
                  <Waves className="w-10 h-10 text-sky-300 mx-auto" />
                  <div className="mt-3 text-sm font-semibold text-[#05384C]">{t.emptyCart}</div>
                  <p className="mt-1 text-xs text-slate-500">{t.emptyCartSub}</p>
                </div>
              ) : (
                <>
                  <div className="space-y-3">
                    {cart.map((entry) => {
                      const p = getItemPriceInCurrency(entry.item, currency, settings);
                      return (
                        <div
                          key={entry.item.id}
                          className="flex items-center justify-between gap-3 pb-3 border-b border-sky-50"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-semibold text-[#05384C] truncate">
                              {getItemName(entry.item, lang)}
                            </div>
                            <div className="text-xs text-slate-500 tabular-nums">
                              {formatMoney(p, currency, lang)}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => updateCartQty(entry.item.id, -1)}
                              className="min-h-[36px] min-w-[36px] rounded-lg border border-sky-200 flex items-center justify-center text-[#05384C] hover:bg-sky-50 cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-6 text-center text-sm font-semibold tabular-nums">
                              {entry.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(entry.item.id, 1)}
                              className="min-h-[36px] min-w-[36px] rounded-lg border border-sky-200 flex items-center justify-center text-[#05384C] hover:bg-sky-50 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Promo Code */}
                  <div className="space-y-1.5">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={promoInput}
                        onChange={(e) => {
                          setPromoInput(e.target.value);
                          if (promoFeedback) setPromoFeedback(null);
                        }}
                        placeholder={t.promoPlaceholder}
                        className="flex-1 min-h-[42px] px-3 rounded-xl border border-sky-200 text-xs text-[#05384C] focus:outline-none focus:border-[#0284C7]"
                      />
                      <button
                        type="button"
                        onClick={handleApplyPromo}
                        className="min-h-[42px] px-4 rounded-xl bg-sky-50 border border-sky-200 text-xs font-semibold text-[#05384C] hover:bg-sky-100 cursor-pointer"
                      >
                        {t.applyPromo}
                      </button>
                    </div>
                    {promoFeedback && (
                      <p
                        className={`text-[11px] font-semibold px-1 ${
                          promoFeedback.ok ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {promoFeedback.text}
                      </p>
                    )}
                  </div>

                  {/* Required Room Number & Optional Guest Name & Notes */}
                  <div className="space-y-3">
                    <div>
                      <label htmlFor="checkout-room-input" className="text-xs font-semibold text-[#05384C] block mb-1">
                        {t.roomNumberRequired}
                      </label>
                      <input
                        id="checkout-room-input"
                        type="text"
                        required
                        maxLength={24}
                        value={tableNumber}
                        onChange={(e) => {
                          onTableChange(e.target.value);
                          if (e.target.value.trim()) setRoomErr(false);
                        }}
                        placeholder={t.roomPlaceholder}
                        className={`w-full min-h-[44px] px-3.5 rounded-xl border text-sm text-[#05384C] focus:outline-none ${
                          roomErr
                            ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500'
                            : 'border-sky-200 focus:border-[#0284C7]'
                        }`}
                      />
                      {roomErr && (
                        <p className="mt-1 text-xs text-rose-600 font-medium">{t.roomErrRequired}</p>
                      )}
                    </div>
                    <input
                      type="text"
                      maxLength={60}
                      value={customerAlias}
                      onChange={(e) => setCustomerAlias(e.target.value)}
                      placeholder={t.customerAlias}
                      className="w-full min-h-[42px] px-3.5 rounded-xl border border-sky-200 text-sm text-[#05384C] focus:outline-none focus:border-[#0284C7]"
                    />
                    <textarea
                      rows={2}
                      maxLength={250}
                      value={orderNotes}
                      onChange={(e) => setOrderNotes(e.target.value)}
                      placeholder={t.orderNotes}
                      className="w-full p-3 rounded-xl border border-sky-200 text-sm text-[#05384C] focus:outline-none focus:border-[#0284C7]"
                    />
                  </div>

                  {/* Integrated Electronic Payment Methods */}
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-[#05384C] block">
                      {t.paymentMethodLabel}
                    </label>
                    <div className="grid grid-cols-1 gap-2">
                      {(
                        [
                          { id: 'card', label: t.payCard, icon: CreditCard },
                          { id: 'apple_pay', label: t.payApple, icon: Smartphone },
                          { id: 'instapay', label: t.payInstapay, icon: Wallet },
                          { id: 'cash', label: t.payCash, icon: Receipt },
                        ] as const
                      ).map((pm) => {
                        const Icon = pm.icon;
                        const active = paymentMethod === pm.id;
                        return (
                          <button
                            key={pm.id}
                            type="button"
                            onClick={() => setPaymentMethod(pm.id)}
                            className={`min-h-[44px] px-3.5 rounded-xl border flex items-center gap-3 text-xs font-medium transition-colors cursor-pointer ${
                              active
                                ? 'bg-sky-50 border-[#0284C7] text-[#05384C]'
                                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            <Icon className={`w-4 h-4 ${active ? 'text-[#0284C7]' : 'text-slate-400'}`} />
                            <span>{pm.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {paymentMethod === 'card' && (
                      <div className="p-3 rounded-xl bg-[#F4FAFC] border border-sky-200 space-y-2.5 text-xs">
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setVisaSubMode('nfc_at_table')}
                            className={`min-h-[38px] px-2.5 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
                              visaSubMode === 'nfc_at_table'
                                ? 'bg-[#0F479C] text-white border-[#0F479C]'
                                : 'bg-white text-[#05384C] border-sky-200 hover:bg-sky-50'
                            }`}
                          >
                            {lang === 'ar'
                              ? 'فيزا باللمس NFC (عند الكاشير)'
                              : 'Visa NFC Tap (Cashier Phone)'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setVisaSubMode('online_gateway')}
                            className={`min-h-[38px] px-2.5 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
                              visaSubMode === 'online_gateway'
                                ? 'bg-[#0F479C] text-white border-[#0F479C]'
                                : 'bg-white text-[#05384C] border-sky-200 hover:bg-sky-50'
                            }`}
                          >
                            {lang === 'ar' ? 'فيزا أونلاين (بوابة الدفع)' : 'Visa Online Gateway'}
                          </button>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-600 text-[11px]">
                            {visaSubMode === 'nfc_at_table'
                              ? lang === 'ar'
                                ? 'سيصل الطلب للكاشير للسحب عبر NFC من الموبايل'
                                : 'Cashier will tap your Visa card via mobile NFC SoftPOS'
                              : lang === 'ar'
                                ? 'آخر 4 أرقام بالبطاقة (اختياري للمرجع)'
                                : 'Last 4 digits (optional reference)'}
                          </span>
                          <input
                            type="text"
                            maxLength={4}
                            value={cardLast4}
                            onChange={(e) => setCardLast4(e.target.value.replace(/\D/g, ''))}
                            aria-label="Card last 4 digits"
                            className="w-16 px-2 py-1 rounded border border-sky-200 bg-white text-center font-mono-tabular"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Totals & Multi-Currency Breakdown */}
                  <div className="bg-[#F4FAFC] border border-sky-100 rounded-2xl p-4 space-y-2 text-xs">
                    <div className="flex justify-between text-slate-600">
                      <span>{t.subtotal}</span>
                      <span className="tabular-nums">
                        {formatMoney(cartCalculations.rawSubtotal, currency, lang)}
                      </span>
                    </div>
                    {cartCalculations.discountAmount > 0 && (
                      <div className="flex justify-between text-emerald-700 font-medium">
                        <span>
                          {t.discountLabel} ({cartCalculations.discountPct}%)
                        </span>
                        <span className="tabular-nums">
                          -{formatMoney(cartCalculations.discountAmount, currency, lang)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between text-slate-600">
                      <span>
                        {t.tax} ({settings.taxPercent}%)
                      </span>
                      <span className="tabular-nums">
                        {formatMoney(cartCalculations.taxAmount, currency, lang)}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>
                        {t.serviceFee} ({settings.serviceFeePercent}%)
                      </span>
                      <span className="tabular-nums">
                        {formatMoney(cartCalculations.serviceAmount, currency, lang)}
                      </span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-sky-200 text-sm font-bold text-[#05384C]">
                      <span>{t.total}</span>
                      <span className="tabular-nums">
                        {formatMoney(cartCalculations.total, currency, lang)}
                      </span>
                    </div>
                    <div className="pt-2 border-t border-sky-100 flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                      <span>EGP {equivalents.EGP.toLocaleString()}</span>
                      <span>€{equivalents.EUR.toFixed(2)}</span>
                      <span>${equivalents.USD.toFixed(2)}</span>
                    </div>
                  </div>
                </>
              )}

              {orderSubmitError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 text-center">
                  {orderSubmitError}
                </div>
              )}

              {cart.length > 0 && (
                <button
                  type="submit"
                  disabled={placing}
                  className="w-full min-h-[48px] rounded-xl bg-gradient-to-b from-[#074B63] to-[#042E3F] border border-[#E5B84B] text-white text-sm font-bold hover:brightness-110 transition-all disabled:opacity-60 cursor-pointer"
                >
                  {placing ? t.placingOrder : t.placeOrder}
                </button>
              )}
            </form>
          </div>
        </div>
      )}

      {/* Unified Menu QR Modal for Customer */}
      {qrModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto">
          <div className={`w-full max-w-sm bg-white rounded-3xl border-2 ${theme.menuHeaderBorderClass} shadow-2xl overflow-hidden text-center my-auto max-h-[90dvh] overflow-y-auto`}>
            <div className={`px-5 py-4 border-b ${theme.surfaceBorderClass} flex items-center justify-between ${theme.headerBgClass} text-white`}>
              <div className="flex items-center gap-2 text-sm font-bold">
                <QrCode className={`w-4 h-4 ${theme.accentTextClass}`} />
                <span>{t.singleQrLabel}</span>
              </div>
              <button
                type="button"
                onClick={() => setQrModalOpen(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-white/85 hover:bg-white/10 cursor-pointer"
                aria-label={t.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-3.5">
              <div className="flex justify-center">
                <CoastalLogo
                  palette={settings.logoPalette}
                  logoUrl={settings.qrLogoUrl || settings.logoUrl}
                  size={56}
                />
              </div>
              <div className="text-base font-bold" style={{ color: theme.primaryHex }}>
                {settings.qrTitle?.trim() || settings.cafeName}
              </div>
              <p className="text-xs text-slate-600">
                {settings.qrSubtitle?.trim() || t.singleQrSub}
              </p>
              <div className={`inline-flex p-4 rounded-2xl ${theme.surfaceSoftBgClass} border ${theme.surfaceBorderClass}`}>
                <QRCodeSVG value={menuQrUrl} size={200} fgColor={theme.primaryHex} />
              </div>
              <div className="text-xs font-extrabold uppercase tracking-wide" style={{ color: theme.accentHex }}>
                {settings.qrHeadline?.trim() || t.qrDefaultHeadline}
              </div>
              <div className="text-[11px] font-mono-tabular text-slate-600 break-all">
                {settings.qrFooterText?.trim() || menuQrUrl}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Centered QR-Immediate Promo Ad Popup Modal (Languages + Sound + Close Button -> Reveals Menu) */}
      {adPopupOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={promoAd.title || settings.cafeName}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/78 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto"
          onClick={closePromoPopup}
        >
          <div
            className={`relative w-full max-w-lg bg-white border-2 ${theme.menuHeaderBorderClass} rounded-3xl overflow-hidden shadow-2xl my-auto max-h-[92dvh] flex flex-col`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Modal Header + Sound Control + Prominent Close Button */}
            <div className={`px-4 py-3 ${theme.headerBgClass} border-b ${theme.headerBorderClass} text-white flex items-center justify-between gap-2 shrink-0`}>
              <div className="min-w-0 flex flex-col gap-0.5">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold">
                  <Sparkles className={`w-4 h-4 shrink-0 ${theme.accentTextClass}`} />
                  <span className="truncate">
                    {lang === 'ar'
                      ? 'عرض فريشلي المميز'
                      : lang === 'fr'
                        ? 'Sélection du jour'
                        : lang === 'de'
                          ? 'Tages-Empfehlung'
                          : lang === 'ru'
                            ? 'Предложение дня'
                            : 'FRESHLY Spotlight'}
                  </span>
                </div>
                {promoAd.autoDate && (
                  <div className={`text-[11px] font-semibold flex items-center gap-1.5 ${theme.accentTextClass} opacity-95`}>
                    <Calendar className="w-3 h-3 shrink-0" />
                    <span className="truncate">{promoAd.todayDate}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {promoSoundActive && (
                  <button
                    type="button"
                    onClick={() => {
                      if (promoSoundMuted) {
                        setPromoSoundMuted(false);
                      } else if (promoAutoplayBlocked) {
                        startPromoAdAudio({
                          preset: settings.promoAdSoundPreset || 'freshly_groove',
                          customUrl: settings.promoAdAudioDataUrl,
                          loop: true,
                        }).then((res) => {
                          if (res.started) setPromoAutoplayBlocked(false);
                        });
                      } else {
                        stopPromoAdAudio();
                        setPromoSoundMuted(true);
                      }
                    }}
                    className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      promoSoundMuted
                        ? 'bg-white/10 border-white/20 text-white/80 hover:bg-white/20'
                        : promoAutoplayBlocked
                          ? 'bg-amber-400 border-amber-200 text-slate-950 hover:bg-amber-300'
                          : 'bg-white/15 border-white/25 text-white hover:bg-white/25'
                    }`}
                    aria-label={promoSoundMuted ? 'Unmute ad melody' : 'Mute ad melody'}
                  >
                    {promoSoundMuted ? (
                      <VolumeX className="w-4 h-4" />
                    ) : (
                      <Volume2 className="w-4 h-4" />
                    )}
                    <span className="hidden sm:inline">
                      {promoSoundMuted
                        ? lang === 'ar'
                          ? 'مكتوم'
                          : 'Muted'
                        : promoAutoplayBlocked
                          ? lang === 'ar'
                            ? 'تشغيل النغمة'
                            : 'Play Sound'
                          : lang === 'ar'
                            ? 'النغمة تعمل'
                            : 'Sound On'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  data-promo-close="true"
                  onClick={closePromoPopup}
                  className="min-h-[40px] px-3 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                  aria-label={t.close}
                >
                  <X className="w-4 h-4" />
                  <span>{t.close}</span>
                </button>
              </div>
            </div>

            {/* Language Switcher Bar Inside Popup */}
            <div className={`px-3 sm:px-4 py-2 ${theme.surfaceSoftBgClass} border-b ${theme.surfaceBorderClass} flex flex-wrap items-center justify-center gap-1.5 shrink-0`}>
              {heroLanguages.map((item) => {
                const active = lang === item.code;
                return (
                  <button
                    key={`ad_lang_${item.code}`}
                    type="button"
                    onClick={() => onLanguageChange(item.code)}
                    className={`min-h-[36px] px-2.5 rounded-lg text-[11px] sm:text-xs font-bold flex items-center gap-1 border transition-all cursor-pointer whitespace-nowrap ${
                      active
                        ? `${theme.pillActiveGradientClass} ${theme.pillActiveTextClass} ${theme.menuHeaderBorderClass} shadow-xs`
                        : `bg-white ${theme.surfaceBorderClass} ${theme.primaryTextClass} hover:bg-slate-50`
                    }`}
                  >
                    <span>{item.label}</span>
                    <span aria-hidden="true">{item.flag}</span>
                  </button>
                );
              })}
            </div>

            {/* Scrollable Poster Gallery & Definition Body */}
            <div className="overflow-y-auto flex-1">
              {promoAd.images.length > 0 && (
                <div className="bg-[#061A10]">
                  <div className="relative aspect-square sm:aspect-[4/3] max-h-[42dvh] w-full overflow-hidden flex items-center justify-center">
                    <img
                      src={resolveAssetUrl(promoAd.images[safePromoIdx])}
                      alt={promoAd.title || settings.cafeName}
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                    {promoAd.images.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setPromoSlideIdx(
                              (prev) => (prev - 1 + promoAd.images.length) % promoAd.images.length
                            )
                          }
                          className="absolute start-2.5 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] rounded-xl bg-slate-950/75 border border-white/25 text-white flex items-center justify-center hover:bg-slate-950 cursor-pointer"
                          aria-label="Previous photo"
                        >
                          <ChevronLeft className="w-5 h-5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPromoSlideIdx((prev) => (prev + 1) % promoAd.images.length)
                          }
                          className="absolute end-2.5 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] rounded-xl bg-slate-950/75 border border-white/25 text-white flex items-center justify-center hover:bg-slate-950 cursor-pointer"
                          aria-label="Next photo"
                        >
                          <ChevronRight className="w-5 h-5" />
                        </button>
                        <div className="absolute bottom-2.5 start-3 px-2.5 py-1 rounded-lg bg-slate-950/75 text-white text-[11px] font-mono-tabular font-semibold">
                          {safePromoIdx + 1} / {promoAd.images.length}
                        </div>
                      </>
                    )}
                  </div>

                  {promoAd.images.length > 1 && (
                    <div className="px-3 py-2 bg-[#04120B] border-t border-white/10 flex items-center justify-center gap-2 overflow-x-auto">
                      {promoAd.images.map((imgUrl, idx) => {
                        const activeThumb = idx === safePromoIdx;
                        return (
                          <button
                            key={`popup_promo_thumb_${idx}`}
                            type="button"
                            onClick={() => setPromoSlideIdx(idx)}
                            className={`w-11 h-11 rounded-xl overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                              activeThumb
                                ? 'border-emerald-400 scale-105'
                                : 'border-white/20 opacity-70 hover:opacity-100'
                            }`}
                          >
                            <img
                              src={resolveAssetUrl(imgUrl)}
                              alt={`${promoAd.title || 'Ad'} ${idx + 1}`}
                              loading="lazy"
                              decoding="async"
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {(promoAd.title || promoAd.desc) && (
                <div className="p-4 sm:p-5 space-y-2 text-center sm:text-start">
                  {promoAd.title && (
                    <h2 className={`text-lg sm:text-xl font-extrabold leading-snug ${theme.primaryTextClass}`}>
                      {promoAd.title}
                    </h2>
                  )}
                  {promoAd.desc && (
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                      {promoAd.desc}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Footer Action Buttons: Close to Show Menu + Order Promoted Drinks */}
            <div className={`px-4 py-3 border-t ${theme.surfaceBorderClass} ${theme.surfaceSoftBgClass} flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0`}>
              <button
                type="button"
                data-promo-close="true"
                onClick={() => {
                  closePromoPopup();
                  const targetCat =
                    promoAd.categoryId === 'all' ||
                    categories.some((c) => c.id === promoAd.categoryId)
                      ? promoAd.categoryId
                      : 'all';
                  selectCategoryAndScroll(targetCat);
                }}
                className={`flex-1 min-h-[44px] px-4 rounded-xl ${theme.primaryBtnGradientClass} border ${theme.menuHeaderBorderClass} text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 hover:brightness-110 transition-all shadow-sm cursor-pointer`}
              >
                <ShoppingBag className={`w-4 h-4 ${theme.accentTextClass}`} />
                <span>
                  {lang === 'ar'
                    ? 'اطلب الآن من القائمة'
                    : lang === 'fr'
                      ? 'Commander maintenant'
                      : lang === 'de'
                        ? 'Jetzt bestellen'
                        : lang === 'ru'
                          ? 'Заказать сейчас'
                          : 'Order Now'}
                </span>
              </button>

              <button
                type="button"
                data-promo-close="true"
                onClick={closePromoPopup}
                className={`min-h-[44px] px-5 rounded-xl bg-white border ${theme.surfaceBorderClass} ${theme.primaryTextClass} text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 hover:bg-slate-50 transition-colors cursor-pointer`}
              >
                <X className="w-4 h-4" />
                <span>
                  {lang === 'ar'
                    ? 'إغلاق وعرض المنيو'
                    : lang === 'fr'
                      ? 'Fermer · Voir le menu'
                      : lang === 'de'
                        ? 'Schließen · Menü ansehen'
                        : lang === 'ru'
                          ? 'Закрыть · Открыть меню'
                          : 'Close & View Menu'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

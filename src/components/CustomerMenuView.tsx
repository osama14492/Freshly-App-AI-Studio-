import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Star,
  Tag,
  UserRound,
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
  YACHT_HERO_IMAGE_PATH,
} from '../data/seedData';
import { TRANSLATIONS } from '../i18n/translations';
import { formatMoney, getAllCurrencyEquivalents, getItemPriceInCurrency } from '../utils/currency';
import {
  formatBrandDisplay,
  getCategoryName,
  getDealTitle,
  getFullProductName,
  getItemDesc,
  getOrderLineDisplayName,
  getPromoAdDesc,
  getPromoAdImages,
  getPromoAdTitle,
  resolveAssetUrl,
} from './LocalizedHelper';
import { CoastalLogo } from './CoastalLogo';
import { getAppTheme } from '../constants/themes';
import { getCustomerMenuQrUrl } from '../utils/capacitorBridge';
import { startPromoAdAudio, stopPromoAdAudio } from '../utils/audioAndAlerts';
import {
  DEFAULT_MENU_EXPERIENCE,
  MarqueeBannerItem,
  MenuExperienceConfig,
  sortCategoriesByPriority,
} from '../utils/menuExperienceConfig';
import { MenuBannerAndTicker } from './MenuBannerAndTicker';
import { MoodPickerModal } from './MoodPickerModal';
import { OrderTrackingDrawer } from './OrderTrackingDrawer';
import { XPayPaymentCard, getXPayPendingLabel } from './XPayPaymentCard';

export type CustomerSubView = 'menu' | 'offers' | 'tracker' | 'support';

function getShortDrinkTitle(fullName: string): string {
  const parts = fullName.split(/\s*[:：]\s*/);
  if (parts.length >= 2) {
    const tail = parts.slice(1).join(' · ').trim();
    if (tail) return tail;
  }
  return fullName;
}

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
    idempotencyKey?: string;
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
  subView: CustomerSubView;
  onChangeSubView: (v: CustomerSubView) => void;
  alertsEnabled: boolean;
  onEnableAlerts: () => void;
  openCartSignal?: number;
  openQrSignal?: number;
  closeModalSignal?: number;
  onModalStateChange?: (open: boolean) => void;
  onCartCountChange?: (count: number) => void;
  searchOpen?: boolean;
  onToggleSearch?: () => void;
  accountExtraSlot?: React.ReactNode;
  menuExperience?: MenuExperienceConfig;
  openMoodSignal?: number;
  openTrackSignal?: number;
  onRefreshActiveOrder?: () => Promise<void>;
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
  searchOpen = false,
  onToggleSearch,
  accountExtraSlot = null,
  menuExperience,
  openMoodSignal = 0,
  openTrackSignal = 0,
  onRefreshActiveOrder,
}) => {
  const t = TRANSLATIONS[lang];
  const theme = useMemo(() => getAppTheme(settings.appTheme), [settings.appTheme]);
  const isRtl = lang === 'ar';

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  const [addedFeedbackId, setAddedFeedbackId] = useState<string | null>(null);
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);
  const [heroHovered, setHeroHovered] = useState(false);
  const [heroFocused, setHeroFocused] = useState(false);
  const [heroDragging, setHeroDragging] = useState(false);
  const [heroDragOffsetPx, setHeroDragOffsetPx] = useState(0);
  const [heroTimerKey, setHeroTimerKey] = useState(0);
  const heroDragStartXRef = useRef<number | null>(null);
  const heroDragMovedRef = useRef(false);
  const heroResumeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [heroManualPause, setHeroManualPause] = useState(false);

  // Checkout state
  const [customerAlias, setCustomerAlias] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [visaSubMode] = useState<'nfc_at_table' | 'online_gateway'>('nfc_at_table');
  const [cardLast4] = useState('');
  const [promoInput, setPromoInput] = useState('');
  const [appliedDeal, setAppliedDeal] = useState<ExclusiveDeal | null>(null);
  const [promoFeedback, setPromoFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [placing, setPlacing] = useState(false);
  const [roomErr, setRoomErr] = useState(false);
  const [orderSubmitError, setOrderSubmitError] = useState<string | null>(null);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [promoSlideIdx, setPromoSlideIdx] = useState(0);
  const [promoModalOpen, setPromoModalOpen] = useState(false);
  const [promoSoundMuted, setPromoSoundMuted] = useState(false);
  const [promoAutoplayBlocked, setPromoAutoplayBlocked] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [moodModalOpen, setMoodModalOpen] = useState(false);
  const [trackDrawerOpen, setTrackDrawerOpen] = useState(false);
  const [justPlacedBanner, setJustPlacedBanner] = useState(false);
  const [lastSavedOrder, setLastSavedOrder] = useState<{
    items: Array<{ itemId: string; name: string; qty: number }>;
    tableNumber: string;
    total: number;
    currency: Currency;
    placedAt: string;
  } | null>(() => {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return null;
      const raw = window.localStorage.getItem('celiano_last_order');
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed?.items) && parsed.items.length > 0 ? parsed : null;
    } catch {
      return null;
    }
  });

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const heroTrackRef = useRef<HTMLDivElement | null>(null);
  const submittingOrderRef = useRef(false);
  const checkoutAttemptIdRef = useRef<string | null>(null);
  const menuQrUrl = getCustomerMenuQrUrl();
  const effectiveMenuExp = menuExperience || DEFAULT_MENU_EXPERIENCE;

  // Tracker lookup state
  const [lookupInput, setLookupInput] = useState('');

  // Review form state
  const [reviewAuthor, setReviewAuthor] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // Focus search input when opened from header
  useEffect(() => {
    if (searchOpen && subView === 'menu') {
      const id = setTimeout(() => searchInputRef.current?.focus(), 60);
      return () => clearTimeout(id);
    }
    return undefined;
  }, [searchOpen, subView]);

  const activeDeal = useMemo(() => deals.find((d) => d.active) || null, [deals]);

  const todaysOfferItems = useMemo(() => {
    const featured = items.filter((i) => i.featured && i.available);
    const pool = featured.length >= 4 ? featured : items.filter((i) => i.available);
    return pool.slice(0, 12);
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedCategory !== 'all' && item.categoryId !== selectedCategory) return false;
      if (!q) return true;
      const localizedName = getFullProductName(
        item,
        categories.find((c) => c.id === item.categoryId),
        lang
      ).toLowerCase();
      const localizedDesc = getItemDesc(item, lang).toLowerCase();
      return (
        localizedName.includes(q) ||
        localizedDesc.includes(q) ||
        item.nameEn.toLowerCase().includes(q) ||
        item.nameAr.toLowerCase().includes(q)
      );
    });
  }, [items, categories, selectedCategory, searchQuery, lang]);

  const groupedCategories = useMemo(() => {
    return sortCategoriesByPriority(categories)
      .map((cat) => ({
        category: cat,
        items: items.filter((item) => item.categoryId === cat.id),
      }))
      .filter((group) => group.items.length > 0);
  }, [categories, items]);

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

  const cartQtyMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const entry of cart) {
      map[entry.item.id] = entry.qty;
    }
    return map;
  }, [cart]);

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
    setTimeout(() => setAddedFeedbackId((curr) => (curr === item.id ? null : curr)), 900);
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
    if (openMoodSignal > 0) setMoodModalOpen(true);
  }, [openMoodSignal]);

  useEffect(() => {
    if (openTrackSignal > 0) setTrackDrawerOpen(true);
  }, [openTrackSignal]);

  useEffect(() => {
    if (closeModalSignal > 0) {
      setSelectedItem(null);
      setCartOpen(false);
      setQrModalOpen(false);
      setMoodModalOpen(false);
      setTrackDrawerOpen(false);
      stopPromoAdAudio();
      setPromoModalOpen(false);
    }
  }, [closeModalSignal]);

  const localeCode =
    lang === 'ar' ? 'ar-EG' : lang === 'fr' ? 'fr-FR' : lang === 'de' ? 'de-DE' : lang === 'ru' ? 'ru-RU' : 'en-US';

  const formattedOfferDate = useMemo(() => {
    const raw = activeDeal?.validDate;
    const d = raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T12:00:00`) : new Date();
    return d.toLocaleDateString(localeCode, {
      weekday: 'short',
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
    return { enabled, autoDate, images, title, desc, categoryId, todayDate };
  }, [settings, lang, localeCode]);

  const safePromoIdx = promoAd.images.length > 0 ? promoSlideIdx % promoAd.images.length : 0;
  const hasPromoAdContent = promoAd.images.length > 0 || Boolean(promoAd.title) || Boolean(promoAd.desc);
  const promoSoundActive = settings.promoAdSoundEnabled !== false;

  const closePromoPopup = () => {
    stopPromoAdAudio();
    setPromoAutoplayBlocked(false);
    setPromoModalOpen(false);
  };

  useEffect(() => {
    onModalStateChange?.(Boolean(selectedItem || cartOpen || qrModalOpen || promoModalOpen || moodModalOpen || trackDrawerOpen));
  }, [selectedItem, cartOpen, qrModalOpen, promoModalOpen, moodModalOpen, trackDrawerOpen, onModalStateChange]);

  useEffect(() => {
    if (!promoModalOpen || !promoSoundActive || promoSoundMuted) {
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
    promoModalOpen,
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

  // Build auto-scrolling Spotlight / Offers & Ads slides from ALL active promos & deals
  const activeDeals = useMemo(() => deals.filter((d) => d.active), [deals]);

  const heroSlides = useMemo(() => {
    const slides: Array<{
      id: string;
      kind: 'promo' | 'deal' | 'brand';
      imageUrl?: string;
      promoIndex?: number;
      deal?: ExclusiveDeal;
    }> = [];
    if (promoAd.enabled && hasPromoAdContent) {
      if (promoAd.images.length > 0) {
        promoAd.images.forEach((imgUrl, idx) => {
          slides.push({
            id: `promo_spotlight_${idx}`,
            kind: 'promo',
            imageUrl: imgUrl,
            promoIndex: idx,
          });
        });
      } else {
        slides.push({ id: 'promo_spotlight_0', kind: 'promo', promoIndex: 0 });
      }
    }
    activeDeals.forEach((d) => {
      slides.push({ id: `deal_${d.id}`, kind: 'deal', deal: d });
    });
    slides.push({ id: 'brand_hero', kind: 'brand' });
    return slides;
  }, [promoAd.enabled, promoAd.images, hasPromoAdContent, activeDeals]);

  const safeHeroIdx = heroSlides.length > 0 ? heroSlideIdx % heroSlides.length : 0;
  const heroAutoPaused = heroHovered || heroFocused || heroDragging || heroManualPause;
  const HERO_AUTO_MS = 4000;

  const scheduleHeroResume = () => {
    if (heroResumeTimeoutRef.current) clearTimeout(heroResumeTimeoutRef.current);
    setHeroManualPause(true);
    heroResumeTimeoutRef.current = setTimeout(() => {
      setHeroManualPause(false);
    }, 1800);
  };

  useEffect(() => {
    return () => {
      if (heroResumeTimeoutRef.current) clearTimeout(heroResumeTimeoutRef.current);
    };
  }, []);

  // Keep slide index within bounds when deals/promos change
  useEffect(() => {
    if (heroSlides.length > 0 && heroSlideIdx >= heroSlides.length) {
      setHeroSlideIdx(0);
    }
  }, [heroSlides.length, heroSlideIdx]);

  // Smooth auto-advance every 4 seconds (respects prefers-reduced-motion and pause states)
  useEffect(() => {
    if (subView !== 'menu' || heroSlides.length <= 1 || heroAutoPaused) return undefined;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      setHeroSlideIdx((prev) => (prev + 1) % heroSlides.length);
      setHeroTimerKey((k) => k + 1);
    }, HERO_AUTO_MS);
    return () => window.clearTimeout(timer);
  }, [subView, heroSlides.length, heroAutoPaused, safeHeroIdx, heroTimerKey]);

  const goToHeroSlide = (nextIdx: number, manual = true) => {
    if (heroSlides.length === 0) return;
    const clamped = ((nextIdx % heroSlides.length) + heroSlides.length) % heroSlides.length;
    setHeroSlideIdx(clamped);
    setHeroTimerKey((k) => k + 1);
    if (manual) scheduleHeroResume();
  };

  const handleHeroPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (heroSlides.length <= 1) return;
    // Do not hijack button clicks
    if ((e.target as HTMLElement | null)?.closest('button, a')) return;
    heroDragStartXRef.current = e.clientX;
    heroDragMovedRef.current = false;
    setHeroDragging(true);
    setHeroDragOffsetPx(0);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handleHeroPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!heroDragging || heroDragStartXRef.current === null) return;
    const dx = e.clientX - heroDragStartXRef.current;
    if (Math.abs(dx) > 6) heroDragMovedRef.current = true;
    setHeroDragOffsetPx(Math.max(-220, Math.min(220, dx)));
  };

  const handleHeroPointerEnd = () => {
    if (!heroDragging) return;
    const dx = heroDragOffsetPx;
    setHeroDragging(false);
    setHeroDragOffsetPx(0);
    heroDragStartXRef.current = null;
    if (Math.abs(dx) >= 45) {
      // Visual viewport is LTR-locked so swipe left (dx < 0) always advances next, swipe right goes prev
      goToHeroSlide(dx < 0 ? safeHeroIdx + 1 : safeHeroIdx - 1, true);
    } else {
      scheduleHeroResume();
    }
  };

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

  const applyDealAndOpenCart = (deal: ExclusiveDeal) => {
    setPromoInput(deal.promoCode);
    setAppliedDeal(deal);
    setPromoFeedback({
      ok: true,
      text:
        lang === 'ar'
          ? `تم تطبيق خصم ${deal.discountPercent}% (${deal.promoCode})`
          : `Applied ${deal.discountPercent}% off (${deal.promoCode})`,
    });
    setCartOpen(true);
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
    if (cart.length === 0 || placing || submittingOrderRef.current) return;
    submittingOrderRef.current = true;
    setPlacing(true);
    if (!checkoutAttemptIdRef.current) {
      checkoutAttemptIdRef.current = `ord_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;
    }
    const idempotencyKey = checkoutAttemptIdRef.current;
    try {
      const created = await onPlaceOrder({
        cart,
        tableNumber: cleanRoom,
        customerAlias: customerAlias.trim() || `${t.roomLabel} ${cleanRoom}`,
        notes: orderNotes.trim(),
        paymentMethod,
        discountPercent: appliedDeal ? appliedDeal.discountPercent : 0,
        promoCode: appliedDeal ? appliedDeal.promoCode : '',
        visaSubMode: undefined,
        idempotencyKey,
      });
      if (created) {
        const snapshot = {
          items: cart.map((entry) => ({
            itemId: entry.item.id,
            name: getFullProductName(
              entry.item,
              categories.find((c) => c.id === entry.item.categoryId),
              lang
            ),
            qty: entry.qty,
          })),
          tableNumber: cleanRoom,
          total: created.totalAmount,
          currency: created.currency,
          placedAt: new Date().toISOString(),
        };
        setLastSavedOrder(snapshot);
        try {
          window.localStorage?.setItem('celiano_last_order', JSON.stringify(snapshot));
        } catch {
          // Ignore storage quota errors
        }
        checkoutAttemptIdRef.current = null;
        setCart([]);
        setOrderNotes('');
        setCartOpen(false);
        setJustPlacedBanner(true);
        setTrackDrawerOpen(true);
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
      submittingOrderRef.current = false;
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
    const el = document.getElementById('coastal-menu');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const equivalents = getAllCurrencyEquivalents(cartCalculations.total, currency, settings);

  // Reusable Compact Product Card (CITY GO-style sleek drink square)
  const renderProductCard = (
    item: MenuItem,
    opts?: {
      compact?: boolean;
      railGrid?: boolean;
      showCategory?: boolean;
      badge?: string;
      keyPrefix?: string;
    }
  ) => {
    const unitPrice = getItemPriceInCurrency(item, currency, settings);
    const qty = cartQtyMap[item.id] || 0;
    const isAdded = addedFeedbackId === item.id;
    const itemCat = categories.find((c) => c.id === item.categoryId);
    const cat = opts?.showCategory ? itemCat : undefined;
    const fullName = getFullProductName(item, itemCat, lang);
    const shortName = fullName;

    const widthClass = opts?.compact
      ? 'w-[116px] sm:w-[138px] shrink-0 snap-start'
      : opts?.railGrid
        ? 'w-[112px] sm:w-auto shrink-0 sm:shrink snap-start'
        : '';

    return (
      <article
        key={opts?.keyPrefix ? `${opts.keyPrefix}_${item.id}` : opts?.compact ? `pick_${item.id}` : item.id}
        className={`bg-white border border-slate-200/80 rounded-2xl overflow-hidden flex flex-col justify-between transition-all duration-150 hover:shadow-md hover:border-sky-200/90 ${widthClass}`}
      >
        <div>
          <button
            type="button"
            onClick={() => setSelectedItem(item)}
            className={`relative aspect-square w-full ${theme.surfaceSoftBgClass} overflow-hidden block text-start cursor-pointer`}
          >
            {item.imageUrl && !failedImages[item.id] ? (
              <img
                src={resolveAssetUrl(item.imageUrl, item.id)}
                alt={fullName}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setFailedImages((prev) => (prev[item.id] ? prev : { ...prev, [item.id]: true }))}
                className="w-full h-full object-cover transition-transform duration-300 hover:scale-[1.04]"
              />
            ) : (
              <div className={`w-full h-full flex flex-col items-center justify-center ${theme.primaryTextClass} opacity-60 gap-1 p-2`}>
                <Waves className="w-6 h-6" />
                <span className="text-[10px] font-medium line-clamp-1 text-center">{shortName}</span>
              </div>
            )}

            {(opts?.badge || (item.featured && !opts?.compact)) && item.available && (
              <span
                className={`absolute top-1.5 start-1.5 px-1.5 py-0.5 rounded-md text-[9px] font-extrabold shadow-xs ${
                  opts?.badge
                    ? 'bg-[#D91B23] text-white'
                    : 'bg-[#05384C]/90 text-[#FCE588]'
                }`}
              >
                {opts?.badge ||
                  (lang === 'ar'
                    ? 'الأكثر طلبًا'
                    : lang === 'fr'
                      ? 'Populaire'
                      : lang === 'de'
                        ? 'Beliebt'
                        : lang === 'ru'
                          ? 'Хит'
                          : 'Most Popular')}
              </span>
            )}

            {!item.available && (
              <div className="absolute inset-0 bg-slate-950/60 flex items-center justify-center">
                <span className="text-white text-[10px] font-bold tracking-wide px-2 py-0.5 rounded-md bg-slate-950/60">
                  {t.unavailableLabel}
                </span>
              </div>
            )}

            {qty > 0 && item.available && (
              <span
                className="absolute top-1.5 end-1.5 min-w-[20px] h-5 px-1 rounded-full text-white text-[10px] font-extrabold tabular-nums flex items-center justify-center shadow"
                style={{ backgroundColor: theme.primaryHex }}
              >
                {qty}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSelectedItem(item)}
            className="w-full text-start px-2 pt-1.5 pb-0.5 cursor-pointer block"
          >
            {cat && (
              <div className="text-[9.5px] font-medium text-slate-400 truncate">
                {getCategoryName(cat, lang)}
              </div>
            )}
            <h3 className={`text-[11px] sm:text-xs font-bold leading-snug ${theme.primaryTextClass} line-clamp-2 min-h-[2.4em]`}>
              {shortName}
            </h3>
          </button>
        </div>

        {/* Sleek Price & Compact + Add / Stepper */}
        <div className="px-2 pb-2 pt-1 flex items-center justify-between gap-1">
          {qty > 0 && item.available ? (
            <div
              className="w-full inline-flex items-center justify-between rounded-lg border p-0.5"
              style={{ borderColor: theme.secondaryHex, backgroundColor: '#F0F9FF' }}
            >
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => updateCartQty(item.id, -1)}
                className="w-6 h-6 rounded-md bg-white text-slate-800 flex items-center justify-center shadow-2xs hover:bg-slate-50 cursor-pointer shrink-0"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="text-[11px] font-extrabold tabular-nums text-slate-900">
                {qty}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => updateCartQty(item.id, 1)}
                className="w-6 h-6 rounded-md text-white flex items-center justify-center hover:brightness-110 cursor-pointer shrink-0"
                style={{ backgroundColor: theme.primaryHex }}
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <>
              <div className={`text-[11px] sm:text-xs font-extrabold tabular-nums truncate ${theme.primaryTextClass}`}>
                {formatMoney(unitPrice, currency, lang)}
              </div>
              {!item.available ? (
                <span className="text-[10px] font-semibold text-slate-400 shrink-0">—</span>
              ) : (
                <button
                  type="button"
                  aria-label={`${lang === 'ar' ? 'أضف' : 'Add'} ${shortName}`}
                  onClick={() => addToCart(item)}
                  className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center transition-all shrink-0 cursor-pointer active:scale-95 ${
                    isAdded ? 'bg-emerald-600 text-white' : 'text-white hover:brightness-110 shadow-xs'
                  }`}
                  style={!isAdded ? { backgroundColor: theme.primaryHex } : undefined}
                >
                  {isAdded ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" style={{ color: theme.accentLightHex }} />
                  )}
                </button>
              )}
            </>
          )}
        </div>
      </article>
    );
  };

  // Shared floating cart summary bar (shown across menu & offers when items in cart)
  const renderFloatingCartBar = () => {
    if (cartItemCount === 0) return null;
    return (
      <div className="fixed bottom-[74px] sm:bottom-20 inset-x-3 sm:inset-x-auto sm:end-6 z-30 flex justify-center sm:justify-end pointer-events-none">
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className={`pointer-events-auto w-full max-w-md sm:w-auto min-h-[50px] px-4 sm:px-5 rounded-2xl ${theme.primaryBtnGradientClass} border ${theme.menuHeaderBorderClass} text-white shadow-[0_10px_28px_rgba(4,46,63,0.34)] flex items-center justify-between gap-4 hover:brightness-110 transition-all cursor-pointer`}
        >
          <div className="flex items-center gap-2.5">
            <span
              className="min-w-[26px] h-[26px] px-1.5 rounded-lg text-xs font-extrabold tabular-nums flex items-center justify-center text-slate-950"
              style={{ backgroundColor: theme.accentLightHex }}
            >
              {cartItemCount}
            </span>
            <span className="text-sm font-bold whitespace-nowrap">{t.cartTitle}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className={`text-sm font-extrabold tabular-nums ${theme.accentTextClass}`}>
              {formatMoney(cartCalculations.total, currency, lang)}
            </span>
            <ShoppingBag className={`w-4 h-4 ${theme.accentTextClass}`} />
          </div>
        </button>
      </div>
    );
  };

  // Labels for sub-views
  const seeAllLabel =
    lang === 'ar' ? 'عرض الكل' : lang === 'fr' ? 'Tout voir' : lang === 'de' ? 'Alle' : lang === 'ru' ? 'Все' : 'See all';
  const dailyPicksTitle =
    lang === 'ar'
      ? 'الأكثر طلباً اليوم'
      : lang === 'fr'
        ? 'Sélection du jour'
        : lang === 'de'
          ? 'Tages-Favoriten'
          : lang === 'ru'
            ? 'Выбор дня'
            : 'Daily Picks';
  const accountTitle =
    lang === 'ar'
      ? 'حسابي وتفضيلاتي'
      : lang === 'fr'
        ? 'Mon compte'
        : lang === 'de'
          ? 'Mein Konto'
          : lang === 'ru'
            ? 'Мой аккаунт'
            : 'Account & Preferences';
  const prefsTitle =
    lang === 'ar'
      ? 'اللغة والعملة'
      : lang === 'fr'
        ? 'Langue et devise'
        : lang === 'de'
          ? 'Sprache & Währung'
          : lang === 'ru'
            ? 'Язык и валюта'
            : 'Language & Currency';

  return (
    <div className={`pb-32 ${theme.menuPageBgClass} min-h-[calc(100vh-4rem)]`}>
      {/* =====================================================================
          VIEW 1: HOME / MENU (CITY GO-style Super-App Layout)
         ===================================================================== */}
      {subView === 'menu' && (
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 pt-3.5 sm:pt-5 space-y-5">
          {/* Expandable / Always-Accessible Search Bar */}
          {(searchOpen || searchQuery.trim()) ? (
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="w-full min-h-[44px] ps-10 pe-9 rounded-2xl border border-sky-200 bg-white text-sm text-[#05384C] placeholder:text-slate-400 shadow-2xs focus:outline-none focus:border-[#0284C7]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label={t.close}
                    onClick={() => setSearchQuery('')}
                    className="absolute top-1/2 -translate-y-1/2 end-2.5 p-1 rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              {onToggleSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    onToggleSearch();
                  }}
                  className="min-h-[44px] px-3.5 rounded-2xl bg-white border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer shrink-0"
                >
                  {t.close}
                </button>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onToggleSearch?.()}
                className="flex-1 min-h-[42px] px-3.5 rounded-2xl bg-white border border-slate-200/90 text-slate-500 text-xs sm:text-sm flex items-center gap-2.5 shadow-2xs hover:border-sky-300 transition-colors cursor-pointer text-start"
              >
                <Search className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="truncate">{t.searchPlaceholder}</span>
              </button>

              {effectiveMenuExp.moodPicker.enabled && (
                <button
                  type="button"
                  onClick={() => setMoodModalOpen(true)}
                  className="min-h-[42px] px-3.5 rounded-2xl bg-[#FCE588] text-[#05384C] text-xs font-extrabold inline-flex items-center gap-1.5 hover:brightness-105 transition-all cursor-pointer shrink-0 shadow-2xs"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {lang === 'ar' ? 'مزاجك؟' : lang === 'fr' ? 'Envie ?' : lang === 'de' ? 'Vibe?' : lang === 'ru' ? 'Вкус?' : 'Mood'}
                  </span>
                </button>
              )}
            </div>
          )}

          {/* Post-Order Confirmation & ETA Banner */}
          {(justPlacedBanner ||
            (activeOrder &&
              (activeOrder.status === 'pending' || activeOrder.status === 'preparing'))) &&
            activeOrder && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-extrabold text-emerald-950">
                      {lang === 'ar'
                        ? 'طلبك وصل وجاري التحضير — الوقت المتوقع 5–8 دقائق'
                        : lang === 'fr'
                          ? 'Commande reçue & en préparation — délai estimé 5–8 min'
                          : lang === 'de'
                            ? 'Bestellung eingegangen & in Zubereitung — ca. 5–8 Min.'
                            : lang === 'ru'
                              ? 'Заказ принят и готовится — примерно 5–8 минут'
                              : 'Order received & being prepared — estimated time 5–8 minutes'}
                    </div>
                    <div className="text-[11px] font-semibold text-emerald-800 mt-0.5 font-mono-tabular">
                      #{activeOrder.orderNumber}
                      {activeOrder.tableNumber ? ` · ${t.roomLabel} ${activeOrder.tableNumber}` : ''}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTrackDrawerOpen(true)}
                  className="min-h-[36px] px-3 rounded-xl bg-emerald-700 text-white text-xs font-extrabold whitespace-nowrap hover:bg-emerald-800 cursor-pointer shrink-0"
                >
                  {lang === 'ar' ? 'تتبع' : 'Track'}
                </button>
              </div>
            )}

          {/* One-Tap "Order Again" Card (اطلب طلبك الأخير) */}
          {selectedCategory === 'all' &&
            !searchQuery.trim() &&
            lastSavedOrder &&
            (() => {
              const matchedEntries = lastSavedOrder.items
                .map((saved) => {
                  const found = items.find((i) => i.id === saved.itemId && i.available);
                  return found ? { item: found, qty: Math.max(1, saved.qty) } : null;
                })
                .filter((x): x is { item: MenuItem; qty: number } => Boolean(x));
              if (matchedEntries.length === 0) return null;
              const summaryText = matchedEntries
                .map((e) => {
                  const eCat = categories.find((c) => c.id === e.item.categoryId);
                  return `${e.qty}× ${getFullProductName(e.item, eCat, lang)}`;
                })
                .join(' · ');
              return (
                <div className="rounded-2xl border border-[#05384C]/20 bg-white px-4 py-3 flex items-center justify-between gap-3 shadow-2xs">
                  <div className="min-w-0 flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-[#05384C] text-[#FCE588] flex items-center justify-center shrink-0">
                      <RotateCcw className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-extrabold text-[#05384C]">
                        {lang === 'ar'
                          ? 'اطلب طلبك الأخير'
                          : lang === 'fr'
                            ? 'Commander à nouveau'
                            : lang === 'de'
                              ? 'Erneut bestellen'
                              : lang === 'ru'
                                ? 'Повторить прошлый заказ'
                                : 'Order Again'}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">{summaryText}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCart((prev) => {
                        const map = new Map<string, CartEntry>();
                        prev.forEach((e) => map.set(e.item.id, { ...e }));
                        matchedEntries.forEach(({ item, qty }) => {
                          const existing = map.get(item.id);
                          if (existing) {
                            existing.qty += qty;
                          } else {
                            map.set(item.id, { item, qty });
                          }
                        });
                        return Array.from(map.values());
                      });
                      setCartOpen(true);
                    }}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[#05384C] text-[#FCE588] text-xs font-extrabold whitespace-nowrap hover:brightness-110 cursor-pointer shrink-0"
                  >
                    {lang === 'ar' ? 'أضف الكل' : 'Reorder'}
                  </button>
                </div>
              );
            })()}

          {/* Compact Announcement Ticker Bar + Uniform-Size Animated Image Ad Banner Strip */}
          <MenuBannerAndTicker
            config={effectiveMenuExp}
            lang={lang}
            onBannerClick={(banner: MarqueeBannerItem) => {
              if (banner.linkType === 'category' && banner.linkTarget) {
                selectCategoryAndScroll(banner.linkTarget);
              } else if (banner.linkType === 'item' && banner.linkTarget) {
                const match = items.find((i) => i.id === banner.linkTarget);
                if (match) setSelectedItem(match);
              } else if (banner.linkType === 'url' && /^https?:\/\//i.test(banner.linkTarget)) {
                const anchor = document.createElement('a');
                anchor.href = banner.linkTarget;
                anchor.target = '_blank';
                anchor.rel = 'noopener noreferrer';
                anchor.click();
              }
            }}
          />

          {/* LCJ DRINKS Spotlight / Offers & Ads — Smooth Auto-Scrolling Carousel / Ticker */}
          <section
            aria-label={
              lang === 'ar'
                ? 'عروض وإعلانات LCJ DRINKS المميزة'
                : lang === 'fr'
                  ? 'Offres et sélections LCJ DRINKS'
                  : lang === 'de'
                    ? 'LCJ DRINKS Angebote & Highlights'
                    : lang === 'ru'
                      ? 'Акции и предложения LCJ DRINKS'
                      : 'LCJ DRINKS Spotlight & Offers'
            }
            aria-roledescription="carousel"
            className="relative group"
            onMouseEnter={() => setHeroHovered(true)}
            onMouseLeave={() => setHeroHovered(false)}
            onFocus={() => setHeroFocused(true)}
            onBlur={() => setHeroFocused(false)}
          >
            <div
              ref={heroTrackRef}
              dir="ltr"
              onPointerDown={handleHeroPointerDown}
              onPointerMove={handleHeroPointerMove}
              onPointerUp={handleHeroPointerEnd}
              onPointerCancel={handleHeroPointerEnd}
              className="relative w-full overflow-hidden rounded-3xl shadow-md border border-[#E5B84B]/30 bg-[#05384C] touch-pan-y select-none cursor-grab active:cursor-grabbing"
            >
              <div
                className="flex w-full will-change-transform"
                style={{
                  transform: `translate3d(calc(-${safeHeroIdx * 100}% + ${heroDragOffsetPx}px), 0, 0)`,
                  transition: heroDragging
                    ? 'none'
                    : 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                {heroSlides.map((slide) => {
                  const spotlightLabel =
                    lang === 'ar'
                      ? 'عرض LCJ DRINKS المميز'
                      : lang === 'fr'
                        ? 'Sélection LCJ DRINKS'
                        : lang === 'de'
                          ? 'LCJ DRINKS Highlight'
                          : lang === 'ru'
                            ? 'Выбор LCJ DRINKS'
                            : 'LCJ DRINKS Spotlight';
                  const viewSpotlightLabel =
                    lang === 'ar'
                      ? 'مشاهدة العرض'
                      : lang === 'fr'
                        ? 'Voir l’offre'
                        : lang === 'de'
                          ? 'Angebot ansehen'
                          : lang === 'ru'
                            ? 'Смотреть акцию'
                            : 'View Spotlight';
                  const applyCodeLabel =
                    lang === 'ar'
                      ? 'تطبيق الكود في السلة'
                      : lang === 'fr'
                        ? 'Appliquer le code'
                        : lang === 'de'
                          ? 'Code anwenden'
                          : lang === 'ru'
                            ? 'Применить код'
                            : 'Apply Code';
                  const useCodeLabel =
                    lang === 'ar'
                      ? 'استخدم الكود:'
                      : lang === 'fr'
                        ? 'Code :'
                        : lang === 'de'
                          ? 'Code:'
                          : lang === 'ru'
                            ? 'Код:'
                            : 'Use code:';

                  if (slide.kind === 'promo') {
                    const cover = slide.imageUrl
                      ? resolveAssetUrl(slide.imageUrl)
                      : resolveAssetUrl('/freshly-images/hd_hot_chocolate.webp?v=celiano3', 'hd_hot_chocolate');
                    return (
                      <div
                        key={slide.id}
                        dir={isRtl ? 'rtl' : 'ltr'}
                        className="relative w-full shrink-0 overflow-hidden h-[205px] sm:h-[240px] md:h-[260px] bg-[#05384C] flex items-end"
                      >
                        <img
                          src={cover}
                          alt={promoAd.title || settings.cafeName}
                          decoding="async"
                          draggable={false}
                          referrerPolicy="no-referrer"
                          className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
                        />
                        <div
                          className="absolute inset-0 pointer-events-none"
                          style={{
                            background: isRtl
                              ? 'linear-gradient(270deg, rgba(5,56,76,0.92) 0%, rgba(5,56,76,0.70) 52%, rgba(5,56,76,0.22) 100%)'
                              : 'linear-gradient(90deg, rgba(5,56,76,0.92) 0%, rgba(5,56,76,0.70) 52%, rgba(5,56,76,0.22) 100%)',
                          }}
                        />
                        <div className="relative z-10 w-full p-4 sm:p-6 flex flex-col justify-end gap-2.5 text-white h-full">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10.5px] sm:text-[11px] font-extrabold text-[#05384C] shadow-xs"
                              style={{ backgroundColor: '#E5B84B' }}
                            >
                              <Sparkles className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{spotlightLabel}</span>
                            </span>
                            {promoAd.autoDate && (
                              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold text-white/90 bg-[#05384C]/55 px-2 py-0.5 rounded-md backdrop-blur-xs">
                                <Calendar className="w-3 h-3 shrink-0 text-[#E5B84B]" />
                                <span>{formattedOfferDate}</span>
                              </span>
                            )}
                          </div>
                          <div className="max-w-xl space-y-1">
                            <h2 className="text-base sm:text-xl md:text-2xl font-extrabold leading-tight line-clamp-2 drop-shadow-xs">
                              {promoAd.title || settings.todaysOffersTitle?.trim() || t.todaysOffersTitle}
                            </h2>
                            {promoAd.desc && (
                              <p className="text-[11.5px] sm:text-sm text-white/90 line-clamp-2 leading-snug">
                                {promoAd.desc}
                              </p>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                if (typeof slide.promoIndex === 'number') setPromoSlideIdx(slide.promoIndex);
                                setPromoSoundMuted(false);
                                setPromoModalOpen(true);
                              }}
                              className="min-h-[36px] px-3.5 sm:px-4 rounded-xl text-[11.5px] sm:text-xs font-extrabold text-[#05384C] inline-flex items-center gap-1.5 shadow hover:brightness-105 transition-all cursor-pointer"
                              style={{ backgroundColor: '#E5B84B' }}
                            >
                              {promoSoundActive ? <Volume2 className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
                              <span>{viewSpotlightLabel}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onChangeSubView('offers')}
                              className="min-h-[36px] px-3.5 sm:px-4 rounded-xl bg-white/15 hover:bg-white/25 border border-[#E5B84B]/50 text-white text-[11.5px] sm:text-xs font-bold cursor-pointer transition-colors"
                            >
                              {seeAllLabel}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  }

                  if (slide.kind === 'deal' && slide.deal) {
                    const dealObj = slide.deal;
                    return (
                      <div
                        key={slide.id}
                        dir={isRtl ? 'rtl' : 'ltr'}
                        className="relative w-full shrink-0 overflow-hidden h-[205px] sm:h-[240px] md:h-[260px] flex items-center"
                        style={{
                          background:
                            'linear-gradient(135deg, #05384C 0%, #0A526D 58%, #073E54 100%)',
                        }}
                      >
                        <div
                          className="absolute -end-16 -top-16 w-56 h-56 rounded-full opacity-20 pointer-events-none"
                          style={{ background: 'radial-gradient(circle, #E5B84B 0%, transparent 70%)' }}
                        />
                        <div className="relative z-10 w-full p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 text-white">
                          <div className="space-y-1.5 max-w-xl min-w-0">
                            <div
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[#05384C] text-[11px] font-extrabold shadow-xs"
                              style={{ backgroundColor: '#E5B84B' }}
                            >
                              <Tag className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {lang === 'ar'
                                  ? `خصم ${dealObj.discountPercent}%`
                                  : `${dealObj.discountPercent}% OFF`}
                              </span>
                            </div>
                            <h2 className="text-lg sm:text-2xl font-extrabold leading-tight line-clamp-2 text-white">
                              {getDealTitle(dealObj, lang)}
                            </h2>
                            <p className="text-xs sm:text-sm font-medium text-white/85 flex flex-wrap items-center gap-1.5">
                              <span>{useCodeLabel}</span>
                              <span
                                dir="ltr"
                                className="font-mono-tabular font-extrabold px-2 py-0.5 rounded-md bg-white/15 border border-[#E5B84B]/60 text-[#FCE588]"
                              >
                                {dealObj.promoCode}
                              </span>
                              <span className="opacity-70">·</span>
                              <span>{formattedOfferDate}</span>
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => applyDealAndOpenCart(dealObj)}
                            className="min-h-[40px] px-5 rounded-xl text-[#05384C] text-xs sm:text-sm font-extrabold shadow-md hover:brightness-105 transition-all cursor-pointer shrink-0 self-start sm:self-center"
                            style={{ backgroundColor: '#E5B84B' }}
                          >
                            {applyCodeLabel}
                          </button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={slide.id}
                      dir={isRtl ? 'rtl' : 'ltr'}
                      className={`relative w-full shrink-0 overflow-hidden h-[205px] sm:h-[240px] md:h-[260px] ${theme.headerBgClass} flex items-center`}
                    >
                      <img
                        src={resolveAssetUrl(YACHT_HERO_IMAGE_PATH)}
                        alt={settings.cafeName}
                        decoding="async"
                        draggable={false}
                        className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
                      />
                      <div
                        className="absolute inset-0 pointer-events-none"
                        style={{
                          background: isRtl
                            ? 'linear-gradient(270deg, rgba(5,56,76,0.92) 0%, rgba(5,56,76,0.68) 58%, rgba(5,56,76,0.22) 100%)'
                            : 'linear-gradient(90deg, rgba(5,56,76,0.92) 0%, rgba(5,56,76,0.68) 58%, rgba(5,56,76,0.22) 100%)',
                        }}
                      />
                      <div className="relative z-10 w-full p-5 sm:p-7 flex items-center justify-between gap-4 text-white">
                        <div className="space-y-2 max-w-lg">
                          <div className="flex items-center gap-2.5">
                            <CoastalLogo
                              palette={settings.logoPalette}
                              logoUrl={settings.logoUrl}
                              variant="goldCrest"
                              size={46}
                              className="shrink-0"
                            />
                            <div>
                              <div
                                className="font-outfit text-xl sm:text-2xl font-extrabold tracking-wide leading-none"
                                style={{
                                  background:
                                    'linear-gradient(180deg, #FFF7D1 0%, #FCE588 55%, #E5B84B 100%)',
                                  WebkitBackgroundClip: 'text',
                                  WebkitTextFillColor: 'transparent',
                                }}
                              >
                                LCJ DRINKS
                              </div>
                              <div className="text-[8.5px] sm:text-[9px] font-bold tracking-[0.08em] uppercase text-[#FCE588] mt-0.5 leading-tight">
                                PREMIUM BEVERAGES &amp; REFRESHMENT CO.
                              </div>
                            </div>
                          </div>
                          <p className="text-xs sm:text-sm text-white/90 font-semibold line-clamp-2">
                            {settings.tagline || 'PREMIUM BEVERAGES & REFRESHMENT CO.'}
                          </p>
                          <button
                            type="button"
                            onClick={() => selectCategoryAndScroll('all')}
                            className="min-h-[36px] px-4 rounded-xl text-xs font-extrabold text-[#05384C] hover:brightness-105 cursor-pointer shadow"
                            style={{ backgroundColor: '#E5B84B' }}
                          >
                            {t.heroCta}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Subtle Auto-Advance Progress Bar (Champagne Gold on Deep Teal) */}
              {heroSlides.length > 1 && (
                <div className="absolute inset-x-0 bottom-0 h-[3px] bg-white/15 pointer-events-none">
                  <div
                    key={`bar_${safeHeroIdx}_${heroTimerKey}`}
                    className="h-full origin-left celiano-carousel-progress"
                    style={{
                      backgroundColor: '#E5B84B',
                      animationDuration: `${HERO_AUTO_MS}ms`,
                      animationPlayState: heroAutoPaused ? 'paused' : 'running',
                    }}
                  />
                </div>
              )}

              {/* Subtle Prev / Next Arrows */}
              {heroSlides.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label={isRtl ? 'التالي' : 'Previous slide'}
                    onClick={() => goToHeroSlide(safeHeroIdx - 1, true)}
                    className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-[#05384C]/70 hover:bg-[#05384C] border border-[#E5B84B]/50 text-[#FCE588] items-center justify-center shadow-sm cursor-pointer transition-opacity opacity-0 group-hover:opacity-100 focus:opacity-100"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={isRtl ? 'السابق' : 'Next slide'}
                    onClick={() => goToHeroSlide(safeHeroIdx + 1, true)}
                    className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-[#05384C]/70 hover:bg-[#05384C] border border-[#E5B84B]/50 text-[#FCE588] items-center justify-center shadow-sm cursor-pointer transition-opacity opacity-0 group-hover:opacity-100 focus:opacity-100"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>

            {/* Subtle Pagination Dots (Deep Teal & Champagne Gold) */}
            {heroSlides.length > 1 && (
              <div
                className="flex items-center justify-center gap-1.5 mt-2.5"
                role="tablist"
                aria-label="Spotlight slides"
              >
                {heroSlides.map((s, idx) => {
                  const active = idx === safeHeroIdx;
                  return (
                    <button
                      key={`dot_${s.id}`}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-label={`Slide ${idx + 1} / ${heroSlides.length}`}
                      onClick={() => goToHeroSlide(idx, true)}
                      className="h-1.5 rounded-full transition-all duration-300 cursor-pointer"
                      style={{
                        width: active ? 24 : 7,
                        backgroundColor: active ? '#05384C' : 'rgba(5, 56, 76, 0.22)',
                        boxShadow: active ? '0 0 0 1px #E5B84B' : 'none',
                      }}
                    />
                  );
                })}
              </div>
            )}
          </section>

          {/* CITY GO-Style Categories: Sleek Icon Grid on Home, Compact Strip When Filtered */}
          {selectedCategory === 'all' && !searchQuery.trim() ? (
            <section aria-label="Menu Categories" className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className={`text-sm sm:text-base font-extrabold ${theme.primaryTextClass}`}>
                  {lang === 'ar'
                    ? 'الأقسام'
                    : lang === 'fr'
                      ? 'Catégories'
                      : lang === 'de'
                        ? 'Kategorien'
                        : lang === 'ru'
                          ? 'Категории'
                          : 'Categories'}
                  <span className="ms-1.5 text-xs font-medium text-slate-400 tabular-nums">
                    · {groupedCategories.length}
                  </span>
                </h2>
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-7 gap-2 sm:gap-2.5">
                {groupedCategories.map(({ category: cat, items: catItems }) => {
                  const catThumb =
                    cat.imageUrl?.trim() ||
                    CATEGORY_THUMBNAILS[cat.id] ||
                    catItems.find((i) => i.imageUrl)?.imageUrl ||
                    '/freshly-images/ic_classic.webp';
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => selectCategoryAndScroll(cat.id)}
                      className="group flex flex-col items-center gap-1.5 p-1.5 sm:p-2 rounded-2xl bg-white border border-slate-200/75 hover:border-sky-300 hover:shadow-sm transition-all cursor-pointer text-center"
                    >
                      <span className={`w-12 h-12 sm:w-14 sm:h-14 rounded-xl overflow-hidden shrink-0 ${theme.surfaceSoftBgClass} shadow-2xs`}>
                        <img
                          src={resolveAssetUrl(catThumb, cat.id)}
                          alt={getCategoryName(cat, lang)}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                        />
                      </span>
                      <span className={`text-[10.5px] sm:text-xs font-bold leading-tight line-clamp-1 w-full ${theme.primaryTextClass}`}>
                        {getCategoryName(cat, lang)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          ) : (
            <section aria-label="Menu Categories">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    selectedCategory === 'all'
                      ? 'text-white border-transparent shadow-xs'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-sky-300'
                  }`}
                  style={selectedCategory === 'all' ? { backgroundColor: theme.primaryHex } : undefined}
                >
                  <span>{t.allDrinksCard}</span>
                </button>

                {groupedCategories.map(({ category: cat, items: catItems }) => {
                  const active = selectedCategory === cat.id;
                  const catThumb =
                    cat.imageUrl?.trim() ||
                    CATEGORY_THUMBNAILS[cat.id] ||
                    catItems.find((i) => i.imageUrl)?.imageUrl ||
                    '/freshly-images/ic_classic.webp';
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`min-h-[38px] px-2.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                        active
                          ? 'text-white border-transparent shadow-xs'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-sky-300'
                      }`}
                      style={active ? { backgroundColor: theme.primaryHex } : undefined}
                    >
                      <span className="w-5 h-5 rounded-md overflow-hidden shrink-0 bg-slate-100">
                        <img
                          src={resolveAssetUrl(catThumb, cat.id)}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </span>
                      <span>{getCategoryName(cat, lang)}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Compact Daily Picks Horizontal Rail */}
          {selectedCategory === 'all' && !searchQuery.trim() && todaysOfferItems.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className={`text-sm sm:text-base font-extrabold flex items-center gap-1.5 ${theme.primaryTextClass}`}>
                  <Sparkles className="w-4 h-4 shrink-0" style={{ color: theme.accentHex }} />
                  <span>{dailyPicksTitle}</span>
                </h2>
                <button
                  type="button"
                  onClick={() => onChangeSubView('offers')}
                  className="text-xs font-bold hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                  style={{ color: theme.secondaryHex }}
                >
                  <span>{seeAllLabel}</span>
                  {isRtl ? <ChevronLeft className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                </button>
              </div>
              <div className="flex gap-2 sm:gap-2.5 overflow-x-auto snap-x snap-mandatory no-scrollbar pb-1 -mx-3.5 px-3.5 sm:mx-0 sm:px-0">
                {todaysOfferItems.slice(0, 8).map((item) =>
                  renderProductCard(item, {
                    compact: true,
                    badge:
                      lang === 'ar'
                        ? 'الأكثر طلبًا'
                        : lang === 'fr'
                          ? 'Populaire'
                          : lang === 'de'
                            ? 'Beliebt'
                            : lang === 'ru'
                              ? 'Хит'
                              : 'Most Popular',
                  })
                )}
              </div>
            </section>
          )}

          {/* Organized Menu: Grouped by Category Sections on Home, Full Compact Grid when Filtered/Searching */}
          <div id="coastal-menu" className="scroll-mt-20">
            {selectedCategory === 'all' && !searchQuery.trim() ? (
              <div className="space-y-5">
                {groupedCategories.map(({ category: cat, items: catItems }) => {
                  const catThumb =
                    cat.imageUrl?.trim() ||
                    CATEGORY_THUMBNAILS[cat.id] ||
                    catItems.find((i) => i.imageUrl)?.imageUrl ||
                    '/freshly-images/ic_classic.webp';
                  return (
                    <section key={`sec_${cat.id}`} className="space-y-2.5 pt-1 border-t border-slate-200/60 first:border-t-0 first:pt-0">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => selectCategoryAndScroll(cat.id)}
                          className="flex items-center gap-2 min-w-0 cursor-pointer text-start group"
                        >
                          <span className={`w-6 h-6 rounded-lg overflow-hidden shrink-0 ${theme.surfaceSoftBgClass}`}>
                            <img
                              src={resolveAssetUrl(catThumb, cat.id)}
                              alt=""
                              loading="lazy"
                              decoding="async"
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </span>
                          <h2 className={`text-sm sm:text-base font-extrabold truncate group-hover:underline ${theme.primaryTextClass}`}>
                            {getCategoryName(cat, lang)}
                          </h2>
                          <span className="text-xs font-medium text-slate-400 tabular-nums shrink-0">
                            · {catItems.length}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => selectCategoryAndScroll(cat.id)}
                          className="text-xs font-bold hover:underline inline-flex items-center gap-0.5 cursor-pointer shrink-0 whitespace-nowrap"
                          style={{ color: theme.secondaryHex }}
                        >
                          <span>{seeAllLabel}</span>
                          {isRtl ? <ChevronLeft className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                        </button>
                      </div>

                      <div className="flex gap-2 overflow-x-auto snap-x snap-mandatory no-scrollbar pb-1 -mx-3.5 px-3.5 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 sm:gap-2.5">
                        {catItems.slice(0, 6).map((item) =>
                          renderProductCard(item, { railGrid: true, keyPrefix: `sec_${cat.id}` })
                        )}
                      </div>
                    </section>
                  );
                })}
              </div>
            ) : (
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <h2 className={`text-sm sm:text-base font-extrabold truncate ${theme.primaryTextClass}`}>
                      {(() => {
                        if (selectedCategory === 'all') return t.ourMenuTitle;
                        const matched = categories.find((c) => c.id === selectedCategory);
                        return matched ? getCategoryName(matched, lang) : t.ourMenuTitle;
                      })()}
                    </h2>
                    <span className="text-xs font-medium text-slate-400 tabular-nums shrink-0">
                      · {filteredItems.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('all');
                      setSearchQuery('');
                    }}
                    className="text-xs font-bold cursor-pointer hover:underline shrink-0"
                    style={{ color: theme.secondaryHex }}
                  >
                    {lang === 'ar' ? 'كل الأقسام' : 'All categories'}
                  </button>
                </div>

                {filteredItems.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2">
                    <Search className="w-8 h-8 text-slate-300 mx-auto" />
                    <div className="text-sm font-bold text-slate-700">
                      {lang === 'ar' ? 'لا توجد أصناف مطابقة للبحث' : 'No matching drinks found'}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedCategory('all');
                      }}
                      className="text-xs font-bold hover:underline cursor-pointer"
                      style={{ color: theme.secondaryHex }}
                    >
                      {lang === 'ar' ? 'عرض جميع الأصناف' : 'Show all drinks'}
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2 sm:gap-2.5">
                    {filteredItems.map((item) =>
                      renderProductCard(item, {
                        showCategory: Boolean(searchQuery.trim() && selectedCategory === 'all'),
                      })
                    )}
                  </div>
                )}
              </section>
            )}
          </div>

          {renderFloatingCartBar()}
        </div>
      )}

      {/* =====================================================================
          VIEW 2: OFFERS (Dedicated Deals, Promo Ad & Featured Items)
         ===================================================================== */}
      {subView === 'offers' && (
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 pt-5 space-y-5">
          <div className={`rounded-3xl p-5 sm:p-6 border border-sky-200/80 shadow-sm ${theme.offerBannerGradientClass}`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold opacity-90">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{formattedOfferDate}</span>
                </div>
                <h1 className={`text-xl sm:text-2xl font-extrabold ${theme.offerBannerTextClass}`}>
                  {settings.todaysOffersTitle?.trim() || t.todaysOffersTitle}
                </h1>
                <p className={`text-xs sm:text-sm opacity-90 ${theme.offerBannerTextClass}`}>
                  {settings.todaysOffersSubtitle?.trim() || t.todaysOffersSub}
                </p>
              </div>
              {activeDeal && (
                <button
                  type="button"
                  onClick={() => applyDealAndOpenCart(activeDeal)}
                  className={`min-h-[44px] px-5 rounded-2xl ${theme.headerBgClass} ${theme.accentTextClass} text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow hover:brightness-110 cursor-pointer shrink-0`}
                >
                  <Tag className="w-4 h-4" />
                  <span className="font-mono-tabular">
                    {activeDeal.promoCode} (-{activeDeal.discountPercent}%)
                  </span>
                </button>
              )}
            </div>
          </div>

          {promoAd.enabled && hasPromoAdContent && (
            <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-xs flex flex-col sm:flex-row">
              {promoAd.images[0] && (
                <div className="sm:w-64 aspect-[16/10] sm:aspect-auto shrink-0 bg-slate-100">
                  <img
                    src={resolveAssetUrl(promoAd.images[0])}
                    alt={promoAd.title || settings.cafeName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <div className="p-5 flex flex-col justify-between gap-3 flex-1">
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide" style={{ color: theme.accentHex }}>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'الإعلان الترويجي' : 'Promo Spotlight'}</span>
                  </span>
                  <h2 className={`text-lg font-extrabold ${theme.primaryTextClass}`}>
                    {promoAd.title || settings.cafeName}
                  </h2>
                  {promoAd.desc && (
                    <p className="text-xs sm:text-sm text-slate-600 line-clamp-3 leading-relaxed">
                      {promoAd.desc}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPromoSoundMuted(false);
                      setPromoModalOpen(true);
                    }}
                    className="min-h-[40px] px-4 rounded-xl text-white text-xs font-bold inline-flex items-center gap-1.5 hover:brightness-110 cursor-pointer"
                    style={{ backgroundColor: theme.primaryHex }}
                  >
                    {promoSoundActive ? <Volume2 className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
                    <span>{lang === 'ar' ? 'فتح الإعلان بالكامل' : 'Open Full Spotlight'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2 sm:gap-2.5">
            {todaysOfferItems.map((item) => renderProductCard(item, { badge: t.specialOfferLabel }))}
          </div>

          {renderFloatingCartBar()}
        </div>
      )}

      {/* =====================================================================
          VIEW 3: ORDERS / TRACKER
         ===================================================================== */}
      {subView === 'tracker' && (
        <div className="max-w-3xl mx-auto px-3.5 sm:px-6 pt-5 space-y-5">
          <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-7 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
              <div>
                <h2 className={`text-xl font-extrabold ${theme.primaryTextClass}`}>{t.trackOrderTitle}</h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{t.noLoginBadge}</p>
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
                  className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-[#05384C] focus:outline-none focus:border-[#0284C7] w-44 sm:w-52"
                />
                <button
                  type="submit"
                  className="min-h-[42px] px-4 rounded-xl text-white text-sm font-bold hover:brightness-110 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  style={{ backgroundColor: theme.primaryHex }}
                >
                  {t.trackBtn}
                </button>
              </form>
            </div>

            {!activeOrder ? (
              <div className="py-12 text-center space-y-3">
                <Anchor className="w-10 h-10 text-sky-400 mx-auto" />
                <p className="text-sm text-slate-600">{t.noActiveOrder}</p>
                <button
                  type="button"
                  onClick={() => onChangeSubView('menu')}
                  className="min-h-[44px] px-6 rounded-2xl text-slate-950 text-sm font-extrabold hover:brightness-105 transition-all cursor-pointer shadow-xs"
                  style={{ backgroundColor: theme.accentLightHex }}
                >
                  {t.heroCta}
                </button>
              </div>
            ) : (
              (() => {
                const steps: Array<{ key: CafeOrder['status']; label: string }> = [
                  { key: 'pending', label: t.statusPending },
                  { key: 'preparing', label: t.statusPreparing },
                  { key: 'ready', label: t.statusReady },
                  { key: 'served', label: t.statusServed },
                ];
                const currentIndex = steps.findIndex((s) => s.key === activeOrder.status);
                return (
                  <div className="pt-5 space-y-5">
                    <div className={`flex flex-wrap items-center justify-between gap-4 ${theme.surfaceSoftBgClass} border ${theme.surfaceBorderClass} rounded-2xl p-4`}>
                      <div>
                        <div className="text-xs text-slate-500 font-mono-tabular">
                          #{activeOrder.orderNumber} · {t.roomLabel} {activeOrder.tableNumber} · {activeOrder.customerAlias}
                        </div>
                        <div className={`text-lg font-extrabold mt-1 ${theme.primaryTextClass}`}>
                          {activeOrder.status === 'cancelled'
                            ? t.statusCancelled
                            : activeOrder.status === 'on_hold'
                              ? t.statusOnHold
                              : steps[Math.max(0, currentIndex)]?.label}
                        </div>
                      </div>
                      <div className="text-end">
                        <div className={`text-lg font-extrabold tabular-nums ${theme.primaryTextClass}`}>
                          {formatMoney(activeOrder.totalAmount, activeOrder.currency, lang)}
                        </div>
                        <div className="text-xs text-slate-500">
                          {(activeOrder.paymentMethod === 'xpay' ? 'XPAY' : activeOrder.paymentMethod.toUpperCase())} ·{' '}
                          {activeOrder.paymentStatus === 'pending_verification'
                            ? getXPayPendingLabel(lang)
                            : activeOrder.paymentStatus === 'pending_cash'
                              ? (lang === 'ar' ? 'الدفع نقداً عند الاستلام' : 'Cash on delivery')
                              : activeOrder.paymentStatus === 'paid'
                                ? (lang === 'ar' ? 'مدفوع' : 'Paid')
                                : activeOrder.paymentStatus}
                        </div>
                      </div>
                    </div>

                    {activeOrder.paymentMethod === 'xpay' &&
                      activeOrder.paymentStatus === 'pending_verification' && (
                        <XPayPaymentCard
                          lang={lang}
                          amount={activeOrder.totalAmount}
                          currency={activeOrder.currency}
                          orderNumber={activeOrder.orderNumber}
                        />
                      )}

                    {pendingCheckoutUrl && activeOrder.paymentStatus === 'pending_gateway' && (
                      <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="text-xs text-[#05384C]">
                          <div className="font-bold">
                            {lang === 'ar'
                              ? 'بوابة الدفع جاهزة لإتمام السداد'
                              : 'Secure Payment Gateway Ready'}
                          </div>
                        </div>
                        <a
                          href={pendingCheckoutUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[42px] px-4 rounded-xl bg-[#0F479C] text-white text-xs font-extrabold flex items-center justify-center gap-2 hover:brightness-110 shrink-0"
                        >
                          <CreditCard className="w-4 h-4" />
                          <span>{lang === 'ar' ? 'ادفع الآن' : 'Pay Now'}</span>
                        </a>
                      </div>
                    )}

                    {activeOrder.status !== 'cancelled' && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {steps.map((step, idx) => {
                          const done = currentIndex >= idx;
                          return (
                            <div
                              key={step.key}
                              className={`rounded-2xl p-3.5 border transition-colors ${
                                done
                                  ? 'bg-sky-50 border-[#0284C7] text-[#05384C]'
                                  : 'bg-white border-slate-200 text-slate-400'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-mono-tabular">0{idx + 1}</span>
                                <CheckCircle2 className={`w-4 h-4 ${done ? 'text-[#0284C7]' : 'text-slate-300'}`} />
                              </div>
                              <div className="mt-2 text-xs sm:text-sm font-bold">{step.label}</div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div className="border-t border-slate-100 pt-4 space-y-2">
                      {activeOrder.items.map((it, i) => (
                        <div key={`${it.itemId}_${i}`} className="flex items-center justify-between text-sm">
                          <span className="text-slate-700">
                            {it.qty} × {getOrderLineDisplayName(it, items, categories, lang)}
                          </span>
                          <span className={`font-semibold tabular-nums ${theme.primaryTextClass}`}>
                            {formatMoney(it.unitPrice * it.qty, activeOrder.currency, lang)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => onOpenReceipt(activeOrder)}
                        className="min-h-[44px] px-5 rounded-xl text-white text-sm font-bold flex items-center gap-2 hover:brightness-110 transition-colors cursor-pointer"
                        style={{ backgroundColor: theme.primaryHex }}
                      >
                        <Receipt className="w-4 h-4" />
                        <span>{t.viewReceipt}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeSubView('menu')}
                        className="min-h-[44px] px-5 rounded-xl border border-slate-200 text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
                        style={{ color: theme.primaryHex }}
                      >
                        {t.navMenu}
                      </button>
                    </div>
                  </div>
                );
              })()
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          VIEW 4: ACCOUNT HUB (Preferences, QR, Install, Contact, Policy, Support)
          ZERO Admin links or controls anywhere in this view
         ===================================================================== */}
      {subView === 'support' && (
        <div className="max-w-4xl mx-auto px-3.5 sm:px-6 pt-5 space-y-5">
          {/* Guest Profile Header Card */}
          <div className={`rounded-3xl p-5 sm:p-6 text-white shadow-sm ${theme.headerBgClass} flex items-center justify-between gap-4`}>
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                <UserRound className="w-6 h-6" style={{ color: theme.accentLightHex }} />
              </div>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-extrabold truncate">{accountTitle}</h1>
                <p className="text-xs text-white/80 truncate">
                  {settings.cafeName}
                  {tableNumber.trim() ? ` · ${t.roomLabel} ${tableNumber.trim()}` : ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              className="min-h-[40px] px-3.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <QrCode className="w-4 h-4" style={{ color: theme.accentLightHex }} />
              <span className="hidden sm:inline">{t.singleQrLabel}</span>
            </button>
          </div>

          {/* Language, Currency & Alerts Card */}
          <div className="bg-white border border-slate-200 rounded-3xl p-5 space-y-4 shadow-xs">
            <h2 className={`text-sm font-extrabold ${theme.primaryTextClass}`}>{prefsTitle}</h2>

            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {heroLanguages.map((item) => {
                  const active = lang === item.code;
                  return (
                    <button
                      key={`acc_lang_${item.code}`}
                      type="button"
                      onClick={() => onLanguageChange(item.code)}
                      className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                        active
                          ? 'text-white border-transparent shadow-xs'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-sky-50'
                      }`}
                      style={active ? { backgroundColor: theme.primaryHex } : undefined}
                    >
                      <span>{item.label}</span>
                      <span aria-hidden="true">{item.flag}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {(['EGP', 'EUR', 'USD'] as Currency[]).map((code) => {
                  const active = currency === code;
                  return (
                    <button
                      key={`acc_cur_${code}`}
                      type="button"
                      onClick={() => onCurrencyChange(code)}
                      className={`min-h-[38px] px-4 rounded-xl border text-xs font-extrabold transition-all cursor-pointer ${
                        active
                          ? 'text-slate-950 border-transparent shadow-xs'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-sky-50'
                      }`}
                      style={active ? { backgroundColor: theme.accentLightHex } : undefined}
                    >
                      {code}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={onEnableAlerts}
                  className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    alertsEnabled
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-sky-50'
                  }`}
                >
                  <BellRing className="w-3.5 h-3.5" style={{ color: alertsEnabled ? '#047857' : theme.secondaryHex }} />
                  <span>{alertsEnabled ? t.alertsActive : t.enableAlerts}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Contact Details (controlled by settings.showContactDetails) */}
          {settings.showContactDetails !== false && (
            <div className="bg-white border border-slate-200 rounded-3xl p-5 space-y-3 shadow-xs">
              <h2 className={`text-sm font-extrabold ${theme.primaryTextClass}`}>{t.contactSectionTitle}</h2>
              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href="mailto:okamel441@gmail.com"
                  className={`min-h-[42px] px-4 rounded-xl border ${theme.surfaceBorderClass} ${theme.surfaceSoftBgClass} ${theme.primaryTextClass} text-xs sm:text-sm font-semibold inline-flex items-center gap-2 hover:opacity-85 transition-opacity`}
                >
                  <Mail className="w-4 h-4 shrink-0" style={{ color: theme.secondaryHex }} />
                  <span dir="ltr" className="font-mono-tabular">okamel441@gmail.com</span>
                </a>

                <a
                  href="tel:+201119843222"
                  className={`min-h-[42px] px-4 rounded-xl border ${theme.surfaceBorderClass} ${theme.surfaceSoftBgClass} ${theme.primaryTextClass} text-xs sm:text-sm font-semibold inline-flex items-center gap-2 hover:opacity-85 transition-opacity`}
                >
                  <Phone className="w-4 h-4 shrink-0" style={{ color: theme.secondaryHex }} />
                  <span dir="ltr" className="font-mono-tabular">+201119843222</span>
                </a>
              </div>
            </div>
          )}

          {/* Support Ticket Form (passed from App with isAdmin={false}) */}
          {accountExtraSlot && <div>{accountExtraSlot}</div>}

          {/* Refund & Exchange Policy */}
          <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 space-y-4 shadow-xs">
            <div className="space-y-1">
              <h3 className={`text-base font-extrabold ${theme.primaryTextClass} flex items-center gap-2`}>
                <ShieldCheck className="w-5 h-5 shrink-0" style={{ color: theme.secondaryHex }} />
                <span>{t.policyTitle}</span>
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{t.policyIntro}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4 space-y-2">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-emerald-950">{t.policyEligibleTitle}</h4>
                    <p className="text-[11px] text-emerald-800/90 mt-0.5">{t.policyEligibleSub}</p>
                  </div>
                </div>
                <ul className="space-y-1 text-xs text-slate-700 ps-5 list-disc leading-relaxed">
                  {t.policyEligibleItems.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-rose-200/80 bg-rose-50/35 p-4 space-y-2">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
                  <h4 className="text-xs sm:text-sm font-bold text-rose-950">{t.policyIneligibleTitle}</h4>
                </div>
                <ul className="space-y-1 text-xs text-slate-700 ps-5 list-disc leading-relaxed">
                  {t.policyIneligibleItems.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className={`rounded-2xl border ${theme.surfaceBorderClass} ${theme.surfaceSoftBgClass} p-4 space-y-1.5`}>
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
      )}

      {/* =====================================================================
          SHARED MODALS (Item Details, Cart Drawer, QR Share, Promo Spotlight)
         ===================================================================== */}

      {/* Item Detail & Customer Reviews Modal */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto">
          <div className="w-full max-w-2xl bg-white rounded-3xl border-2 border-sky-200 shadow-2xl overflow-hidden my-auto max-h-[90vh] flex flex-col">
            <div className="relative h-56 sm:h-64 bg-sky-100 shrink-0">
              {selectedItem.imageUrl && !failedImages[selectedItem.id] ? (
                <img
                  src={resolveAssetUrl(selectedItem.imageUrl, selectedItem.id)}
                  alt={getFullProductName(
                    selectedItem,
                    categories.find((c) => c.id === selectedItem.categoryId),
                    lang
                  )}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setFailedImages((prev) => (prev[selectedItem.id] ? prev : { ...prev, [selectedItem.id]: true }))
                  }
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className={`w-full h-full flex flex-col items-center justify-center ${theme.primaryTextClass} opacity-60 gap-2`}>
                  <Waves className="w-10 h-10" />
                  <span className="text-sm font-bold">
                    {getFullProductName(
                      selectedItem,
                      categories.find((c) => c.id === selectedItem.categoryId),
                      lang
                    )}
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="absolute top-3 end-3 min-h-[40px] min-w-[40px] rounded-full bg-white/95 text-[#05384C] flex items-center justify-center shadow hover:bg-white cursor-pointer"
                aria-label={t.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h3 className={`text-xl font-bold ${theme.primaryTextClass}`}>
                    {getFullProductName(
                      selectedItem,
                      categories.find((c) => c.id === selectedItem.categoryId),
                      lang
                    )}
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600">{getItemDesc(selectedItem, lang)}</p>
                  <div className="mt-2 text-xs text-slate-500 tabular-nums">
                    {selectedItem.prepMinutes} {t.prepMins} · {selectedItem.calories} {t.caloriesLabel}
                  </div>
                </div>
                <div className="text-end">
                  <div className={`text-xl font-bold tabular-nums ${theme.primaryTextClass}`}>
                    {formatMoney(getItemPriceInCurrency(selectedItem, currency, settings), currency, lang)}
                  </div>
                  <button
                    type="button"
                    disabled={!selectedItem.available}
                    onClick={() => {
                      addToCart(selectedItem);
                      setSelectedItem(null);
                    }}
                    className={`mt-2 min-h-[44px] px-5 rounded-xl ${theme.primaryBtnGradientClass} text-white text-sm font-bold hover:brightness-110 transition-all cursor-pointer disabled:opacity-50`}
                  >
                    {t.addToCart}
                  </button>
                </div>
              </div>

              <div className="border-t border-sky-100 pt-5 space-y-4">
                <h4 className={`text-sm font-semibold flex items-center gap-2 ${theme.primaryTextClass}`}>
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
                              star <= reviewRating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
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
                    className="min-h-[40px] px-4 rounded-lg text-white text-xs font-medium hover:brightness-110 transition-colors cursor-pointer"
                    style={{ backgroundColor: theme.primaryHex }}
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
                type="button"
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
                              {getFullProductName(
                                entry.item,
                                categories.find((c) => c.id === entry.item.categoryId),
                                lang
                              )}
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
                      <p className={`text-[11px] font-semibold px-1 ${promoFeedback.ok ? 'text-emerald-700' : 'text-rose-600'}`}>
                        {promoFeedback.text}
                      </p>
                    )}
                  </div>

                  {/* Room Number, Alias & Notes */}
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

                  {/* Payment Methods — ONLY Cash & Online Payment Gateway (XPay) */}
                  <div className="space-y-2.5">
                    <label className="text-xs font-bold text-[#05384C] block">
                      {t.paymentMethodLabel}
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {(
                        [
                          {
                            id: 'cash' as const,
                            label:
                              lang === 'ar'
                                ? 'نقدي'
                                : lang === 'fr'
                                  ? 'Espèces'
                                  : lang === 'de'
                                    ? 'Bar'
                                    : lang === 'ru'
                                      ? 'Наличные'
                                      : 'Cash',
                            icon: Receipt,
                          },
                          {
                            id: 'xpay' as const,
                            label:
                              lang === 'ar'
                                ? 'الدفع الإلكتروني (XPay)'
                                : lang === 'fr'
                                  ? 'Paiement en ligne (XPay)'
                                  : lang === 'de'
                                    ? 'Online-Zahlung (XPay)'
                                    : lang === 'ru'
                                      ? 'Онлайн-оплата (XPay)'
                                      : 'Pay Online (XPay)',
                            icon: CreditCard,
                          },
                        ]
                      ).map((pm) => {
                        const Icon = pm.icon;
                        const active = paymentMethod === pm.id;
                        return (
                          <button
                            key={pm.id}
                            type="button"
                            onClick={() => setPaymentMethod(pm.id)}
                            className={`min-h-[46px] px-3.5 rounded-xl border-2 flex items-center gap-2.5 text-xs font-extrabold transition-all cursor-pointer ${
                              active
                                ? 'bg-[#05384C] border-[#05384C] text-white shadow-xs'
                                : 'bg-white border-slate-200 text-[#05384C] hover:border-[#05384C]/40'
                            }`}
                          >
                            <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#FCE588]' : 'text-slate-400'}`} />
                            <span>{pm.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {paymentMethod === 'xpay' && (
                      <XPayPaymentCard
                        lang={lang}
                        amount={cartCalculations.total}
                        currency={currency}
                        compact
                      />
                    )}
                  </div>

                  {/* Totals & Multi-Currency Breakdown */}
                  <div className="bg-[#F4FAFC] border border-sky-100 rounded-2xl p-4 space-y-2 text-xs">
                    <div className="flex justify-between text-slate-600">
                      <span>{t.subtotal}</span>
                      <span className="tabular-nums">{formatMoney(cartCalculations.rawSubtotal, currency, lang)}</span>
                    </div>
                    {cartCalculations.discountAmount > 0 && (
                      <div className="flex justify-between text-emerald-700 font-medium">
                        <span>{t.discountLabel} ({cartCalculations.discountPct}%)</span>
                        <span className="tabular-nums">-{formatMoney(cartCalculations.discountAmount, currency, lang)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-slate-600">
                      <span>{t.tax} ({settings.taxPercent}%)</span>
                      <span className="tabular-nums">{formatMoney(cartCalculations.taxAmount, currency, lang)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>{t.serviceFee} ({settings.serviceFeePercent}%)</span>
                      <span className="tabular-nums">{formatMoney(cartCalculations.serviceAmount, currency, lang)}</span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-sky-200 text-sm font-bold text-[#05384C]">
                      <span>{t.total}</span>
                      <span className="tabular-nums">{formatMoney(cartCalculations.total, currency, lang)}</span>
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
                  className={`w-full min-h-[48px] rounded-xl ${theme.primaryBtnGradientClass} border ${theme.menuHeaderBorderClass} text-white text-sm font-bold hover:brightness-110 transition-all disabled:opacity-60 cursor-pointer`}
                >
                  {placing ? t.placingOrder : t.placeOrder}
                </button>
              )}
            </form>
          </div>
        </div>
      )}

      {/* Unified Menu QR Modal */}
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
                {formatBrandDisplay(settings.qrTitle?.trim() || settings.cafeName, 'LCJ DRINKS MENU')}
              </div>
              <p className="text-xs text-slate-600">{settings.qrSubtitle?.trim() || t.singleQrSub}</p>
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

      {/* Promo Ad Spotlight Modal (User-Triggered from Carousel/Offers — Keeps Full Sound Controls) */}
      {promoModalOpen && promoAd.enabled && hasPromoAdContent && (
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
            <div className={`px-4 py-3 ${theme.headerBgClass} border-b ${theme.headerBorderClass} text-white flex items-center justify-between gap-2 shrink-0`}>
              <div className="min-w-0 flex flex-col gap-0.5">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold">
                  <Sparkles className={`w-4 h-4 shrink-0 ${theme.accentTextClass}`} />
                  <span className="truncate">{lang === 'ar' ? 'عرض LCJ DRINKS المميز' : 'LCJ DRINKS Spotlight'}</span>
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
                    {promoSoundMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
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
                            setPromoSlideIdx((prev) => (prev - 1 + promoAd.images.length) % promoAd.images.length)
                          }
                          className="absolute start-2.5 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] rounded-xl bg-slate-950/75 border border-white/25 text-white flex items-center justify-center hover:bg-slate-950 cursor-pointer"
                          aria-label="Previous photo"
                        >
                          <ChevronLeft className="w-5 h-5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPromoSlideIdx((prev) => (prev + 1) % promoAd.images.length)}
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

            <div className={`px-4 py-3 border-t ${theme.surfaceBorderClass} ${theme.surfaceSoftBgClass} flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0`}>
              <button
                type="button"
                data-promo-close="true"
                onClick={() => {
                  closePromoPopup();
                  const targetCat =
                    promoAd.categoryId === 'all' || categories.some((c) => c.id === promoAd.categoryId)
                      ? promoAd.categoryId
                      : 'all';
                  onChangeSubView('menu');
                  setTimeout(() => selectCategoryAndScroll(targetCat), 80);
                }}
                className={`flex-1 min-h-[44px] px-4 rounded-xl ${theme.primaryBtnGradientClass} border ${theme.menuHeaderBorderClass} text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 hover:brightness-110 transition-all shadow-sm cursor-pointer`}
              >
                <ShoppingBag className={`w-4 h-4 ${theme.accentTextClass}`} />
                <span>{lang === 'ar' ? 'اطلب الآن من القائمة' : 'Order Now'}</span>
              </button>

              <button
                type="button"
                data-promo-close="true"
                onClick={closePromoPopup}
                className={`min-h-[44px] px-5 rounded-xl bg-white border ${theme.surfaceBorderClass} ${theme.primaryTextClass} text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 hover:bg-slate-50 transition-colors cursor-pointer`}
              >
                <X className="w-4 h-4" />
                <span>{lang === 'ar' ? 'إغلاق وعرض المنيو' : 'Close & View Menu'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Smart Mood & Best-Seller Picker Modal (Replaces old generic Offers popup) */}
      <MoodPickerModal
        open={moodModalOpen && effectiveMenuExp.moodPicker.enabled}
        onClose={() => setMoodModalOpen(false)}
        config={effectiveMenuExp.moodPicker}
        lang={lang}
        currency={currency}
        settings={settings}
        items={items}
        categories={sortCategoriesByPriority(categories)}
        onAddToCart={addToCart}
        onViewCategory={(catId) => {
          onChangeSubView('menu');
          setTimeout(() => selectCategoryAndScroll(catId), 80);
        }}
      />

      {/* Live Order Tracking Modal / Drawer */}
      <OrderTrackingDrawer
        open={trackDrawerOpen}
        onClose={() => setTrackDrawerOpen(false)}
        lang={lang}
        activeOrder={activeOrder}
        onLookupOrder={onLookupOrder}
        onRefreshOrder={onRefreshActiveOrder}
        roomLabel={t.roomLabel}
        items={items}
        categories={categories}
      />
    </div>
  );
};

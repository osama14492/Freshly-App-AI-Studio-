import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Clock,
  CreditCard,
  Home,
  LayoutGrid,
  LogOut,
  Minus,
  PauseCircle,
  Pencil,
  Percent,
  PlayCircle,
  Plus,
  Printer,
  Search,
  Settings,
  ShoppingCart,
  Smartphone,
  Star,
  Tag,
  Trash2,
  Wallet,
  Wifi,
  X,
} from 'lucide-react';
import {
  CafeOrder,
  CafeSettings,
  Currency,
  Language,
  MenuCategory,
  MenuItem,
  OrderStatus,
  PaymentMethod,
} from '../types/cafe';
import { TRANSLATIONS } from '../i18n/translations';
import { CATEGORY_THUMBNAILS, YACHT_HERO_IMAGE_PATH } from '../data/seedData';
import { formatMoney, getAllCurrencyEquivalents, getItemPriceInCurrency } from '../utils/currency';
import { getCategoryName, getFullProductName, resolveAssetUrl } from './LocalizedHelper';
import { CoastalLogo } from './CoastalLogo';
import { sortCategoriesByPriority } from '../utils/menuExperienceConfig';
import { getAppTheme } from '../constants/themes';
import {
  buildSoftPosHandoff,
  detectNfcCapability,
  probeWebNfcTap,
  requestVisaCheckoutSession,
} from '../utils/paymentGateway';

interface PosCartLine {
  item: MenuItem;
  qty: number;
}

interface PosCashierPanelProps {
  lang: Language;
  currency: Currency;
  settings: CafeSettings;
  categories: MenuCategory[];
  items: MenuItem[];
  orders?: CafeOrder[];
  onChangeLang: (l: Language) => void;
  onChangeCurrency: (c: Currency) => void;
  onCompleteOrder: (payload: {
    items: CafeOrder['items'];
    tableNumber: string;
    customerAlias: string;
    currency: Currency;
    discountAmount: number;
    taxAmount: number;
    paymentMethod: PaymentMethod;
    notes: string;
    paymentRef?: string;
    hold?: boolean;
  }) => Promise<CafeOrder | null>;
  onUpdateOrderStatus?: (
    order: CafeOrder,
    status: OrderStatus,
    paymentStatus?: CafeOrder['paymentStatus'],
    extra?: { paymentMethod?: PaymentMethod; paymentRef?: string; notes?: string }
  ) => Promise<void>;
  onOpenReceipt: (order: CafeOrder) => void;
  onNavigateTab: (tab: 'orders' | 'held' | 'analytics' | 'settings' | 'shifts') => void;
  allowedTabs?: {
    orders?: boolean;
    analytics?: boolean;
    settings?: boolean;
    shifts?: boolean;
  };
  onBackToMenu: () => void;
  onSignOut: () => void;
  pendingOrdersCount?: number;
  latestPendingOrder?: CafeOrder | null;
}

const getOrderMs = (value?: unknown): number => {
  if (!value) return Date.now();
  if (typeof value === 'number') return Number.isFinite(value) ? value : Date.now();
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? Date.now() : parsed;
  }
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'object') {
    const rec = value as { toMillis?: () => number; seconds?: number };
    if (typeof rec.toMillis === 'function') return rec.toMillis();
    if (typeof rec.seconds === 'number') return rec.seconds * 1000;
  }
  return Date.now();
};

export const PosCashierPanel: React.FC<PosCashierPanelProps> = ({
  lang,
  currency,
  settings,
  categories,
  items,
  orders = [],
  onChangeLang: _onChangeLang,
  onChangeCurrency,
  onCompleteOrder,
  onUpdateOrderStatus,
  onOpenReceipt,
  onNavigateTab,
  allowedTabs,
  onBackToMenu,
  onSignOut,
  pendingOrdersCount = 0,
  latestPendingOrder = null,
}) => {
  const t = TRANSLATIONS[lang];
  const theme = useMemo(() => getAppTheme(settings.appTheme), [settings.appTheme]);
  const [selectedCat, setSelectedCat] = useState<string>('offers');
  const [categoriesOpen, setCategoriesOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<PosCartLine[]>([]);
  const [tableNumber, setTableNumber] = useState('POS-01');
  const [discountInput, setDiscountInput] = useState<number>(0);
  const [customTaxOverride, setCustomTaxOverride] = useState<number | null>(null);
  const [priceEditMode, setPriceEditMode] = useState(false);
  const [unitPriceOverrides, setUnitPriceOverrides] = useState<Record<string, number>>({});
  const [selectedPayment, setSelectedPayment] = useState<PaymentMethod>('cash');
  const [submitting, setSubmitting] = useState(false);
  const [lastCompletedOrder, setLastCompletedOrder] = useState<CafeOrder | null>(null);
  const [now, setNow] = useState<Date>(() => new Date());
  const [visaModalOpen, setVisaModalOpen] = useState(false);
  const [settlingOrder, setSettlingOrder] = useState<CafeOrder | null>(null);
  const [monitorTab, setMonitorTab] = useState<'active_held' | 'settled_today'>('active_held');
  const [softPosProvider, setSoftPosProvider] = useState(
    settings.nfcSoftPosProvider || 'paymob_tap'
  );
  const [visaApprovalCode, setVisaApprovalCode] = useState('');
  const [nfcProbing, setNfcProbing] = useState(false);
  const [nfcStatusMsg, setNfcStatusMsg] = useState<string | null>(null);
  const [gatewayCheckoutUrl, setGatewayCheckoutUrl] = useState<string | null>(null);
  const [creatingGatewayLink, setCreatingGatewayLink] = useState(false);
  const nfcCapability = useMemo(() => detectNfcCapability(), []);

  const posHeldOrders = useMemo(
    () => orders.filter((o) => o.status === 'on_hold'),
    [orders]
  );

  const posActiveOrders = useMemo(
    () =>
      orders.filter(
        (o) => o.status === 'pending' || o.status === 'preparing' || o.status === 'ready'
      ),
    [orders]
  );

  const posSettledTodayOrders = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const startMs = startOfToday.getTime();
    return orders.filter(
      (o) =>
        o.status !== 'cancelled' &&
        o.status !== 'on_hold' &&
        o.paymentStatus === 'paid' &&
        getOrderMs(o.createdAt) >= startMs
    );
  }, [orders]);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const visibleItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((it) => {
      if (!it.available) return false;
      if (q) {
        return (
          getFullProductName(
            it,
            categories.find((c) => c.id === it.categoryId),
            lang
          )
            .toLowerCase()
            .includes(q) ||
          it.nameEn.toLowerCase().includes(q) ||
          it.nameAr.toLowerCase().includes(q)
        );
      }
      if (selectedCat === 'all') return true;
      if (selectedCat === 'offers') return it.featured;
      return it.categoryId === selectedCat;
    });
  }, [items, categories, selectedCat, searchQuery, lang]);

  const fallbackOffers = useMemo(() => {
    if (selectedCat === 'offers' && visibleItems.length === 0) {
      return items.filter((i) => i.available).slice(0, 12);
    }
    return visibleItems;
  }, [selectedCat, visibleItems, items]);

  const addItemToCart = (item: MenuItem) => {
    setCart((prev) => {
      const existing = prev.find((line) => line.item.id === item.id);
      if (existing) {
        return prev.map((line) =>
          line.item.id === item.id ? { ...line, qty: line.qty + 1 } : line
        );
      }
      return [...prev, { item, qty: 1 }];
    });
  };

  const updateLineQty = (itemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((line) => (line.item.id === itemId ? { ...line, qty: line.qty + delta } : line))
        .filter((line) => line.qty > 0)
    );
  };

  const removeLine = (itemId: string) => {
    setCart((prev) => prev.filter((line) => line.item.id !== itemId));
    setUnitPriceOverrides((prev) => {
      if (!(itemId in prev)) return prev;
      const next = { ...prev };
      delete next[itemId];
      return next;
    });
  };

  const getEffectiveUnitPrice = (item: MenuItem): number => {
    if (item.id in unitPriceOverrides) {
      const ov = Number(unitPriceOverrides[item.id]);
      if (Number.isFinite(ov) && ov >= 0) return Number(ov.toFixed(2));
    }
    return getItemPriceInCurrency(item, currency, settings);
  };

  const handleCurrencySwitch = (next: Currency) => {
    if (next === currency) return;
    setUnitPriceOverrides({});
    onChangeCurrency(next);
  };

  const rawSubtotal = useMemo(
    () =>
      cart.reduce(
        (sum, line) => {
          const ov = line.item.id in unitPriceOverrides ? Number(unitPriceOverrides[line.item.id]) : NaN;
          const unit = Number.isFinite(ov) && ov >= 0
            ? Number(ov.toFixed(2))
            : getItemPriceInCurrency(line.item, currency, settings);
          return sum + unit * line.qty;
        },
        0
      ),
    [cart, currency, settings, unitPriceOverrides]
  );

  const safeDiscount = Math.min(rawSubtotal, Math.max(0, Number(discountInput) || 0));
  const netSubtotal = Math.max(0, rawSubtotal - safeDiscount);
  const autoTax = Number(((netSubtotal * settings.taxPercent) / 100).toFixed(2));
  const taxValue = customTaxOverride !== null ? Math.max(0, customTaxOverride) : autoTax;
  const serviceValue = Number(((netSubtotal * settings.serviceFeePercent) / 100).toFixed(2));
  const grandTotal = Number((netSubtotal + taxValue + serviceValue).toFixed(2));
  const equivalents = getAllCurrencyEquivalents(grandTotal, currency, settings);

  const submitOrder = async (
    method: PaymentMethod,
    openReceiptAfter = false,
    customRef?: string,
    customNotes?: string,
    holdOrder = false
  ) => {
    if (cart.length === 0 || submitting) return;
    setSubmitting(true);
    try {
      const created = await onCompleteOrder({
        items: cart.map((line) => ({
          itemId: line.item.id,
          name: getFullProductName(
            line.item,
            categories.find((c) => c.id === line.item.categoryId),
            lang
          ),
          qty: line.qty,
          unitPrice: getEffectiveUnitPrice(line.item),
        })),
        tableNumber: tableNumber.trim() || 'POS',
        customerAlias: tableNumber.trim() ? `${t.roomLabel} ${tableNumber.trim()}` : 'POS Guest',
        currency,
        discountAmount: safeDiscount,
        taxAmount: taxValue,
        paymentMethod: method,
        notes: customNotes || (holdOrder ? 'POS Hold (Unpaid)' : 'POS Cashier'),
        ...(customRef ? { paymentRef: customRef } : {}),
        ...(holdOrder ? { hold: true } : {}),
      });
      if (created) {
        setLastCompletedOrder(created);
        setCart([]);
        setDiscountInput(0);
        setCustomTaxOverride(null);
        setUnitPriceOverrides({});
        setPriceEditMode(false);
        setVisaApprovalCode('');
        setNfcStatusMsg(null);
        setGatewayCheckoutUrl(null);
        setSettlingOrder(null);
        setVisaModalOpen(false);
        if (holdOrder) {
          setMonitorTab('active_held');
        }
        if (openReceiptAfter) {
          onOpenReceipt(created);
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenVisaNfcModal = (targetOrder?: CafeOrder) => {
    setSettlingOrder(targetOrder || null);
    setSelectedPayment('card');
    setSoftPosProvider(settings.nfcSoftPosProvider || 'paymob_tap');
    setVisaApprovalCode('');
    setNfcStatusMsg(null);
    setGatewayCheckoutUrl(null);
    setVisaModalOpen(true);
  };

  const handleProbePhoneNfc = async () => {
    setNfcProbing(true);
    setNfcStatusMsg(
      lang === 'ar'
        ? 'قرّب بطاقة الفيزا من ظهر الهاتف الآن لاختبار حساس الـ NFC...'
        : 'Hold the Visa card behind your phone now to test NFC contactless detection...'
    );
    try {
      const res = await probeWebNfcTap(12000);
      if (res.ok) {
        setNfcStatusMsg(
          lang === 'ar'
            ? 'تم استشعار البطاقة اللاتلامسية عبر NFC بنجاح! افتح تطبيق SoftPOS المعتمد أدناه لتنفيذ الخصم البنكي المشفّر وأدخل رقم الموافقة.'
            : 'Contactless Visa card detected via phone NFC! Open your licensed SoftPOS app below to authorize the EMV charge and enter the approval code.'
        );
      } else if (res.errorType === 'unsupported') {
        setNfcStatusMsg(
          lang === 'ar'
            ? 'متصفح هذا الجهاز لا يدعم Web NFC المباشر — استخدم زر فتح تطبيق SoftPOS بالأسفل للسحب مباشرة عبر NFC الموبايل.'
            : 'Browser Web NFC is unavailable here — launch your licensed Android SoftPOS app below to tap-to-pay.'
        );
      } else if (res.errorType === 'permission_denied') {
        setNfcStatusMsg(
          lang === 'ar'
            ? 'يرجى تفعيل صلاحية NFC من إعدادات الهاتف والمتصفح.'
            : 'Please enable NFC permission in phone & browser settings.'
        );
      } else {
        setNfcStatusMsg(
          lang === 'ar'
            ? 'لم يتم رصد بطاقة خلال المهلة — تأكد من تشغيل NFC في الهاتف أو افتح تطبيق SoftPOS مباشرة.'
            : 'No card tapped within timeout — ensure phone NFC is ON or open your SoftPOS app directly.'
        );
      }
    } finally {
      setNfcProbing(false);
    }
  };

  const handlePrepareGatewayCheckout = async () => {
    const activeAmount = settlingOrder ? settlingOrder.totalAmount : grandTotal;
    const activeCurrency = settlingOrder ? settlingOrder.currency : currency;
    if ((!settlingOrder && cart.length === 0) || creatingGatewayLink) return;
    setCreatingGatewayLink(true);
    try {
      const res = await requestVisaCheckoutSession({
        orderId: settlingOrder ? settlingOrder.id : `pos_${Date.now()}`,
        orderNumber: settlingOrder
          ? settlingOrder.orderNumber
          : `POS-${Math.floor(1000 + Math.random() * 9000)}`,
        amount: activeAmount,
        currency: activeCurrency,
        customerName: settlingOrder
          ? settlingOrder.customerAlias
          : tableNumber.trim()
            ? `${t.roomLabel} ${tableNumber.trim()}`
            : 'POS Guest',
        tableNumber: settlingOrder ? settlingOrder.tableNumber : tableNumber.trim() || 'POS',
        preferredProvider: settings.paymentGatewayProvider,
      });
      if (res?.checkoutUrl) {
        setGatewayCheckoutUrl(res.checkoutUrl);
        setNfcStatusMsg(
          lang === 'ar'
            ? `تم تجهيز رابط الدفع عبر بوابة ${res.provider.toUpperCase()} بنجاح.`
            : `Live ${res.provider.toUpperCase()} Visa checkout link ready.`
        );
      } else {
        setNfcStatusMsg(
          lang === 'ar'
            ? 'البوابة مهيأة بالكود وجاهزة — أضف مفاتيح التاجر (Paymob / Stripe / Geidea) في إعدادات الخادم Secrets لتوليد روابط دفع فورية، أو اسحب عبر SoftPOS NFC.'
            : 'Gateway server routes are ready — add your merchant API keys in server Secrets for instant checkout URLs, or collect via NFC SoftPOS.'
        );
      }
    } finally {
      setCreatingGatewayLink(false);
    }
  };

  const latestPrintableOrder = useMemo(
    () => lastCompletedOrder || orders.find((o) => o.status !== 'cancelled') || null,
    [lastCompletedOrder, orders]
  );

  const handlePrintCurrentOrLast = () => {
    if (cart.length > 0) {
      const previewOrder: CafeOrder = {
        id: `draft_${Date.now()}`,
        orderNumber: 'POS-BILL',
        tableNumber: tableNumber.trim() || 'POS',
        customerAlias: 'POS Guest',
        items: cart.map((line) => ({
          itemId: line.item.id,
          name: getFullProductName(
            line.item,
            categories.find((c) => c.id === line.item.categoryId),
            lang
          ),
          qty: line.qty,
          unitPrice: getEffectiveUnitPrice(line.item),
        })),
        currency,
        subtotal: netSubtotal,
        taxAmount: taxValue,
        serviceAmount: serviceValue,
        totalAmount: grandTotal,
        paymentMethod: selectedPayment,
        paymentStatus: 'paid',
        paymentRef: 'POS-PREVIEW',
        status: 'served',
        language: lang,
        notes: safeDiscount > 0 ? `Discount: ${safeDiscount} ${currency}` : '',
      };
      onOpenReceipt(previewOrder);
      return;
    }
    if (latestPrintableOrder) {
      onOpenReceipt(latestPrintableOrder);
    }
  };

  const dateText = now.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const timeText = now.toLocaleTimeString(lang === 'ar' ? 'ar-EG' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div
      className={`rounded-3xl overflow-hidden border-2 shadow-xl ${theme.menuPageBgClass}`}
      style={{ borderColor: `${theme.primaryHex}4D` }}
    >
      {/* Top Coastal Yacht Header Bar matching Active Theme */}
      <div
        className={`relative overflow-hidden border-b-2 ${theme.headerBgClass} ${theme.headerBorderClass}`}
      >
        <img
          src={resolveAssetUrl(YACHT_HERO_IMAGE_PATH)}
          alt={settings.cafeName}
          className="absolute inset-0 w-full h-full object-cover object-center opacity-85"
        />
        <div
          className="absolute inset-0"
          style={{
            background: theme.heroOverlay,
          }}
        />
        <div className="relative px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Brand Crest */}
          <div className="flex items-center gap-2.5">
            <CoastalLogo variant="goldCrest" palette={settings.logoPalette} logoUrl={settings.logoUrl} size={42} />
            <div>
              <div
                className="font-outfit text-lg sm:text-xl font-extrabold tracking-wide leading-tight whitespace-nowrap"
                style={{
                  background: `linear-gradient(180deg, #FFFFFF 0%, ${theme.accentLightHex} 55%, ${theme.accentHex} 100%)`,
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}
              >
                LCJ DRINKS
              </div>
              <div
                className="text-[8.5px] sm:text-[9px] font-bold tracking-[0.08em] uppercase leading-tight"
                style={{ color: theme.accentLightHex }}
              >
                PREMIUM BEVERAGES &amp; REFRESHMENT CO.
              </div>
            </div>
          </div>

          {/* Live Incoming & Held Orders Indicator + Date/Time + Quick Settings & Exit */}
          <div className="flex flex-wrap items-center gap-2">
            {allowedTabs?.orders !== false && (
              <button
                type="button"
                onClick={() => onNavigateTab('held')}
                className={`min-h-[38px] px-3 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
                  posHeldOrders.length > 0
                    ? 'bg-amber-500 border-amber-200 text-slate-950 shadow-md'
                    : `${theme.pillIdleBgClass} border-white/30 text-white hover:brightness-110`
                }`}
              >
                <PauseCircle className="w-4 h-4 shrink-0" />
                <span>
                  {t.tabHeldOrders} ({posHeldOrders.length})
                </span>
              </button>
            )}
            {allowedTabs?.orders !== false && (
              <button
                type="button"
                onClick={() => onNavigateTab('orders')}
                className={`min-h-[38px] px-3 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
                  pendingOrdersCount > 0
                    ? 'bg-[#D91B23] border-[#FCE588] text-white shadow-lg'
                    : `${theme.pillIdleBgClass} border-white/30 text-white hover:brightness-110`
                }`}
                title={
                  latestPendingOrder
                    ? `#${latestPendingOrder.orderNumber} (${latestPendingOrder.tableNumber})`
                    : t.tabOrders
                }
              >
                <ClipboardList className="w-4 h-4 shrink-0" />
                <span>
                  {lang === 'ar'
                    ? `طلبات العملاء (${pendingOrdersCount})`
                    : `Orders (${pendingOrdersCount})`}
                </span>
              </button>
            )}
            <div className={`hidden sm:block px-3 py-1.5 rounded-xl ${theme.headerBgClass} border border-white/30 text-white text-center leading-tight`}>
              <div className="text-[11px] font-semibold">{dateText}</div>
              <div className={`text-xs font-extrabold tabular-nums ${theme.accentTextClass}`}>{timeText}</div>
            </div>
            {allowedTabs?.settings !== false && (
              <button
                type="button"
                onClick={() => onNavigateTab('settings')}
                title={t.tabSettings}
                className={`min-h-[38px] min-w-[38px] rounded-xl ${theme.pillIdleBgClass} border border-white/30 text-white flex items-center justify-center hover:brightness-110 cursor-pointer`}
              >
                <Settings className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onSignOut}
              title={t.signOut}
              className={`min-h-[38px] min-w-[38px] rounded-xl ${theme.pillIdleBgClass} border border-white/30 text-white flex items-center justify-center hover:bg-rose-700 cursor-pointer`}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main 2-Zone POS Workspace (Single Categories/Items Drawer Button + Expanded Catalog Grid + Cart) */}
      <div className="p-3 sm:p-4 grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4">
        {/* Catalog Section (with Single Collapsible Categories/Items Button) */}
        <section className="lg:col-span-7 xl:col-span-8 flex flex-col gap-3">
          {/* Toolbar: Single Categories Drawer Toggle Button + Search + Multi-Currency Selector */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCategoriesOpen((prev) => !prev)}
              className={`min-h-[42px] px-3.5 rounded-xl ${theme.primaryBtnGradientClass} ${theme.accentTextClass} border text-xs sm:text-sm font-extrabold flex items-center gap-2 shadow-sm hover:brightness-110 transition-all cursor-pointer`}
              style={{ borderColor: theme.accentHex }}
            >
              <LayoutGrid className="w-4 h-4 shrink-0" />
              <span>
                {(() => {
                  if (selectedCat === 'offers') return `${t.categoriesDrawerBtn} · ${t.todaysOffersBtn}`;
                  if (selectedCat === 'all') return `${t.categoriesDrawerBtn} · ${t.allCategories}`;
                  const cat = categories.find((c) => c.id === selectedCat);
                  return cat ? `${t.categoriesDrawerBtn} · ${getCategoryName(cat, lang)}` : t.categoriesDrawerBtn;
                })()}
              </span>
              <ChevronDown
                className={`w-4 h-4 shrink-0 transition-transform ${categoriesOpen ? 'rotate-180' : ''}`}
              />
            </button>

            <div className="relative flex-1 min-w-[170px]">
              <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className={`w-full min-h-[42px] ps-10 pe-3 rounded-xl bg-white border-2 ${theme.surfaceBorderClass} text-xs sm:text-sm ${theme.primaryTextClass} placeholder:text-slate-400 focus:outline-none shadow-2xs`}
              />
            </div>

            <div
              className={`inline-flex items-center gap-1 p-1 rounded-xl ${theme.headerBgClass} border`}
              style={{ borderColor: `${theme.accentHex}99` }}
            >
              {(['EGP', 'USD', 'EUR'] as Currency[]).map((curr) => (
                <button
                  key={curr}
                  type="button"
                  onClick={() => handleCurrencySwitch(curr)}
                  className={`min-h-[32px] px-2.5 rounded-lg text-xs font-extrabold cursor-pointer transition-all ${
                    currency === curr
                      ? `${theme.pillActiveGradientClass} ${theme.pillActiveTextClass}`
                      : 'text-white hover:bg-white/10'
                  }`}
                >
                  {curr}
                </button>
              ))}
            </div>

            {cart.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  document.getElementById('pos-current-order')?.scrollIntoView({ behavior: 'smooth' })
                }
                className={`lg:hidden min-h-[38px] px-3 rounded-xl ${theme.pillActiveGradientClass} ${theme.pillActiveTextClass} text-xs font-extrabold flex items-center gap-1.5 shadow cursor-pointer`}
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                <span className="tabular-nums">
                  {cart.reduce((s, l) => s + l.qty, 0)} · {formatMoney(grandTotal, currency, lang)}
                </span>
              </button>
            )}
          </div>

          {/* Horizontal Scrollable Category Filter Tabs (Priority Ordered) */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 -mx-0.5 px-0.5">
            <button
              type="button"
              onClick={() => setSelectedCat('all')}
              className={`shrink-0 min-h-[36px] px-3.5 rounded-xl text-xs font-extrabold border transition-all cursor-pointer whitespace-nowrap ${
                selectedCat === 'all'
                  ? 'bg-[#05384C] text-[#F7D774] border-[#05384C] shadow-xs'
                  : 'bg-white text-[#05384C] border-slate-200 hover:bg-sky-50'
              }`}
            >
              {t.allCategories}
            </button>
            <button
              type="button"
              onClick={() => setSelectedCat('offers')}
              className={`shrink-0 min-h-[36px] px-3.5 rounded-xl text-xs font-extrabold border transition-all cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                selectedCat === 'offers'
                  ? `${theme.pillActiveGradientClass} ${theme.pillActiveTextClass} border-transparent shadow-xs`
                  : 'bg-amber-50 text-amber-950 border-amber-300 hover:bg-amber-100'
              }`}
            >
              <Star className="w-3.5 h-3.5 fill-current shrink-0" />
              <span>{t.todaysOffersBtn}</span>
            </button>
            {sortCategoriesByPriority(categories).map((cat) => {
              const active = selectedCat === cat.id;
              return (
                <button
                  key={`tab-${cat.id}`}
                  type="button"
                  onClick={() => setSelectedCat(cat.id)}
                  className={`shrink-0 min-h-[36px] px-3.5 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#05384C] text-[#F7D774] border-[#05384C] shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-[#05384C]/40 hover:bg-sky-50'
                  }`}
                >
                  {getCategoryName(cat, lang)}
                </button>
              );
            })}
          </div>

          {/* Collapsible Single-Button Categories & Items Drawer Panel */}
          {categoriesOpen && (
            <div
              className="rounded-2xl bg-white/95 border-2 p-3 shadow-lg grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-[300px] overflow-y-auto"
              style={{ borderColor: theme.accentHex }}
            >
              <button
                type="button"
                onClick={() => {
                  setSelectedCat('offers');
                  setCategoriesOpen(false);
                }}
                className={`min-h-[46px] px-3 py-2 rounded-xl border-2 flex items-center gap-2 text-xs font-extrabold transition-all cursor-pointer ${
                  selectedCat === 'offers'
                    ? `${theme.pillActiveGradientClass} ${theme.pillActiveTextClass} border-white/80 shadow`
                    : `${theme.offerBannerGradientClass} ${theme.offerBannerTextClass} ${theme.offerBannerBorderClass}`
                }`}
              >
                <Star className="w-4 h-4 fill-current shrink-0" />
                <span className="truncate">{t.todaysOffersBtn}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedCat('all');
                  setCategoriesOpen(false);
                }}
                className={`min-h-[46px] px-3 py-2 rounded-xl border flex items-center gap-2 text-xs font-bold transition-all cursor-pointer ${
                  selectedCat === 'all'
                    ? `${theme.catActiveBarClass} border-white/80 shadow-sm`
                    : `${theme.catIdleBarClass} border-white/25 hover:brightness-110`
                }`}
              >
                <LayoutGrid className="w-4 h-4 shrink-0" />
                <span className="truncate">{t.allCategories}</span>
              </button>

              {sortCategoriesByPriority(categories).map((cat) => {
                const active = selectedCat === cat.id;
                const thumb =
                  cat.imageUrl?.trim() ||
                  CATEGORY_THUMBNAILS[cat.id] ||
                  items.find((i) => i.categoryId === cat.id && i.imageUrl)?.imageUrl ||
                  '/freshly-images/ic_classic.webp';
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setSelectedCat(cat.id);
                      setCategoriesOpen(false);
                    }}
                    className={`min-h-[46px] px-2.5 py-1.5 rounded-xl border flex items-center gap-2 text-xs font-bold transition-all cursor-pointer ${
                      active
                        ? `${theme.catActiveBarClass} ${theme.catActiveCardClass} shadow-sm`
                        : `${theme.catIdleBarClass} border-white/25 hover:brightness-110`
                    }`}
                  >
                    <img
                      src={resolveAssetUrl(thumb, cat.id)}
                      alt={getCategoryName(cat, lang)}
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 rounded-lg object-cover bg-white shrink-0 border border-white/40"
                    />
                    <span className="truncate">{getCategoryName(cat, lang)}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Product Grid — clean unobstructed square thumbnails with readable name & price below */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-2.5 content-start auto-rows-max lg:max-h-[600px] lg:overflow-y-auto pe-0.5">
            {fallbackOffers.map((item) => {
              const price = getEffectiveUnitPrice(item);
              const inCart = cart.find((l) => l.item.id === item.id);
              const fullName = getFullProductName(
                item,
                categories.find((c) => c.id === item.categoryId),
                lang
              );
              const cleanName = fullName;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => addItemToCart(item)}
                  className={`group relative rounded-2xl overflow-hidden bg-white border-2 transition-all flex flex-col text-start shadow-xs hover:shadow-md cursor-pointer p-1.5 h-full ${
                    inCart ? theme.catActiveCardClass : 'border-slate-200 hover:border-[#05384C]/50'
                  }`}
                >
                  <div className="relative w-full aspect-square shrink-0 rounded-xl bg-slate-100 overflow-hidden border border-slate-100">
                    <img
                      src={resolveAssetUrl(item.imageUrl, item.id)}
                      alt={cleanName}
                      loading="lazy"
                      className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-200"
                    />
                    {inCart && (
                      <span className="absolute top-1.5 end-1.5 z-10 min-w-[24px] h-6 px-1.5 rounded-full bg-[#D91B23] text-white text-xs font-extrabold flex items-center justify-center shadow ring-2 ring-white">
                        {inCart.qty}
                      </span>
                    )}
                  </div>
                  <div className="pt-2 pb-1 px-1 flex flex-col gap-1 justify-between flex-1 w-full min-w-0">
                    <div className="text-[12px] font-extrabold text-[#05384C] leading-snug line-clamp-2 break-words">
                      {cleanName}
                    </div>
                    <div dir="ltr" className="text-xs font-extrabold tabular-nums text-[#9A6B00] pt-0.5 whitespace-nowrap self-start">
                      {formatMoney(price, currency, lang)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right "Current Order" Cart Panel */}
        <aside
          id="pos-current-order"
          className={`lg:col-span-5 xl:col-span-4 rounded-2xl overflow-hidden bg-white border-2 ${theme.surfaceBorderClass} shadow-lg flex flex-col`}
        >
          {/* Header */}
          <div className={`${theme.primaryBtnGradientClass} text-white px-3.5 py-2.5 flex items-center justify-between gap-2`}>
            <div className="flex items-center gap-2 min-w-0">
              <ShoppingCart className={`w-4 h-4 shrink-0 ${theme.accentTextClass}`} />
              <h3 className="text-sm sm:text-base font-extrabold truncate">{t.currentOrder}</h3>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={() => setPriceEditMode((prev) => !prev)}
                  className={`min-h-[30px] px-2.5 rounded-lg border text-[11px] font-extrabold flex items-center gap-1 transition-all cursor-pointer ${
                    priceEditMode
                      ? 'bg-[#F7D774] text-[#05384C] border-white'
                      : 'bg-white/15 text-white border-white/30 hover:bg-white/25'
                  }`}
                  title={lang === 'ar' ? 'تعديل الأسعار والفاتورة' : 'Edit Price / Invoice'}
                >
                  <Pencil className="w-3 h-3" />
                  <span>{lang === 'ar' ? (priceEditMode ? 'تم' : 'تعديل السعر') : (priceEditMode ? 'Done' : 'Edit Price')}</span>
                </button>
              )}
              <input
                type="text"
                value={tableNumber}
                onChange={(e) => setTableNumber(e.target.value)}
                placeholder={t.roomPlaceholder}
                aria-label={t.roomLabel}
                className={`w-20 min-h-[30px] px-2 rounded-lg bg-white/15 border border-white/30 text-xs font-bold ${theme.accentTextClass} placeholder:text-white/60 text-center focus:outline-none`}
              />
            </div>
          </div>

          {/* Accent Table Header */}
          <div
            className={`grid grid-cols-12 px-3 py-2 ${theme.offerBannerGradientClass} ${theme.offerBannerTextClass} text-xs font-extrabold`}
          >
            <div className="col-span-5">{t.itemCol}</div>
            <div className="col-span-4 text-center">{t.qtyCol}</div>
            <div className="col-span-3 text-end">{t.priceCol}</div>
          </div>

          {/* Cart Items */}
          <div className="flex-1 min-h-[210px] max-h-[280px] overflow-y-auto divide-y divide-slate-100 px-3">
            {cart.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">{t.emptyCart}</div>
            ) : (
              cart.map((line) => {
                const unitPrice = getEffectiveUnitPrice(line.item);
                const lineTotal = unitPrice * line.qty;
                return (
                  <div
                    key={line.item.id}
                    className="py-2 space-y-1.5 text-xs"
                  >
                    <div className="grid grid-cols-12 items-center gap-1">
                      <div className="col-span-5 flex items-center gap-2 min-w-0">
                        <img
                          src={resolveAssetUrl(line.item.imageUrl, line.item.id)}
                          alt={getFullProductName(
                            line.item,
                            categories.find((c) => c.id === line.item.categoryId),
                            lang
                          )}
                          className="w-8 h-8 rounded-lg object-cover shrink-0 border border-slate-200"
                        />
                        <span className={`font-bold ${theme.primaryTextClass} line-clamp-2 leading-tight`}>
                          {getFullProductName(
                            line.item,
                            categories.find((c) => c.id === line.item.categoryId),
                            lang
                          )}
                        </span>
                      </div>

                      <div className="col-span-4 flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => updateLineQty(line.item.id, -1)}
                          className={`w-6 h-6 rounded-full border ${theme.surfaceBorderClass} ${theme.surfaceSoftBgClass} flex items-center justify-center ${theme.primaryTextClass} hover:brightness-95 cursor-pointer`}
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className={`w-5 text-center font-extrabold tabular-nums ${theme.primaryTextClass}`}>
                          {line.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateLineQty(line.item.id, 1)}
                          className={`w-6 h-6 rounded-full border ${theme.surfaceBorderClass} ${theme.surfaceSoftBgClass} flex items-center justify-center ${theme.primaryTextClass} hover:brightness-95 cursor-pointer`}
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      <div className="col-span-3 flex items-center justify-end gap-1">
                        <span className={`font-extrabold tabular-nums ${theme.primaryTextClass}`}>
                          {formatMoney(lineTotal, currency, lang)}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeLine(line.item.id)}
                          className="text-rose-600 hover:text-rose-800 p-0.5 cursor-pointer"
                          aria-label={t.deleteItem}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {priceEditMode && (
                      <div className="flex items-center justify-between gap-2 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1">
                        <span className="text-[10px] font-bold text-amber-900">
                          {lang === 'ar' ? 'سعر الوحدة الجديد:' : 'Unit price:'}
                        </span>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min={0}
                            step="0.5"
                            value={unitPrice}
                            onChange={(e) => {
                              const val = Math.max(0, Number(e.target.value) || 0);
                              setUnitPriceOverrides((prev) => ({ ...prev, [line.item.id]: val }));
                            }}
                            className="w-20 min-h-[26px] px-1.5 rounded border border-amber-300 bg-white text-end font-extrabold tabular-nums text-[#05384C] text-[11px]"
                          />
                          <span className="text-[10px] font-bold text-slate-600">{currency}</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Inline Currency, Discount, Tax & Total Footer */}
          <div className={`p-3 ${theme.surfaceSoftBgClass} border-t ${theme.surfaceBorderClass} space-y-2`}>
            <div className={`flex items-center justify-between gap-2 bg-white/90 rounded-xl px-2.5 py-1.5 border ${theme.surfaceBorderClass} text-xs`}>
              <span className={`font-bold ${theme.primaryTextClass}`}>
                {lang === 'ar' ? 'العملة' : 'Currency'}
              </span>
              <div className="inline-flex items-center gap-1">
                {(['EGP', 'USD', 'EUR'] as Currency[]).map((curr) => (
                  <button
                    key={curr}
                    type="button"
                    onClick={() => handleCurrencySwitch(curr)}
                    className={`min-h-[26px] px-2.5 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer ${
                      currency === curr
                        ? 'bg-[#05384C] text-[#F7D774] shadow-2xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {curr}
                  </button>
                ))}
              </div>
            </div>

            <div className={`flex items-center justify-between gap-2 bg-white/85 rounded-xl px-3 py-1.5 border ${theme.surfaceBorderClass} text-xs`}>
              <span className={`flex items-center gap-1.5 font-bold ${theme.primaryTextClass}`}>
                <Tag className="w-3.5 h-3.5" />
                <span>{t.discountLabel}</span>
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={0}
                  step="1"
                  value={discountInput}
                  onChange={(e) => setDiscountInput(Number(e.target.value))}
                  className={`w-20 min-h-[30px] px-2 rounded-lg border ${theme.surfaceBorderClass} bg-white text-end font-extrabold tabular-nums ${theme.primaryTextClass}`}
                />
                <span className="font-bold text-slate-500">{currency}</span>
              </div>
            </div>

            <div className={`flex items-center justify-between gap-2 bg-white/85 rounded-xl px-3 py-1.5 border ${theme.surfaceBorderClass} text-xs`}>
              <span className={`flex items-center gap-1.5 font-bold ${theme.primaryTextClass}`}>
                <Percent className="w-3.5 h-3.5" />
                <span>{t.tax}</span>
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={taxValue}
                  onChange={(e) => setCustomTaxOverride(Number(e.target.value))}
                  className={`w-20 min-h-[30px] px-2 rounded-lg border ${theme.surfaceBorderClass} bg-white text-end font-extrabold tabular-nums ${theme.primaryTextClass}`}
                />
                <span className="font-bold text-slate-500">{currency}</span>
              </div>
            </div>

            <div className={`rounded-xl ${theme.primaryBtnGradientClass} text-white px-4 py-2.5 flex items-center justify-between`}>
              <div>
                <div className="text-sm font-extrabold">{t.total}</div>
                <div className="text-[10px] text-white/75 tabular-nums">
                  {equivalents.EGP} EGP · €{equivalents.EUR.toFixed(2)} · ${equivalents.USD.toFixed(2)}
                </div>
              </div>
              <div className={`text-xl font-extrabold tabular-nums ${theme.accentTextClass}`}>
                {formatMoney(grandTotal, currency, lang)}
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Bottom POS Action Toolbar */}
      <div className="px-3 sm:px-4 pb-3 sm:pb-4 space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-9 gap-2">
          <button
            type="button"
            onClick={() => {
              setSelectedCat('offers');
              setSearchQuery('');
              setCategoriesOpen(false);
              if (typeof window !== 'undefined') {
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
              onBackToMenu();
            }}
            className={`min-h-[48px] px-3 rounded-xl ${theme.primaryBtnGradientClass} text-white border border-white/25 text-xs font-bold flex items-center justify-center gap-1.5 hover:brightness-110 cursor-pointer`}
          >
            <Home className={`w-4 h-4 ${theme.accentTextClass}`} />
            <span>{t.posHome}</span>
          </button>

          {allowedTabs?.orders !== false && (
            <button
              type="button"
              onClick={() => onNavigateTab('orders')}
              className={`min-h-[48px] px-3 rounded-xl ${theme.primaryBtnGradientClass} text-white border border-white/25 text-xs font-bold flex items-center justify-center gap-1.5 hover:brightness-110 cursor-pointer`}
            >
              <ClipboardList className={`w-4 h-4 ${theme.accentTextClass}`} />
              <span>{t.tabOrders.split(' ')[0]}</span>
            </button>
          )}

          {allowedTabs?.analytics !== false && (
            <button
              type="button"
              onClick={() => onNavigateTab('analytics')}
              className={`min-h-[48px] px-3 rounded-xl ${theme.primaryBtnGradientClass} text-white border border-white/25 text-xs font-bold flex items-center justify-center gap-1.5 hover:brightness-110 cursor-pointer`}
            >
              <BarChart3 className={`w-4 h-4 ${theme.accentTextClass}`} />
              <span>{t.tabAnalytics.split(' ')[0]}</span>
            </button>
          )}

          {allowedTabs?.settings !== false && (
            <button
              type="button"
              onClick={() => onNavigateTab('settings')}
              className={`min-h-[48px] px-3 rounded-xl ${theme.primaryBtnGradientClass} text-white border border-white/25 text-xs font-bold flex items-center justify-center gap-1.5 hover:brightness-110 cursor-pointer`}
            >
              <Settings className={`w-4 h-4 ${theme.accentTextClass}`} />
              <span>{t.tabSettings.split(' ')[0]}</span>
            </button>
          )}

          <button
            type="button"
            disabled={cart.length === 0 && !latestPrintableOrder}
            onClick={handlePrintCurrentOrLast}
            className={`min-h-[48px] px-3 rounded-xl ${theme.primaryBtnGradientClass} text-white border border-white/25 text-xs font-bold flex items-center justify-center gap-1.5 hover:brightness-110 disabled:opacity-50 cursor-pointer`}
          >
            <Printer className={`w-4 h-4 ${theme.accentTextClass}`} />
            <span>
              {cart.length > 0
                ? t.printBill
                : lang === 'ar'
                ? 'إعادة طباعة آخر فاتورة'
                : 'Reprint Last'}
            </span>
          </button>

          <button
            type="button"
            disabled={cart.length === 0 || submitting}
            onClick={() => submitOrder(selectedPayment, false, undefined, 'POS Hold (Unpaid)', true)}
            className="min-h-[48px] px-3 rounded-xl bg-amber-500 text-slate-950 border border-amber-200 text-xs font-extrabold flex items-center justify-center gap-1.5 hover:bg-amber-400 disabled:opacity-50 cursor-pointer shadow"
          >
            <PauseCircle className="w-4 h-4" />
            <span>{t.holdOrder}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedPayment('cash');
              if (cart.length > 0) submitOrder('cash', true);
            }}
            className={`min-h-[48px] px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
              selectedPayment === 'cash'
                ? `${theme.catActiveBarClass} border-white/80`
                : `${theme.primaryBtnGradientClass} text-white border-white/25`
            }`}
          >
            <Wallet className="w-4 h-4" />
            <span>{t.cashPay}</span>
          </button>

          <button
            type="button"
            disabled={cart.length === 0 || submitting}
            onClick={() => handleOpenVisaNfcModal()}
            className="min-h-[48px] px-3 rounded-xl bg-gradient-to-b from-[#1D6CE0] to-[#0F479C] text-white border border-sky-200/50 text-xs font-extrabold flex items-center justify-center gap-1.5 hover:brightness-110 disabled:opacity-50 cursor-pointer shadow"
          >
            <CreditCard className="w-4 h-4" />
            <span>{lang === 'ar' ? 'فيزا / NFC موبايل' : t.payByVisa}</span>
          </button>

          <button
            type="button"
            disabled={cart.length === 0 || submitting}
            onClick={() => submitOrder(selectedPayment, true)}
            className={`min-h-[48px] px-3 rounded-xl ${theme.pillActiveGradientClass} ${theme.pillActiveTextClass} border border-white/70 text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 hover:brightness-105 disabled:opacity-50 cursor-pointer shadow-md`}
          >
            <Check className="w-4 h-4 stroke-[3]" />
            <span>{t.completeOrder}</span>
          </button>
        </div>

        {/* Live Cashier Orders Monitor (Held + Active Preparation + Settled Today) */}
        <div className="rounded-2xl bg-white/95 border border-sky-200 shadow-sm overflow-hidden">
          <div className="px-4 py-2.5 bg-[#F4FAFC] border-b border-sky-100 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setMonitorTab('active_held')}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  monitorTab === 'active_held'
                    ? 'bg-[#06283D] text-white'
                    : 'bg-white border border-sky-200 text-[#06283D] hover:bg-sky-50'
                }`}
              >
                <PauseCircle className="w-4 h-4 text-amber-400" />
                <span>
                  {lang === 'ar'
                    ? `المعلقة (${posHeldOrders.length}) والجارية (${posActiveOrders.length})`
                    : `Held (${posHeldOrders.length}) & Active (${posActiveOrders.length})`}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setMonitorTab('settled_today')}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  monitorTab === 'settled_today'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-white border border-sky-200 text-[#06283D] hover:bg-sky-50'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {t.settledOrdersToday} ({posSettledTodayOrders.length})
                </span>
              </button>
            </div>
            {allowedTabs?.orders !== false && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigateTab('held')}
                  className="min-h-[34px] px-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-bold hover:bg-amber-100 cursor-pointer"
                >
                  {lang === 'ar' ? 'فتح صفحة الأوردرات المعلقة' : 'Open Held Orders Page'}
                </button>
              </div>
            )}
          </div>

          <div className="p-3 sm:p-4 max-h-[360px] overflow-y-auto space-y-2.5">
            {monitorTab === 'active_held' ? (
              posHeldOrders.length === 0 && posActiveOrders.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-500">
                  {t.heldOrdersEmpty}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {posHeldOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className="rounded-xl border-2 border-amber-300 bg-amber-50/75 p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded-md bg-amber-500 text-slate-950 text-[10px] font-extrabold">
                              HOLD
                            </span>
                            <span className="text-xs font-extrabold text-[#06283D] font-mono-tabular">
                              #{ord.orderNumber} · {t.roomLabel} {ord.tableNumber}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-600 mt-0.5">
                            {ord.customerAlias} ·{' '}
                            {new Date(getOrderMs(ord.createdAt)).toLocaleTimeString(
                              lang === 'ar' ? 'ar-EG' : 'en-US',
                              { hour: '2-digit', minute: '2-digit' }
                            )}
                          </div>
                        </div>
                        <div className="text-end">
                          <div className="text-sm font-extrabold text-[#0B4F6C] tabular-nums">
                            {formatMoney(ord.totalAmount, ord.currency, lang)}
                          </div>
                          <div className="text-[10px] text-amber-800 font-bold">
                            {t.statusOnHold}
                          </div>
                        </div>
                      </div>
                      <div className="text-[11px] text-slate-700 bg-white/80 rounded-lg px-2.5 py-1.5 border border-amber-200/70 truncate">
                        {ord.items.map((it) => `${it.qty}× ${it.name}`).join(' · ')}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {onUpdateOrderStatus && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateOrderStatus(ord, 'served', 'paid', {
                                  paymentMethod: 'cash',
                                  paymentRef: `CASH-${ord.orderNumber}`,
                                })
                              }
                              className="min-h-[34px] px-2.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold flex items-center gap-1 hover:bg-emerald-700 cursor-pointer"
                            >
                              <Wallet className="w-3.5 h-3.5" />
                              <span>{t.settleOrderCash}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenVisaNfcModal(ord)}
                              className="min-h-[34px] px-2.5 rounded-lg bg-[#0F479C] text-white text-[11px] font-bold flex items-center gap-1 hover:brightness-110 cursor-pointer"
                            >
                              <CreditCard className="w-3.5 h-3.5" />
                              <span>{t.settleOrderCard}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onUpdateOrderStatus(ord, 'preparing')}
                              className="min-h-[34px] px-2.5 rounded-lg border border-sky-200 bg-white text-[#0B4F6C] text-[11px] font-semibold flex items-center gap-1 hover:bg-sky-50 cursor-pointer"
                            >
                              <PlayCircle className="w-3.5 h-3.5" />
                              <span>{t.resumeOrder}</span>
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenReceipt(ord)}
                          className="min-h-[34px] px-2.5 rounded-lg border border-sky-200 bg-white text-[#0B4F6C] text-[11px] font-semibold flex items-center gap-1 hover:bg-sky-50 cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>{t.printBill}</span>
                        </button>
                      </div>
                    </div>
                  ))}

                  {posActiveOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className="rounded-xl border border-sky-200 bg-[#F4FAFC] p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                                ord.status === 'pending'
                                  ? 'bg-rose-600 text-white'
                                  : ord.status === 'preparing'
                                    ? 'bg-sky-600 text-white'
                                    : 'bg-emerald-600 text-white'
                              }`}
                            >
                              {ord.status === 'pending'
                                ? t.statusPending
                                : ord.status === 'preparing'
                                  ? t.statusPreparing
                                  : t.statusReady}
                            </span>
                            <span className="text-xs font-extrabold text-[#06283D] font-mono-tabular">
                              #{ord.orderNumber} · {t.roomLabel} {ord.tableNumber}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-600 mt-0.5">
                            {ord.customerAlias} ·{' '}
                            {new Date(getOrderMs(ord.createdAt)).toLocaleTimeString(
                              lang === 'ar' ? 'ar-EG' : 'en-US',
                              { hour: '2-digit', minute: '2-digit' }
                            )}
                          </div>
                        </div>
                        <div className="text-end">
                          <div className="text-sm font-extrabold text-[#0B4F6C] tabular-nums">
                            {formatMoney(ord.totalAmount, ord.currency, lang)}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {ord.paymentMethod.toUpperCase()} ({ord.paymentStatus})
                          </div>
                        </div>
                      </div>
                      <div className="text-[11px] text-slate-700 bg-white rounded-lg px-2.5 py-1.5 border border-sky-100 truncate">
                        {ord.items.map((it) => `${it.qty}× ${it.name}`).join(' · ')}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {onUpdateOrderStatus && ord.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => onUpdateOrderStatus(ord, 'preparing')}
                            className="min-h-[34px] px-2.5 rounded-lg bg-[#0284C7] text-white text-[11px] font-bold cursor-pointer"
                          >
                            {t.markPreparing}
                          </button>
                        )}
                        {onUpdateOrderStatus && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateOrderStatus(
                                ord,
                                'on_hold',
                                ord.paymentMethod === 'card' ? 'pending_gateway' : 'pending_cash'
                              )
                            }
                            className="min-h-[34px] px-2.5 rounded-lg bg-amber-500 text-slate-950 text-[11px] font-extrabold flex items-center gap-1 hover:bg-amber-400 cursor-pointer"
                          >
                            <PauseCircle className="w-3.5 h-3.5" />
                            <span>{t.holdOrder}</span>
                          </button>
                        )}
                        {onUpdateOrderStatus && (
                          <button
                            type="button"
                            onClick={() => onUpdateOrderStatus(ord, 'served', 'paid')}
                            className="min-h-[34px] px-2.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold flex items-center gap-1 hover:bg-emerald-700 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{t.markPaid}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenReceipt(ord)}
                          className="min-h-[34px] px-2.5 rounded-lg border border-sky-200 bg-white text-[#0B4F6C] text-[11px] font-semibold flex items-center gap-1 hover:bg-sky-50 cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>{t.printBill}</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : posSettledTodayOrders.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                {lang === 'ar'
                  ? 'لا توجد أوردرات مسددة اليوم بعد.'
                  : 'No settled orders recorded today yet.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {posSettledTodayOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="rounded-xl border border-emerald-200 bg-emerald-50/55 p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#06283D] font-mono-tabular">
                        <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px]">
                          PAID
                        </span>
                        <span className="truncate">
                          #{ord.orderNumber} · {ord.tableNumber}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600 truncate mt-0.5">
                        {ord.items.map((it) => `${it.qty}× ${it.name}`).join(', ')}
                      </div>
                      <div className="text-[10px] text-slate-500 flex items-center gap-1 mt-0.5 font-mono-tabular">
                        <Clock className="w-3 h-3" />
                        <span>
                          {new Date(getOrderMs(ord.createdAt)).toLocaleTimeString(
                            lang === 'ar' ? 'ar-EG' : 'en-US',
                            { hour: '2-digit', minute: '2-digit' }
                          )}
                        </span>
                        <span>· {ord.paymentMethod.toUpperCase()}</span>
                      </div>
                    </div>
                    <div className="text-end shrink-0 space-y-1">
                      <div className="text-sm font-extrabold text-emerald-800 tabular-nums">
                        {formatMoney(ord.totalAmount, ord.currency, lang)}
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenReceipt(ord)}
                        className="min-h-[30px] px-2.5 rounded-lg border border-emerald-300 bg-white text-emerald-900 text-[10px] font-bold inline-flex items-center gap-1 hover:bg-emerald-50 cursor-pointer"
                      >
                        <Printer className="w-3 h-3" />
                        <span>{t.printBill}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Visa Gateway & Mobile NFC SoftPOS (Tap on Phone) Charge Modal */}
      {visaModalOpen && (() => {
        const modalAmount = settlingOrder ? settlingOrder.totalAmount : grandTotal;
        const modalCurrency = settlingOrder ? settlingOrder.currency : currency;
        const modalOrderNumber = settlingOrder
          ? settlingOrder.orderNumber
          : `POS-${tableNumber || '01'}`;
        const handoff = buildSoftPosHandoff({
          provider: softPosProvider,
          amount: modalAmount,
          currency: modalCurrency,
          orderNumber: modalOrderNumber,
        });
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4 overflow-y-auto">
            <div className="w-full max-w-lg rounded-3xl bg-white border-2 border-sky-200 shadow-2xl overflow-hidden my-auto">
              <div className="px-5 py-4 bg-gradient-to-r from-[#0F479C] to-[#1D6CE0] text-white flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-sky-200" />
                  <div>
                    <h3 className="text-sm sm:text-base font-extrabold">
                      {lang === 'ar'
                        ? 'تحصيل بالفيزا · NFC Tap-on-Phone & بوابة الدفع'
                        : 'Visa Card Charge · Mobile NFC SoftPOS & Gateway'}
                    </h3>
                    {settings.gatewayMerchantLabel && (
                      <div className="text-[11px] text-sky-100">{settings.gatewayMerchantLabel}</div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setVisaModalOpen(false)}
                  className="p-2 rounded-lg text-white/85 hover:bg-white/15 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4 text-start">
                <div className="rounded-2xl bg-[#F4FAFC] border border-sky-200 p-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-500">
                      {settlingOrder
                        ? `${lang === 'ar' ? 'تحصيل أوردر معلق' : 'Settle Held Order'} #${settlingOrder.orderNumber}`
                        : lang === 'ar'
                          ? 'المبلغ المطلوب سحبه من الفيزا'
                          : 'Visa Charge Amount'}
                    </div>
                    <div className="text-2xl font-extrabold text-[#05384C] tabular-nums mt-0.5">
                      {formatMoney(modalAmount, modalCurrency, lang)}
                    </div>
                  </div>
                  <div className="text-end">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                        nfcCapability.canProbeHardwareNfc
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-sky-100 text-sky-800'
                      }`}
                    >
                      <Wifi className="w-3.5 h-3.5" />
                      <span>
                        {nfcCapability.canProbeHardwareNfc
                          ? lang === 'ar'
                            ? 'حساس NFC جاهز'
                            : 'NFC Sensor Ready'
                          : nfcCapability.isAndroid
                            ? lang === 'ar'
                              ? 'وضع SoftPOS للأندرويد'
                              : 'Android SoftPOS Mode'
                            : lang === 'ar'
                              ? 'جهاز بدون Web NFC'
                              : 'No Web NFC'}
                      </span>
                    </span>
                  </div>
                </div>

                {/* SoftPOS App Selector */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#06283D] block">
                    {lang === 'ar'
                      ? 'تطبيق السحب عبر NFC على موبايلك (Tap on Phone / SoftPOS)'
                      : 'Mobile NFC SoftPOS App (Tap on Phone)'}
                  </label>
                  <select
                    value={softPosProvider}
                    onChange={(e) => setSoftPosProvider(e.target.value as typeof softPosProvider)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-sky-200 bg-white text-xs font-semibold text-[#06283D]"
                  >
                    <option value="paymob_tap">Paymob Tap (مصر - سحب باللمس NFC)</option>
                    <option value="geidea_softpos">Geidea SoftPOS (جيديا NFC)</option>
                    <option value="nearpay">NearPay SoftPOS (NFC)</option>
                    <option value="manual_pos">ماكينة فيزا خارجية / تأكيد يدوي</option>
                  </select>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    {lang === 'ar'
                      ? 'ملاحظة بنكية (PCI/EMV): السحب الفعلي من شريحة الفيزا عبر NFC يتطلب تطبيق SoftPOS مرخص من البنك/البوابة على موبايل الأندرويد (مثل Paymob Tap أو Geidea) لإتمام التشفير البنكي.'
                      : 'PCI/EMV Security: Live contactless Visa debiting executes inside your licensed SoftPOS app (Paymob Tap / Geidea / NearPay) and returns the approval code here.'}
                  </p>
                </div>

                {/* Action buttons: Open SoftPOS App + Probe NFC + Create Gateway Link */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {handoff.deepLinkUrl && (
                    <a
                      href={handoff.deepLinkUrl}
                      className="min-h-[42px] px-3 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-emerald-700"
                    >
                      <Smartphone className="w-4 h-4" />
                      <span>
                        {lang === 'ar'
                          ? 'فتح تطبيق SoftPOS للسحب بـ NFC'
                          : 'Launch SoftPOS NFC Tap'}
                      </span>
                    </a>
                  )}
                  {nfcCapability.canProbeHardwareNfc && (
                    <button
                      type="button"
                      disabled={nfcProbing}
                      onClick={handleProbePhoneNfc}
                      className="min-h-[42px] px-3 rounded-xl border border-sky-300 bg-sky-50 text-[#05384C] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-sky-100 cursor-pointer disabled:opacity-60"
                    >
                      <Wifi className="w-4 h-4 text-[#0284C7]" />
                      <span>
                        {nfcProbing
                          ? lang === 'ar'
                            ? 'بانتظار لمس الكارت...'
                            : 'Tap Card Behind Phone...'
                          : lang === 'ar'
                            ? 'اختبار حساس NFC الموبايل'
                            : 'Test Phone NFC Sensor'}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={creatingGatewayLink}
                    onClick={handlePrepareGatewayCheckout}
                    className="min-h-[42px] px-3 rounded-xl border border-sky-200 bg-white text-[#0B4F6C] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-sky-50 cursor-pointer disabled:opacity-60"
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>
                      {creatingGatewayLink
                        ? lang === 'ar'
                          ? 'جاري تجهيز البوابة...'
                          : 'Preparing Gateway...'
                        : lang === 'ar'
                          ? 'توليد رابط دفع بوابة أونلاين'
                          : 'Create Online Gateway Link'}
                    </span>
                  </button>
                </div>

                {nfcStatusMsg && (
                  <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs text-[#06283D] space-y-2">
                    <div>{nfcStatusMsg}</div>
                    {gatewayCheckoutUrl && (
                      <a
                        href={gatewayCheckoutUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F479C] text-white font-bold text-xs"
                      >
                        <span>{lang === 'ar' ? 'فتح صفحة الدفع الآمنة بالفيزا' : 'Open Secure Visa Checkout'}</span>
                      </a>
                    )}
                  </div>
                )}

                <div>
                  <label className="text-xs font-semibold text-[#06283D] block mb-1">
                    {lang === 'ar'
                      ? 'رقم الموافقة المرجعي / RRN (اختياري بعد السحب)'
                      : 'Approval / RRN Reference Code (optional)'}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={32}
                    value={visaApprovalCode}
                    onChange={(e) => setVisaApprovalCode(e.target.value)}
                    placeholder="RRN / Auth Code e.g. 618492"
                    className="w-full min-h-[40px] px-3 rounded-xl border border-sky-200 bg-[#F4FAFC] text-xs font-mono-tabular text-[#06283D]"
                  />
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={async () => {
                      const cleanCode = visaApprovalCode.trim().replace(/[^\w-]/g, '').slice(0, 24);
                      const customRef = cleanCode
                        ? `VISA-NFC-${cleanCode}`
                        : `VISA-NFC-${Math.floor(100000 + Math.random() * 900000)}`;
                      const customNotes = `POS Visa (${softPosProvider})${cleanCode ? ` · Auth ${cleanCode}` : ''}`;
                      if (settlingOrder && onUpdateOrderStatus) {
                        setSubmitting(true);
                        try {
                          await onUpdateOrderStatus(settlingOrder, 'served', 'paid', {
                            paymentMethod: 'card',
                            paymentRef: customRef,
                            notes: settlingOrder.notes
                              ? `${settlingOrder.notes} | ${customNotes}`
                              : customNotes,
                          });
                          onOpenReceipt({
                            ...settlingOrder,
                            status: 'served',
                            paymentStatus: 'paid',
                            paymentMethod: 'card',
                            paymentRef: customRef,
                          });
                          setSettlingOrder(null);
                          setVisaModalOpen(false);
                        } finally {
                          setSubmitting(false);
                        }
                        return;
                      }
                      submitOrder('card', true, customRef, customNotes);
                    }}
                    className="flex-1 min-h-[46px] px-4 rounded-xl bg-gradient-to-b from-[#1D6CE0] to-[#0F479C] text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 hover:brightness-110 disabled:opacity-50 cursor-pointer shadow-md"
                  >
                    <Check className="w-4 h-4 stroke-[3]" />
                    <span>
                      {lang === 'ar'
                        ? 'تأكيد تحصيل الفيزا وطباعة الفاتورة'
                        : 'Confirm Visa Paid & Print Bill'}
                    </span>
                  </button>
                  {handoff.playStoreUrl && (
                    <a
                      href={handoff.playStoreUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[46px] px-3 rounded-xl border border-sky-200 text-xs font-bold text-[#0B4F6C] flex items-center justify-center hover:bg-sky-50 whitespace-nowrap"
                    >
                      {lang === 'ar' ? 'تثبيت SoftPOS' : 'Get SoftPOS'}
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};

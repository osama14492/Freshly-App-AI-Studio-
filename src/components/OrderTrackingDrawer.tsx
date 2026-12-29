import React, { useState } from 'react';
import {
  CheckCircle2,
  ChefHat,
  Clock,
  Coffee,
  RefreshCw,
  Search,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { CafeOrder, Language, MenuCategory, MenuItem } from '../types/cafe';
import { formatMoney } from '../utils/currency';
import { XPayPaymentCard, getXPayPendingLabel } from './XPayPaymentCard';
import { getOrderLineDisplayName } from './LocalizedHelper';

function getOrderTimestampMs(val: unknown): number {
  if (!val) return Date.now();
  if (typeof val === 'number') return val;
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isNaN(parsed) ? Date.now() : parsed;
  }
  if (typeof val === 'object' && val !== null) {
    const maybeTs = val as { toMillis?: () => number; seconds?: number };
    if (typeof maybeTs.toMillis === 'function') return maybeTs.toMillis();
    if (typeof maybeTs.seconds === 'number') return maybeTs.seconds * 1000;
  }
  return Date.now();
}

interface OrderTrackingDrawerProps {
  open: boolean;
  onClose: () => void;
  lang: Language;
  activeOrder: CafeOrder | null;
  onLookupOrder: (code: string) => Promise<void> | void;
  onRefreshOrder?: () => Promise<void> | void;
  roomLabel: string;
  items?: MenuItem[];
  categories?: MenuCategory[];
}

const COPY: Record<
  Language,
  {
    title: string;
    subtitle: string;
    placeholder: string;
    search: string;
    refresh: string;
    emptyTitle: string;
    emptyDesc: string;
    orderLabel: string;
    estWait: string;
    readyNow: string;
    completedLabel: string;
    cancelledLabel: string;
    itemsTitle: string;
    totalLabel: string;
    stepReceived: string;
    stepPreparing: string;
    stepReady: string;
    stepCompleted: string;
    takeaway: string;
    liveBadge: string;
    close: string;
  }
> = {
  en: {
    title: 'Live Order Tracking',
    subtitle: 'Follow your drink from counter to table in real time.',
    placeholder: 'Order code (e.g. ord_... or FR-1234)',
    search: 'Track',
    refresh: 'Refresh',
    emptyTitle: 'No active order on this device yet',
    emptyDesc: 'Place an order or enter your order code above to track it live.',
    orderLabel: 'Order',
    estWait: 'Est. wait',
    readyNow: 'Ready for pickup!',
    completedLabel: 'Order Completed — Enjoy!',
    cancelledLabel: 'Order Cancelled',
    itemsTitle: 'Ordered Items',
    totalLabel: 'Total',
    stepReceived: 'Received',
    stepPreparing: 'Preparing',
    stepReady: 'Ready',
    stepCompleted: 'Completed',
    takeaway: 'Takeaway',
    liveBadge: 'LIVE',
    close: 'Close',
  },
  ar: {
    title: 'تتبّع الطلب مباشرة',
    subtitle: 'تابع حالة مشروبك لحظة بلحظة من الاستلام حتى التقديم.',
    placeholder: 'أدخل رقم الطلب أو معرف التتبع',
    search: 'تتبع',
    refresh: 'تحديث',
    emptyTitle: 'لا يوجد طلب نشط على هذا الجهاز حالياً',
    emptyDesc: 'اطلب الآن أو أدخل رقم طلبك بالأعلى لمتابعة حالته مباشرة.',
    orderLabel: 'طلب',
    estWait: 'الوقت المتوقع',
    readyNow: 'طلبك جاهز الآن!',
    completedLabel: 'تم التسليم — بالعافية!',
    cancelledLabel: 'تم إلغاء الطلب',
    itemsTitle: 'الأصناف المطلوبة',
    totalLabel: 'الإجمالي',
    stepReceived: 'تم الاستلام',
    stepPreparing: 'جاري التحضير',
    stepReady: 'جاهز',
    stepCompleted: 'مكتمل',
    takeaway: 'تيك أواي',
    liveBadge: 'مباشر',
    close: 'إغلاق',
  },
  fr: {
    title: 'Suivi de Commande en Direct',
    subtitle: 'Suivez votre boisson en temps réel du bar jusqu’à vous.',
    placeholder: 'Code commande (ex. ord_... ou FR-1234)',
    search: 'Suivre',
    refresh: 'Actualiser',
    emptyTitle: 'Aucune commande active sur cet appareil',
    emptyDesc: 'Passez commande ou entrez votre code ci-dessus pour la suivre.',
    orderLabel: 'Commande',
    estWait: 'Attente est.',
    readyNow: 'Prête à récupérer !',
    completedLabel: 'Commande terminée — Bonne dégustation !',
    cancelledLabel: 'Commande annulée',
    itemsTitle: 'Articles commandés',
    totalLabel: 'Total',
    stepReceived: 'Reçue',
    stepPreparing: 'Préparation',
    stepReady: 'Prête',
    stepCompleted: 'Terminée',
    takeaway: 'À emporter',
    liveBadge: 'DIRECT',
    close: 'Fermer',
  },
  de: {
    title: 'Live-Bestellverfolgung',
    subtitle: 'Verfolge dein Getränk in Echtzeit bis zur Ausgabe.',
    placeholder: 'Bestellcode (z. B. ord_... oder FR-1234)',
    search: 'Suchen',
    refresh: 'Aktualisieren',
    emptyTitle: 'Keine aktive Bestellung auf diesem Gerät',
    emptyDesc: 'Gib oben deinen Bestellcode ein, um den Status live zu sehen.',
    orderLabel: 'Bestellung',
    estWait: 'Gesch. Zeit',
    readyNow: 'Abholbereit!',
    completedLabel: 'Abgeschlossen — Guten Genuss!',
    cancelledLabel: 'Bestellung storniert',
    itemsTitle: 'Bestellte Artikel',
    totalLabel: 'Gesamt',
    stepReceived: 'Eingegangen',
    stepPreparing: 'In Zubereitung',
    stepReady: 'Bereit',
    stepCompleted: 'Fertig',
    takeaway: 'Zum Mitnehmen',
    liveBadge: 'LIVE',
    close: 'Schließen',
  },
  ru: {
    title: 'Отслеживание заказа онлайн',
    subtitle: 'Следите за статусом напитка в реальном времени.',
    placeholder: 'Код заказа (например ord_... или FR-1234)',
    search: 'Найти',
    refresh: 'Обновить',
    emptyTitle: 'На этом устройстве нет активного заказа',
    emptyDesc: 'Сделайте заказ или введите код выше, чтобы отследить его.',
    orderLabel: 'Заказ',
    estWait: 'Ожидание',
    readyNow: 'Заказ готов!',
    completedLabel: 'Выполнен — приятного аппетита!',
    cancelledLabel: 'Заказ отменён',
    itemsTitle: 'Состав заказа',
    totalLabel: 'Итого',
    stepReceived: 'Принят',
    stepPreparing: 'Готовится',
    stepReady: 'Готов',
    stepCompleted: 'Выдан',
    takeaway: 'С собой',
    liveBadge: 'LIVE',
    close: 'Закрыть',
  },
};

function getStepIndex(status: CafeOrder['status']): number {
  switch (status) {
    case 'pending':
    case 'on_hold':
      return 0;
    case 'preparing':
      return 1;
    case 'ready':
      return 2;
    case 'served':
      return 3;
    case 'cancelled':
      return -1;
    default:
      return 0;
  }
}

export const OrderTrackingDrawer: React.FC<OrderTrackingDrawerProps> = ({
  open,
  onClose,
  lang,
  activeOrder,
  onLookupOrder,
  onRefreshOrder,
  roomLabel,
  items,
  categories,
}) => {
  const [searchCode, setSearchCode] = useState('');
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const copy = COPY[lang] || COPY.en;
  const isRtl = lang === 'ar';
  const stepIndex = activeOrder ? getStepIndex(activeOrder.status) : -1;
  const isCancelled = activeOrder?.status === 'cancelled';

  const steps = [
    { label: copy.stepReceived, Icon: Clock },
    { label: copy.stepPreparing, Icon: ChefHat },
    { label: copy.stepReady, Icon: Sparkles },
    { label: copy.stepCompleted, Icon: CheckCircle2 },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = searchCode.trim();
    if (!clean || busy) return;
    setBusy(true);
    try {
      await onLookupOrder(clean);
    } finally {
      setBusy(false);
    }
  };

  const handleRefresh = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (onRefreshOrder) {
        await onRefreshOrder();
      } else if (activeOrder) {
        await onLookupOrder(activeOrder.id);
      }
    } finally {
      setBusy(false);
    }
  };

  const estMinutes = activeOrder
    ? Math.max(3, Math.min(18, activeOrder.items.reduce((acc, it) => acc + it.qty * 2, 2)))
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#042433]/65 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={copy.title}
      dir={isRtl ? 'rtl' : 'ltr'}
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-[#05384C] text-white px-5 py-4 flex items-start justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#FCE588]">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                {copy.liveBadge}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold">{copy.title}</h2>
            <p className="text-xs text-white/80">{copy.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.close}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5 text-white" />
          </button>
        </div>

        {/* Manual Search Bar */}
        <div className="p-4 bg-[#F4FAFC] border-b border-slate-200">
          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                className={`w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 ${
                  isRtl ? 'right-3' : 'left-3'
                }`}
              />
              <input
                type="text"
                value={searchCode}
                onChange={(e) => setSearchCode(e.target.value)}
                placeholder={copy.placeholder}
                className={`w-full min-h-[42px] rounded-xl border border-slate-200 bg-white text-xs sm:text-sm text-[#05384C] focus:outline-none focus:border-[#0284C7] ${
                  isRtl ? 'pr-9 pl-3' : 'pl-9 pr-3'
                }`}
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[42px] px-4 rounded-xl bg-[#05384C] hover:bg-[#0B4F6C] text-white text-xs font-extrabold whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              {copy.search}
            </button>
          </form>
        </div>

        {/* Order Details Body */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
          {!activeOrder ? (
            <div className="py-10 text-center space-y-2.5">
              <div className="w-12 h-12 rounded-2xl bg-[#E9F7FB] text-[#05384C] flex items-center justify-center mx-auto">
                <Coffee className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-extrabold text-[#05384C]">{copy.emptyTitle}</h3>
              <p className="text-xs text-slate-500 max-w-xs mx-auto">{copy.emptyDesc}</p>
            </div>
          ) : (
            <>
              {/* Top Meta Card */}
              <div className="rounded-2xl border border-slate-200 bg-[#F4FAFC] p-4 flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-slate-500">
                    {copy.orderLabel}
                  </div>
                  <div className="text-lg font-extrabold text-[#05384C] font-mono-tabular">
                    #{activeOrder.orderNumber}
                  </div>
                  <div className="text-xs font-semibold text-slate-600">
                    {activeOrder.tableNumber && activeOrder.tableNumber.toLowerCase() !== 'takeaway'
                      ? `${roomLabel} ${activeOrder.tableNumber}`
                      : copy.takeaway}
                    {' · '}
                    <span className="font-mono-tabular">
                      {new Date(getOrderTimestampMs(activeOrder.createdAt)).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1.5">
                  {isCancelled ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-extrabold">
                      <XCircle className="w-3.5 h-3.5" />
                      {copy.cancelledLabel}
                    </span>
                  ) : activeOrder.status === 'ready' ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-extrabold">
                      <Sparkles className="w-3.5 h-3.5" />
                      {copy.readyNow}
                    </span>
                  ) : activeOrder.status === 'served' ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-extrabold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {copy.completedLabel}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-900 border border-amber-200 text-[11px] font-extrabold">
                      <Clock className="w-3.5 h-3.5" />
                      {copy.estWait}: ~{estMinutes} min
                    </span>
                  )}

                  {activeOrder.paymentMethod === 'xpay' &&
                    activeOrder.paymentStatus === 'pending_verification' && (
                      <div className="text-[11px] font-extrabold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2 py-0.5">
                        {getXPayPendingLabel(lang)}
                      </div>
                    )}

                  <button
                    type="button"
                    onClick={handleRefresh}
                    disabled={busy}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#05384C] hover:text-[#0284C7] cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
                    <span>{copy.refresh}</span>
                  </button>
                </div>
              </div>

              {activeOrder.paymentMethod === 'xpay' &&
                activeOrder.paymentStatus === 'pending_verification' && (
                  <XPayPaymentCard
                    lang={lang}
                    amount={activeOrder.totalAmount}
                    currency={activeOrder.currency}
                    orderNumber={activeOrder.orderNumber}
                    compact
                  />
                )}

              {(activeOrder.status === 'pending' || activeOrder.status === 'preparing') && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 flex items-center gap-2.5 text-xs font-bold text-emerald-950">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>
                    {lang === 'ar'
                      ? 'طلبك وصل وجاري التحضير — الوقت المتوقع 5–8 دقائق'
                      : lang === 'fr'
                        ? 'Commande reçue & en préparation — délai estimé 5–8 min'
                        : lang === 'de'
                          ? 'Bestellung eingegangen & in Zubereitung — ca. 5–8 Min.'
                          : lang === 'ru'
                            ? 'Заказ принят и готовится — примерно 5–8 минут'
                            : 'Order received & being prepared — estimated time 5–8 minutes'}
                  </span>
                </div>
              )}

              {/* 4-Step Visual Progress Tracker */}
              {!isCancelled && (
                <div className="grid grid-cols-4 gap-2 pt-1">
                  {steps.map((step, idx) => {
                    const reached = stepIndex >= idx;
                    const current = stepIndex === idx;
                    const StepIcon = step.Icon;
                    return (
                      <div key={step.label} className="flex flex-col items-center text-center gap-1.5">
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all ${
                            current
                              ? 'bg-[#05384C] border-[#FCE588] text-white shadow-md scale-105'
                              : reached
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'bg-slate-100 border-slate-200 text-slate-400'
                          }`}
                        >
                          <StepIcon className="w-4 h-4" />
                        </div>
                        <span
                          className={`text-[11px] leading-tight font-bold ${
                            reached ? 'text-[#05384C]' : 'text-slate-400'
                          }`}
                        >
                          {step.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Ordered Items Summary */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
                <h3 className="text-xs font-extrabold text-[#05384C] uppercase tracking-wider">
                  {copy.itemsTitle}
                </h3>
                <div className="divide-y divide-slate-100">
                  {activeOrder.items.map((it, idx) => (
                    <div
                      key={`${it.itemId}-${idx}`}
                      className="py-2 flex items-center justify-between gap-2 text-xs sm:text-sm"
                    >
                      <span className="font-semibold text-[#05384C]">
                        {it.qty}× {getOrderLineDisplayName(it, items, categories, lang)}
                      </span>
                      <span className="font-bold text-slate-600 tabular-nums shrink-0">
                        {formatMoney(it.unitPrice * it.qty, activeOrder.currency, lang)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between text-sm font-extrabold text-[#05384C]">
                  <span>{copy.totalLabel}</span>
                  <span className="tabular-nums">
                    {formatMoney(activeOrder.totalAmount, activeOrder.currency, lang)}
                  </span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

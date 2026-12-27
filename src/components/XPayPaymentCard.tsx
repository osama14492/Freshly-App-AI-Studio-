import React, { useState } from 'react';
import { Check, Copy, ExternalLink, ShieldCheck } from 'lucide-react';
import { Currency, Language } from '../types/cafe';
import { formatMoney } from '../utils/currency';
import { XPAY_PAYMENT_URL, XPAY_QR_IMAGE_PATH } from '../utils/paymentGateway';
import { resolveAssetUrl } from './LocalizedHelper';

interface XPayPaymentCardProps {
  lang: Language;
  amount: number;
  currency: Currency;
  orderNumber?: string;
  compact?: boolean;
}

const XPAY_COPY: Record<
  Language,
  {
    badge: string;
    title: string;
    totalLabel: string;
    payNow: string;
    copyLink: string;
    copied: string;
    note: string;
    pendingBadge: string;
  }
> = {
  en: {
    badge: 'Online Payment Gateway · XPay',
    title: 'Scan QR or tap below to pay securely via XPay',
    totalLabel: 'Exact Order Total',
    payNow: 'Pay Now via XPay',
    copyLink: 'Copy Payment Link',
    copied: 'Copied!',
    note: 'Please enter the exact order total shown above on XPay, then show/confirm your payment receipt with the cashier.',
    pendingBadge: 'Awaiting XPay Payment',
  },
  ar: {
    badge: 'بوابة الدفع الإلكتروني · XPay',
    title: 'امسح رمز QR أو اضغط بالأسفل للدفع بأمان عبر XPay',
    totalLabel: 'إجمالي الطلب المطلوب دفعه',
    payNow: 'ادفع الآن عبر XPay',
    copyLink: 'نسخ رابط الدفع',
    copied: 'تم النسخ!',
    note: 'يرجى إدخال نفس إجمالي الطلب الموضح أعلاه في صفحة XPay، ثم إظهار إيصال الدفع للكاشير للتأكيد.',
    pendingBadge: 'بانتظار تأكيد الدفع عبر XPay',
  },
  fr: {
    badge: 'Paiement en ligne · XPay',
    title: 'Scannez le QR ou appuyez ci-dessous pour payer via XPay',
    totalLabel: 'Montant exact de la commande',
    payNow: 'Payer via XPay',
    copyLink: 'Copier le lien',
    copied: 'Copié !',
    note: 'Veuillez saisir le montant exact indiqué ci-dessus sur XPay, puis confirmer le reçu avec le caissier.',
    pendingBadge: 'En attente de paiement XPay',
  },
  de: {
    badge: 'Online-Zahlung · XPay',
    title: 'QR-Code scannen oder unten tippen, um sicher über XPay zu zahlen',
    totalLabel: 'Exakter Bestellbetrag',
    payNow: 'Jetzt über XPay zahlen',
    copyLink: 'Zahlungslink kopieren',
    copied: 'Kopiert!',
    note: 'Bitte gib den oben angezeigten genauen Betrag bei XPay ein und zeige die Bestätigung an der Kasse.',
    pendingBadge: 'Warten auf XPay-Zahlung',
  },
  ru: {
    badge: 'Онлайн-оплата · XPay',
    title: 'Отсканируйте QR или нажмите ниже для оплаты через XPay',
    totalLabel: 'Точная сумма заказа',
    payNow: 'Оплатить через XPay',
    copyLink: 'Скопировать ссылку',
    copied: 'Скопировано!',
    note: 'Введите точную сумму заказа выше в XPay и покажите подтверждение оплаты кассиру.',
    pendingBadge: 'Ожидается подтверждение XPay',
  },
};

export function getXPayPendingLabel(lang: Language): string {
  return (XPAY_COPY[lang] || XPAY_COPY.en).pendingBadge;
}

export const XPayPaymentCard: React.FC<XPayPaymentCardProps> = ({
  lang,
  amount,
  currency,
  orderNumber,
  compact = false,
}) => {
  const [copied, setCopied] = useState(false);
  const copy = XPAY_COPY[lang] || XPAY_COPY.en;
  const isRtl = lang === 'ar';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(XPAY_PAYMENT_URL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = XPAY_PAYMENT_URL;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      } catch {
        // Ignore clipboard failure
      }
    }
  };

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className={`rounded-2xl border-2 border-[#D4AF37]/70 bg-white overflow-hidden shadow-sm ${
        compact ? 'p-3 space-y-3' : 'p-4 space-y-3.5'
      }`}
    >
      {/* Top Teal Brand Header */}
      <div className="rounded-xl bg-[#05384C] text-white px-3.5 py-2.5 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#FCE588]">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{copy.badge}</span>
          </div>
          {orderNumber && (
            <div className="text-[11px] text-white/80 font-mono-tabular mt-0.5">
              #{orderNumber}
            </div>
          )}
        </div>
        <div className="text-end shrink-0">
          <div className="text-[10px] font-semibold text-white/75">{copy.totalLabel}</div>
          <div className="text-base sm:text-lg font-extrabold text-[#FCE588] tabular-nums leading-tight">
            {formatMoney(amount, currency, lang)}
          </div>
        </div>
      </div>

      {/* Crisp QR Image Frame */}
      <div className="flex flex-col items-center gap-2">
        <p className="text-xs font-bold text-[#05384C] text-center leading-snug">
          {copy.title}
        </p>
        <div
          className={`w-full rounded-2xl border border-slate-200 bg-[#F8FCFE] p-2.5 flex items-center justify-center ${
            compact ? 'max-w-[210px]' : 'max-w-[240px]'
          }`}
        >
          <img
            src={resolveAssetUrl(XPAY_QR_IMAGE_PATH)}
            alt="XPay QR Code"
            className="w-full h-auto max-h-[290px] object-contain rounded-xl"
            loading="eager"
          />
        </div>
      </div>

      {/* Primary + Secondary Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <a
          href={XPAY_PAYMENT_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-[44px] px-4 rounded-xl bg-[#05384C] hover:bg-[#0B4F6C] text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-colors shadow-xs"
        >
          <ExternalLink className="w-4 h-4 text-[#FCE588] shrink-0" />
          <span>{copy.payNow}</span>
        </a>
        <button
          type="button"
          onClick={handleCopy}
          className={`min-h-[44px] px-4 rounded-xl border text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
            copied
              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
              : 'bg-[#F4FAFC] border-slate-300 text-[#05384C] hover:bg-sky-50'
          }`}
        >
          {copied ? <Check className="w-4 h-4 shrink-0" /> : <Copy className="w-4 h-4 shrink-0" />}
          <span>{copied ? copy.copied : copy.copyLink}</span>
        </button>
      </div>

      {/* Reminder Note */}
      <p className="text-[11px] leading-relaxed text-slate-600 bg-amber-50/80 border border-amber-200 rounded-xl px-3 py-2 text-center font-medium">
        {copy.note}
      </p>
    </div>
  );
};

import React, { useState } from 'react';
import { Check, Clock, Copy, ExternalLink, Info, ShieldCheck } from 'lucide-react';
import { Currency, Language } from '../types/cafe';
import { TRANSLATIONS } from '../i18n/translations';
import { formatMoney } from '../utils/currency';
import { FRESHLY_PAY_QR_PATH, XPAY_PAYMENT_URL } from '../utils/paymentGateway';

interface XPayPaymentCardProps {
  totalAmount: number;
  currency: Currency;
  lang: Language;
  orderNumber?: string;
  showAwaitingBadge?: boolean;
  compact?: boolean;
}

export const XPayPaymentCard: React.FC<XPayPaymentCardProps> = ({
  totalAmount,
  currency,
  lang,
  orderNumber,
  showAwaitingBadge = false,
  compact = false,
}) => {
  const t = TRANSLATIONS[lang];
  const isRtl = lang === 'ar';
  const [copied, setCopied] = useState(false);

  const handleCopyLink = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(XPAY_PAYMENT_URL);
      } else {
        throw new Error('clipboard_unavailable');
      }
    } catch {
      try {
        const input = document.createElement('textarea');
        input.value = XPAY_PAYMENT_URL;
        input.setAttribute('readonly', '');
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
      } catch {
        // Ignore fallback denial
      }
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="rounded-2xl border-2 border-[#D49B2A]/60 bg-gradient-to-b from-[#05384C] via-[#063E54] to-[#042A3A] text-white overflow-hidden shadow-lg"
    >
      {/* Header with exact total due */}
      <div className="px-4 py-3.5 border-b border-white/15 flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#FCE588]">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>{t.xpayTitle}</span>
          </div>
          {orderNumber && (
            <div className="text-[11px] text-sky-100/80 font-mono-tabular">#{orderNumber}</div>
          )}
        </div>
        <div className="text-end">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-sky-100/80">
            {t.xpayAmountDue}
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-[#FCE588] tabular-nums leading-tight">
            {formatMoney(totalAmount, currency, lang)}
          </div>
        </div>
      </div>

      {/* Optional Pending Verification Banner inside Tracking */}
      {showAwaitingBadge && (
        <div className="px-4 py-2 bg-[#D49B2A]/20 border-b border-[#D49B2A]/40 flex items-center gap-2 text-xs font-bold text-[#FCE588]">
          <Clock className="w-4 h-4 shrink-0 animate-pulse" />
          <span>{t.xpayAwaitingBadge}</span>
        </div>
      )}

      <div className={compact ? 'p-3.5 space-y-3' : 'p-4 space-y-3.5'}>
        {/* Rounded QR Code Card */}
        <div className="bg-white rounded-2xl p-2.5 sm:p-3 border border-[#D49B2A]/40 shadow-inner flex flex-col items-center">
          <div
            className={`w-full flex items-center justify-center overflow-hidden rounded-xl bg-white ${
              compact ? 'max-w-[230px]' : 'max-w-[270px]'
            }`}
          >
            <img
              src={FRESHLY_PAY_QR_PATH}
              alt="FRESHLY Pay QR Code (XPay)"
              className="w-full h-auto max-h-[340px] object-contain block"
              loading="eager"
            />
          </div>
          <p className="mt-2 text-[11px] font-semibold text-[#05384C] text-center">
            {t.xpayScanHint}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <a
            href={XPAY_PAYMENT_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[46px] px-4 rounded-xl bg-gradient-to-b from-[#FCE588] to-[#D49B2A] text-[#05384C] text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-md hover:brightness-105 active:scale-[0.99] transition-all"
          >
            <span>{t.xpayPayNow}</span>
            <ExternalLink className="w-4 h-4 shrink-0" />
          </a>
          <button
            type="button"
            onClick={handleCopyLink}
            className="min-h-[46px] px-4 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-[#FCE588] shrink-0" />
                <span className="text-[#FCE588]">{t.xpayCopied}</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-sky-100 shrink-0" />
                <span>{t.xpayCopyLink}</span>
              </>
            )}
          </button>
        </div>

        {/* Cashier Confirmation Note */}
        <div className="rounded-xl bg-white/10 border border-white/15 px-3 py-2.5 flex items-start gap-2 text-[11px] text-sky-50/95 leading-relaxed">
          <Info className="w-4 h-4 text-[#FCE588] shrink-0 mt-0.5" />
          <span>{t.xpayHelperNote}</span>
        </div>
      </div>
    </div>
  );
};

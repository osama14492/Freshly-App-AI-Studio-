import React, { useState } from 'react';
import { Check, Copy, Download, ExternalLink, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { Language } from '../types/cafe';
import { TRANSLATIONS } from '../i18n/translations';
import { AppThemePreset } from '../constants/themes';
import {
  ANDROID_APK_RELEASES_URL,
  getCustomerShareUrl,
  isCapacitorNative,
} from '../utils/capacitorBridge';

interface PWAInstallButtonProps {
  lang: Language;
  variant?: 'header' | 'hero';
  theme?: AppThemePreset;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  lang,
  variant = 'header',
  theme,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const t = TRANSLATIONS[lang];

  if (isInstalled || isCapacitorNative()) return null;

  const isAr = lang === 'ar';
  const shareUrl =
    typeof window !== 'undefined' &&
    /^https?:\/\//i.test(window.location.origin) &&
    !window.location.origin.includes('localhost')
      ? `${window.location.origin}${import.meta.env.BASE_URL && import.meta.env.BASE_URL !== '/' ? import.meta.env.BASE_URL : '/'}`
      : getCustomerShareUrl();

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuideModal(true);
  };

  const handleCopyShareLink = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const btnClass =
    variant === 'hero'
      ? `min-h-[38px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border shadow-sm hover:brightness-105 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
          theme
            ? `${theme.pillActiveGradientClass} ${theme.pillActiveTextClass} border-white/60`
            : 'bg-gradient-to-b from-[#FCE588] to-[#D49B2A] text-[#05384C] border-white/60'
        }`
      : `flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold hover:brightness-105 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
          theme
            ? `${theme.pillActiveGradientClass} ${theme.pillActiveTextClass}`
            : 'bg-gradient-to-b from-[#FCE588] to-[#D49B2A] text-[#05384C]'
        }`;

  return (
    <>
      <button type="button" onClick={handleClick} className={btnClass}>
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{t.installApp}</span>
      </button>

      {showGuideModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-sky-100 text-start space-y-4 my-auto"
            dir={isAr ? 'rtl' : 'ltr'}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-[#0284C7]" />
                <h3 className="text-base font-bold text-[#06283D]">
                  {isIOS
                    ? isAr
                      ? 'تثبيت تطبيق LCJ DRINKS على iPhone / iPad'
                      : 'Install LCJ DRINKS on iPhone / iPad'
                    : isAr
                      ? 'تحميل وتثبيت تطبيق LCJ DRINKS على الهاتف'
                      : 'Install or Download LCJ DRINKS App'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label={t.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="rounded-2xl bg-[#F4FAFC] border border-sky-100 p-4 text-sm text-slate-700 leading-relaxed space-y-2">
                <p className="font-bold text-[#06283D]">
                  {isAr ? 'خطوات التثبيت السريع على الآيفون:' : 'Quick iPhone Install Steps:'}
                </p>
                <ol className="list-decimal ps-5 space-y-1.5 text-xs sm:text-sm">
                  <li>
                    {isAr
                      ? 'افتح هذا الرابط في متصفح Safari (إذا كنت داخل واتساب اضغط أيقونة البوصلة أسفل الشاشة).'
                      : 'Open this link in Safari (if inside WhatsApp, tap the Safari icon first).'}
                  </li>
                  <li>
                    {isAr ? (
                      <>
                        اضغط على زر <strong>المشاركة (Share)</strong> أسفل المتصفح.
                      </>
                    ) : (
                      <>
                        Tap the <strong>Share</strong> icon in Safari toolbar.
                      </>
                    )}
                  </li>
                  <li>
                    {isAr ? (
                      <>
                        اختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong> ثم اضغط <strong>إضافة</strong>.
                      </>
                    ) : (
                      <>
                        Scroll down and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
                      </>
                    )}
                  </li>
                </ol>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="rounded-2xl bg-[#F4FAFC] border border-sky-100 p-4 text-xs sm:text-sm text-slate-700 leading-relaxed space-y-2">
                  <p className="font-bold text-[#06283D]">
                    {isAr
                      ? '1) التثبيت الفوري كتطبيق على الهاتف (بدون ملفات):'
                      : '1) Instant Phone App Install (Chrome / Edge):'}
                  </p>
                  <ol className="list-decimal ps-5 space-y-1">
                    <li>
                      {isAr
                        ? 'إذا فتحت الرابط من واتساب أو كاميرا الهاتف، اختر "الفتح في Chrome".'
                        : 'If opened inside WhatsApp or QR scanner, choose "Open in Chrome".'}
                    </li>
                    <li>
                      {isAr ? (
                        <>
                          اضغط قائمة النقاط الثلاث <strong>(⋮)</strong> أعلى المتصفح واختر <strong>تثبيت التطبيق (Install app)</strong> أو <strong>إضافة إلى الشاشة الرئيسية</strong>.
                        </>
                      ) : (
                        <>
                          Tap the browser menu <strong>(⋮)</strong> and choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                        </>
                      )}
                    </li>
                  </ol>
                </div>

                <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-4 space-y-2.5">
                  <div className="text-xs font-bold text-emerald-900">
                    {isAr
                      ? '2) تحميل ملف أندرويد APK مباشرة:'
                      : '2) Direct Android APK Download:'}
                  </div>
                  <p className="text-[11px] text-emerald-800 leading-relaxed">
                    {isAr
                      ? 'يعمل بنفس المنيو والأسعار والطلبات المباشرة المرتبطة بقاعدة البيانات.'
                      : 'Connects live to the same menu, prices, and kitchen order system.'}
                  </p>
                  <a
                    href={ANDROID_APK_RELEASES_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[40px] px-4 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-2 hover:bg-emerald-700 transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>{isAr ? 'تنزيل أحدث ملف APK للأندرويد' : 'Download Latest Android APK'}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="flex-1 min-h-[42px] px-3 rounded-xl border border-sky-200 bg-[#F4FAFC] text-[#0B4F6C] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-sky-100 cursor-pointer"
              >
                {copiedLink ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                <span>
                  {copiedLink
                    ? isAr
                      ? 'تم نسخ رابط التطبيق!'
                      : 'App Link Copied!'
                    : isAr
                      ? 'نسخ رابط التطبيق'
                      : 'Copy App Link'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="min-h-[42px] px-5 rounded-xl bg-[#0B4F6C] text-white text-xs font-bold hover:bg-[#06283D] transition-colors cursor-pointer"
              >
                {t.close}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC<{
  lang: Language;
  lanConnected?: boolean;
  networkMode?: 'hybrid' | 'lan' | 'cloud';
  pendingSyncCount?: number;
}> = ({ lang, lanConnected = false, networkMode = 'hybrid', pendingSyncCount = 0 }) => {
  const isOnline = useOnlineStatus();
  const t = TRANSLATIONS[lang];

  if (isOnline && networkMode !== 'lan' && pendingSyncCount === 0) return null;

  if (networkMode === 'lan' || (!isOnline && lanConnected)) {
    return (
      <div className="no-print fixed bottom-20 left-4 right-4 md:left-auto md:right-6 md:bottom-6 z-50 flex items-center gap-2 rounded-xl bg-[#0B4F6C] border border-sky-400/40 px-4 py-2.5 text-xs font-medium text-white shadow-lg">
        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
        <span>{t.lanConnectedBanner}</span>
        {pendingSyncCount > 0 && (
          <span className="px-2 py-0.5 rounded-full bg-amber-400 text-[#05384C] font-bold tabular-nums">
            +{pendingSyncCount}
          </span>
        )}
      </div>
    );
  }

  if (!isOnline) {
    return (
      <div className="no-print fixed bottom-20 left-4 right-4 md:left-auto md:right-6 md:bottom-6 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-medium text-white shadow-lg">
        <WifiOff className="w-4 h-4 shrink-0" />
        <span>{t.offlineBanner}</span>
        {pendingSyncCount > 0 && (
          <span className="px-2 py-0.5 rounded-full bg-white text-amber-800 font-bold tabular-nums">
            +{pendingSyncCount}
          </span>
        )}
      </div>
    );
  }

  return null;
};

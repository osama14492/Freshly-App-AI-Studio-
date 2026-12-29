import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowLeft, ArrowRight, CheckCircle2, Download, Share2, ShieldCheck, Smartphone } from 'lucide-react';
import './index.css';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

function AdminAppLauncher() {
  const [lang, setLang] = useState<'ar' | 'en'>(() => {
    try {
      const saved = window.localStorage.getItem('bluewave_lang');
      return saved === 'en' ? 'en' : 'ar';
    } catch {
      return 'ar';
    }
  });
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  const isAr = lang === 'ar';

  useEffect(() => {
    document.documentElement.dir = isAr ? 'rtl' : 'ltr';
    document.documentElement.lang = isAr ? 'ar' : 'en';
  }, [isAr]);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(standalone);
    setIsIOS(/iphone|ipad|ipod/.test(window.navigator.userAgent.toLowerCase()));

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
    }
  };

  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;

  return (
    <div className="min-h-screen bg-[#042433] text-white flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-3xl bg-[#063247] border border-[#D49B2A]/45 p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#F7D774]">
            <ShieldCheck className="w-4 h-4" />
            <span>{isAr ? 'تطبيق الإدارة المستقل' : 'Standalone Admin App'}</span>
          </div>
          <button
            type="button"
            onClick={() => setLang(isAr ? 'en' : 'ar')}
            className="min-h-[34px] px-3 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer transition-colors"
          >
            {isAr ? 'EN' : 'عربي'}
          </button>
        </div>

        <div className="flex flex-col items-center text-center space-y-3">
          <img
            src="/icons/admin-180x180.png?v=lcj2"
            alt="LCJ DRINKS Admin"
            width={92}
            height={92}
            className="rounded-2xl shadow-lg border border-[#F7D774]/40 bg-white p-1"
          />
          <div>
            <h1 className="font-outfit text-2xl sm:text-3xl font-extrabold tracking-wide text-[#F7D774]">LCJ DRINKS</h1>
            <p className="text-[10px] font-bold tracking-[0.1em] uppercase text-[#FCE588] mt-0.5">
              PREMIUM BEVERAGES &amp; REFRESHMENT CO.
            </p>
            <p className="text-sm font-bold tracking-wider text-white/95 mt-1">
              LCJ DRINKS Admin
            </p>
            <p className="text-xs text-sky-100/80 mt-2 leading-relaxed max-w-xs mx-auto">
              {isAr
                ? 'لوحة تشغيل وإدارة الطلبات ونقطة البيع والمنيو والمخزون والتقارير — منفصلة تماماً عن تطبيق العملاء.'
                : 'Operations console for live orders, POS cashier, menu editor, inventory, and analytics — completely separate from the customer app.'}
            </p>
          </div>
        </div>

        <a
          href="/admin"
          className="w-full min-h-[50px] px-5 rounded-xl bg-gradient-to-b from-[#FCE588] to-[#D49B2A] text-[#042433] text-sm font-bold flex items-center justify-center gap-2 shadow-lg hover:brightness-105 transition-all"
        >
          <span>{isAr ? 'فتح لوحة الإدارة الآن' : 'Open Admin Console'}</span>
          <ArrowIcon className="w-4 h-4" />
        </a>

        {isInstalled ? (
          <div className="rounded-2xl bg-emerald-950/60 border border-emerald-400/30 p-3.5 flex items-center gap-2.5 text-xs text-emerald-100">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              {isAr
                ? 'التطبيق مثبّت بالفعل على الشاشة الرئيسية كـ LCJ DRINKS Admin.'
                : 'Already installed on your home screen as LCJ DRINKS Admin.'}
            </span>
          </div>
        ) : deferredPrompt ? (
          <button
            type="button"
            onClick={handleInstall}
            className="w-full min-h-[46px] px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Download className="w-4 h-4 text-[#F7D774]" />
            <span>{isAr ? 'تثبيت LCJ DRINKS Admin على الجهاز' : 'Install LCJ DRINKS Admin'}</span>
          </button>
        ) : (
          <div className="rounded-2xl bg-[#042433]/80 border border-white/10 p-4 space-y-2.5 text-start">
            <div className="flex items-center gap-2 text-xs font-bold text-[#F7D774]">
              <Smartphone className="w-4 h-4 shrink-0" />
              <span>
                {isIOS
                  ? isAr
                    ? 'تثبيت أيقونة LCJ DRINKS Admin على iPhone'
                    : 'Add LCJ DRINKS Admin to iPhone Home Screen'
                  : isAr
                    ? 'تثبيت تطبيق الإدارة على الشاشة الرئيسية'
                    : 'Install Admin App on Home Screen'}
              </span>
            </div>
            <ol className="list-decimal ps-5 space-y-1.5 text-xs text-sky-100/90 leading-relaxed">
              <li>
                {isIOS
                  ? isAr
                    ? 'ابقَ في هذه الصفحة داخل Safari (بدون إعادة توجيه) حتى يقرأ المتصفح بيانات LCJ DRINKS Admin.'
                    : 'Stay on this page in Safari so iOS loads the LCJ DRINKS Admin title and icon.'
                  : isAr
                    ? 'افتح قائمة المتصفح (⋮) ثم اختر "تثبيت التطبيق" أو "إضافة إلى الشاشة الرئيسية".'
                    : 'Open the browser menu (⋮) and choose "Install app" or "Add to Home screen".'}
              </li>
              {isIOS && (
                <li className="flex items-center gap-1.5 flex-wrap">
                  <span>
                    {isAr ? 'اضغط زر المشاركة' : 'Tap the Share button'}
                  </span>
                  <Share2 className="w-3.5 h-3.5 text-[#F7D774]" />
                  <span>
                    {isAr ? 'أسفل Safari.' : 'at the bottom of Safari.'}
                  </span>
                </li>
              )}
              {isIOS && (
                <li>
                  {isAr
                    ? 'اختر "إضافة إلى الشاشة الرئيسية" ثم اضغط "إضافة".'
                    : 'Scroll down, tap "Add to Home Screen", then tap "Add".'}
                </li>
              )}
            </ol>
          </div>
        )}
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<AdminAppLauncher />);

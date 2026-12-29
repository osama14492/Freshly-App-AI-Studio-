import React, { useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Language } from '../types/cafe';
import {
  MarqueeBannerItem,
  MenuExperienceConfig,
  getLocalizedText,
} from '../utils/menuExperienceConfig';
import { resolveAssetUrl } from './LocalizedHelper';

interface MenuBannerAndTickerProps {
  config: MenuExperienceConfig;
  lang: Language;
  onBannerClick: (banner: MarqueeBannerItem) => void;
}

export const MenuBannerAndTicker: React.FC<MenuBannerAndTickerProps> = ({
  config,
  lang,
  onBannerClick,
}) => {
  const [tickerPaused, setTickerPaused] = useState(false);
  const [bannerPaused, setBannerPaused] = useState(false);

  const isRtl = lang === 'ar';
  const flow = isRtl ? 'rtl' : 'ltr';

  const activeBanners = useMemo(
    () =>
      config.banners
        .filter((b) => b.isActive && b.imageUrl.trim())
        .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999)),
    [config.banners]
  );

  const tickerMessages = useMemo(
    () =>
      config.ticker.messages
        .map((m) => getLocalizedText(m, lang))
        .filter((s) => s.length > 0),
    [config.ticker.messages, lang]
  );

  // Repeat short lists so the marquee track is always wide enough for a seamless infinite loop
  const tickerHalf = useMemo(() => {
    if (tickerMessages.length === 0) return [];
    const base = [...tickerMessages];
    while (base.length < 4) {
      base.push(...tickerMessages);
    }
    return base;
  }, [tickerMessages]);

  const bannerHalf = useMemo(() => {
    if (activeBanners.length === 0) return [];
    const base = [...activeBanners];
    while (base.length < 4) {
      base.push(...activeBanners);
    }
    return base;
  }, [activeBanners]);

  const showTicker = config.ticker.enabled && tickerHalf.length > 0;
  const showBanners = config.bannersEnabled && bannerHalf.length > 0;

  if (!showTicker && !showBanners) return null;

  return (
    <div className="space-y-2.5">
      {/* Compact Editable Announcement Ticker Bar (~32px) */}
      {showTicker && (
        <div
          className="freshly-marquee-viewport rounded-xl h-8 flex items-center border border-white/15 shadow-xs select-none"
          style={{
            backgroundColor: config.ticker.bgColor || '#05384C',
            color: config.ticker.textColor || '#FFFFFF',
          }}
          role="region"
          aria-label={lang === 'ar' ? 'إعلانات LCJ DRINKS' : 'LCJ DRINKS Announcements'}
          onMouseEnter={() => setTickerPaused(true)}
          onMouseLeave={() => setTickerPaused(false)}
          onTouchStart={() => setTickerPaused(true)}
          onTouchEnd={() => setTickerPaused(false)}
          onTouchCancel={() => setTickerPaused(false)}
        >
          <div
            className="freshly-marquee-track items-center"
            data-flow={flow}
            data-paused={tickerPaused ? 'true' : 'false'}
            style={{
              animationDuration: `${Math.max(10, Math.min(90, config.ticker.scrollSpeedSeconds || 28))}s`,
            }}
          >
            {[0, 1].map((dupIdx) => (
              <div
                key={`ticker-dup-${dupIdx}`}
                aria-hidden={dupIdx === 1}
                className="flex items-center shrink-0"
              >
                {tickerHalf.map((msg, idx) => (
                  <span
                    key={`t-${dupIdx}-${idx}`}
                    dir={isRtl ? 'rtl' : 'ltr'}
                    className="inline-flex items-center gap-2 px-5 text-xs font-semibold tracking-wide whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#FCE588] shrink-0" />
                    <span>{msg}</span>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Uniform-Size Auto-Scrolling Image Ad Banner Strip */}
      {showBanners && (
        <div
          className="freshly-marquee-viewport rounded-xl select-none"
          role="region"
          aria-label={lang === 'ar' ? 'عروض وبانرات LCJ DRINKS' : 'LCJ DRINKS Featured Banners'}
          onMouseEnter={() => setBannerPaused(true)}
          onMouseLeave={() => setBannerPaused(false)}
          onTouchStart={() => setBannerPaused(true)}
          onTouchEnd={() => setBannerPaused(false)}
          onTouchCancel={() => setBannerPaused(false)}
        >
          <div
            className="freshly-marquee-track"
            data-flow={flow}
            data-paused={bannerPaused ? 'true' : 'false'}
            style={{
              animationDuration: `${Math.max(12, Math.min(90, config.bannerScrollSpeedSeconds || 34))}s`,
            }}
          >
            {[0, 1].map((dupIdx) => (
              <div
                key={`banner-dup-${dupIdx}`}
                aria-hidden={dupIdx === 1}
                className="flex items-stretch shrink-0 gap-2.5 pr-2.5"
              >
                {bannerHalf.map((banner, idx) => {
                  const title = getLocalizedText(banner.title, lang, 'LCJ DRINKS');
                  const isClickable =
                    banner.linkType !== 'none' && Boolean(banner.linkTarget.trim());
                  return (
                    <button
                      key={`b-${dupIdx}-${banner.id}-${idx}`}
                      type="button"
                      tabIndex={dupIdx === 1 ? -1 : 0}
                      onClick={() => onBannerClick(banner)}
                      dir={isRtl ? 'rtl' : 'ltr'}
                      className={`group relative overflow-hidden rounded-xl border border-slate-200/80 bg-[#05384C] shrink-0 aspect-[16/7] w-[268px] sm:w-[330px] md:w-[380px] text-start shadow-xs focus:outline-none focus:ring-2 focus:ring-[#0EA5E9] ${
                        isClickable ? 'cursor-pointer' : 'cursor-default'
                      }`}
                    >
                      <img
                        src={resolveAssetUrl(banner.imageUrl)}
                        alt={title}
                        loading="eager"
                        decoding="async"
                        className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                      />
                      <div
                        className="absolute inset-0"
                        style={{
                          background:
                            'linear-gradient(180deg, rgba(5,56,76,0.06) 20%, rgba(5,56,76,0.86) 100%)',
                        }}
                      />
                      <div className="relative z-10 h-full w-full p-3 flex flex-col justify-end">
                        <span className="text-[11px] sm:text-xs font-extrabold text-white leading-snug line-clamp-2 drop-shadow-sm">
                          {title}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

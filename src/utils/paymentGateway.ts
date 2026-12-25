import { NfcSoftPosProvider, PaymentGatewayProvider } from '../types/cafe';

export const XPAY_PAYMENT_URL = "https://checkout.xpay.app/p/plink_live_1jAbHT8UFlkk3Wmf0u8XNF";

export const FRESHLY_PAY_QR_PATH = "/freshly-images/freshly-pay-qr.png";

export interface GatewayRuntimeStatus {
  ok: boolean;
  provider: string;
  checkoutReady: boolean;
  providersStatus: Record<string, boolean>;
}

export interface NfcHardwareCapability {
  isAndroid: boolean;
  hasWebNfc: boolean;
  isSecureContext: boolean;
  canProbeHardwareNfc: boolean;
}

export function detectNfcCapability(): NfcHardwareCapability {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      isAndroid: false,
      hasWebNfc: false,
      isSecureContext: false,
      canProbeHardwareNfc: false,
    };
  }
  const ua = navigator.userAgent.toLowerCase();
  const isAndroid = ua.includes('android');
  const hasWebNfc = 'NDEFReader' in window;
  const isSecureContext = Boolean(window.isSecureContext);
  return {
    isAndroid,
    hasWebNfc,
    isSecureContext,
    canProbeHardwareNfc: hasWebNfc && isSecureContext,
  };
}

export interface SoftPosHandoffInfo {
  provider: NfcSoftPosProvider;
  labelAr: string;
  labelEn: string;
  packageId: string;
  deepLinkUrl: string;
  playStoreUrl: string;
}

export function buildSoftPosHandoff(params: {
  provider: NfcSoftPosProvider;
  amount: number;
  currency: string;
  orderNumber: string;
}): SoftPosHandoffInfo {
  const { provider, amount, currency, orderNumber } = params;
  const amt = Math.max(0, Number(amount) || 0).toFixed(2);
  const ref = encodeURIComponent(orderNumber || `FR-${Date.now()}`);

  switch (provider) {
    case 'paymob_tap':
      return {
        provider,
        labelAr: 'Paymob Tap (استقبال فيزا باللمس NFC على الموبايل)',
        labelEn: 'Paymob Tap (SoftPOS Tap on Phone)',
        packageId: 'com.paymob.softpos',
        deepLinkUrl: `intent://pay?amount=${encodeURIComponent(amt)}&currency=${encodeURIComponent(currency)}&orderRef=${ref}#Intent;scheme=paymob;package=com.paymob.softpos;end`,
        playStoreUrl: 'https://play.google.com/store/apps/details?id=com.paymob.softpos',
      };
    case 'geidea_softpos':
      return {
        provider,
        labelAr: 'Geidea SoftPOS (جيديا للدفع باللمس على الأندرويد)',
        labelEn: 'Geidea SoftPOS (Android Tap on Phone)',
        packageId: 'net.geidea.softpos',
        deepLinkUrl: `intent://transaction?amount=${encodeURIComponent(amt)}&currency=${encodeURIComponent(currency)}&reference=${ref}#Intent;scheme=geidea;package=net.geidea.softpos;end`,
        playStoreUrl: 'https://play.google.com/store/search?q=Geidea%20SoftPOS&c=apps',
      };
    case 'nearpay':
      return {
        provider,
        labelAr: 'NearPay SoftPOS (نيرباي NFC Tap-to-Pay)',
        labelEn: 'NearPay SoftPOS (NFC Tap-to-Pay)',
        packageId: 'io.nearpay.softpos',
        deepLinkUrl: `intent://purchase?amount=${encodeURIComponent(amt)}&currency=${encodeURIComponent(currency)}&reference=${ref}#Intent;scheme=nearpay;package=io.nearpay.softpos;end`,
        playStoreUrl: 'https://play.google.com/store/search?q=NearPay%20SoftPOS&c=apps',
      };
    default:
      return {
        provider: 'manual_pos',
        labelAr: 'تأكيد يدوي بعد السحب على ماكينة / تطبيق SoftPOS',
        labelEn: 'Confirm SoftPOS / Card Terminal Approval',
        packageId: '',
        deepLinkUrl: '',
        playStoreUrl: '',
      };
  }
}

export async function fetchGatewayRuntimeStatus(): Promise<GatewayRuntimeStatus | null> {
  try {
    const resp = await fetch('/api/payments/gateway-status', {
      method: 'GET',
      cache: 'no-store',
    });
    if (!resp.ok) return null;
    return (await resp.json()) as GatewayRuntimeStatus;
  } catch {
    return null;
  }
}

export async function requestVisaCheckoutSession(params: {
  orderId: string;
  orderNumber: string;
  amount: number;
  currency: string;
  customerName: string;
  tableNumber: string;
  preferredProvider?: PaymentGatewayProvider;
}): Promise<{
  ok: boolean;
  mode: 'live_checkout' | 'pending_gateway_keys';
  provider: string;
  checkoutUrl: string | null;
  paymentRef: string;
} | null> {
  try {
    const returnUrl = typeof window !== 'undefined' ? window.location.href.split('#')[0] : '';
    const resp = await fetch('/api/payments/create-checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...params,
        returnUrl,
      }),
    });
    if (!resp.ok) return null;
    return (await resp.json()) as {
      ok: boolean;
      mode: 'live_checkout' | 'pending_gateway_keys';
      provider: string;
      checkoutUrl: string | null;
      paymentRef: string;
    };
  } catch {
    return null;
  }
}

export interface WebNfcProbeResult {
  ok: boolean;
  serialNumber?: string;
  recordsCount?: number;
  errorType?: 'unsupported' | 'permission_denied' | 'timeout' | 'aborted' | 'hardware_off';
}

interface NdefReaderLike {
  scan: (options?: { signal?: AbortSignal }) => Promise<void>;
  addEventListener: (
    event: 'reading' | 'readingerror',
    cb: (evt: { serialNumber?: string; message?: { records?: unknown[] } }) => void
  ) => void;
}

export async function probeWebNfcTap(timeoutMs = 15000): Promise<WebNfcProbeResult> {
  if (typeof window === 'undefined' || !('NDEFReader' in window)) {
    return { ok: false, errorType: 'unsupported' };
  }
  const NdefCtor = (window as unknown as { NDEFReader: new () => NdefReaderLike }).NDEFReader;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  return new Promise<WebNfcProbeResult>((resolve) => {
    let settled = false;
    const finish = (res: WebNfcProbeResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        controller.abort();
      } catch {
        // Ignore
      }
      resolve(res);
    };

    try {
      const reader = new NdefCtor();
      reader.addEventListener('reading', (evt) => {
        finish({
          ok: true,
          serialNumber: evt.serialNumber || '',
          recordsCount: evt.message?.records?.length || 0,
        });
      });
      reader.addEventListener('readingerror', () => {
        // An EMV payment card triggers NFC field / readingerror when Chrome tries NDEF on ISO-DEP EMV card!
        // That itself confirms the phone's NFC antenna detected a contactless card tap!
        finish({
          ok: true,
          serialNumber: 'CONTACTLESS-CARD-DETECTED',
          recordsCount: 0,
        });
      });
      reader.scan({ signal: controller.signal }).catch((err: unknown) => {
        const name = err instanceof Error ? err.name : '';
        if (name === 'AbortError') {
          finish({ ok: false, errorType: 'timeout' });
        } else if (name === 'NotAllowedError') {
          finish({ ok: false, errorType: 'permission_denied' });
        } else {
          finish({ ok: false, errorType: 'hardware_off' });
        }
      });
    } catch {
      finish({ ok: false, errorType: 'unsupported' });
    }
  });
}

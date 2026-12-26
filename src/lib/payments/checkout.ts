export type RazorpayCheckoutResponse = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

export type RazorpayCheckoutOptions = {
  key: string;
  orderId: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  prefill?: { email?: string };
  notes?: Record<string, string>;
  theme?: { color: string };
};

type RazorpayInstance = {
  open: () => void;
  on: (event: string, callback: (response: unknown) => void) => void;
};

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

let scriptPromise: Promise<void> | null = null;

function loadCheckoutScript() {
  if (typeof window === 'undefined') return Promise.reject(new Error('Checkout is only available in a browser'));
  if (window.Razorpay) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => window.Razorpay ? resolve() : reject(new Error('Razorpay Checkout could not be loaded'));
    script.onerror = () => { scriptPromise = null; reject(new Error('Razorpay Checkout could not be loaded')); };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

export async function openRazorpayCheckout(
  options: RazorpayCheckoutOptions,
  handlers: {
    onSuccess: (response: RazorpayCheckoutResponse) => Promise<void>;
    onDismiss: () => void;
    onFailed: () => void;
    onError: (error: unknown) => void;
  },
) {
  await loadCheckoutScript();
  if (!window.Razorpay) throw new Error('Razorpay Checkout is unavailable');
  let completed = false;
  const checkout = new window.Razorpay({
    key: options.key,
    amount: options.amount,
    currency: options.currency,
    name: options.name,
    description: options.description,
    order_id: options.orderId,
    prefill: options.prefill,
    notes: options.notes,
    theme: options.theme,
    handler: (response: RazorpayCheckoutResponse) => {
      completed = true;
      void handlers.onSuccess(response).catch((error: unknown) => handlers.onError(error));
    },
    modal: { ondismiss: () => { if (!completed) handlers.onDismiss(); } },
  });
  checkout.on('payment.failed', () => { if (!completed) handlers.onFailed(); });
  checkout.open();
}

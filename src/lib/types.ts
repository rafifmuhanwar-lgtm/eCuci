export type OrderStatus =
  | "received"
  | "washing"
  | "ironing"
  | "ready"
  | "delivering"
  | "completed"
  | "cancelled";

export type PaymentStatus = "unpaid" | "paid";
export type PaymentMethod = "cash" | "qris_escrow" | "deposit";
export type PickupType = "pickup_delivery" | "drop_off";
export type OrderSource = "online" | "manual";
export type SaaSPlan = "free" | "pro";
export type PaymentIntentType = "order" | "token_deposit" | "subscription";

export const SAAS_CONFIG = {
  PRO_PRICE: 99000,
  PRO_BONUS_TOKENS: 1000,
  MANUAL_ORDER_TOKEN_COST: 2,
  MIN_TOKEN_DEPOSIT_RP: 1000,
  RP_PER_TOKEN: 100, // Rp1.000 = 10 poin
  FREE_WITHDRAW_FEE_PERCENT: 2,
  PRO_WITHDRAW_FEE_PERCENT: 0,
} as const;

export interface StoreData {
  id: string;
  owner_id: string;
  owner_email: string | null;
  name: string;
  slug: string;
  whatsapp: string;
  address: string;
  maps_url?: string | null;
  delivery_fee?: number;
  free_delivery_min?: number;
  telegram_chat_id?: string | null;
  plan: SaaSPlan;
  plan_expires_at: string | null;
  account_status?: "ACTIVE" | "PENDING_APPROVAL" | "SUSPENDED";
  token_points: number;
  escrow_balance: number;
  payout_bank: string | null;
  payout_account_number: string | null;
  payout_account_name: string | null;
  open_hour?: string;
  close_hour?: string;
  is_open_override?: boolean | null;
  pickup_schedules?: string[];
  created_at: string;
}

export interface ServiceItem {
  id: string;
  store_id: string;
  name: string;
  subtitle: string;
  estimated_duration?: string;
  price: number;
  unit: "kg" | "item" | "paket";
  icon_key: "shirt" | "washer" | "bolt" | "scooter";
  is_active: boolean;
  sort_order?: number;
}

export interface CustomerProfile {
  id?: string;
  store_id?: string;
  phone: string;
  name: string;
  address: string;
  deposit_balance?: number;
  notes?: string | null;
}

export interface LaundryOrder {
  id: string;
  store_id: string;
  order_code: string;
  customer_id?: string | null;
  customer_name: string;
  customer_phone: string;
  customer_address: string;
  service_id?: string | null;
  service_name: string;
  quantity: number;
  unit: string;
  total_price: number;
  paid_amount?: number;
  pickup_type: PickupType;
  order_source: OrderSource;
  status: OrderStatus;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod;
  is_weight_confirmed?: boolean;
  qc_photo_url?: string | null;
  promo_code?: string | null;
  discount_amount?: number;
  notes?: string | null;
  created_at: string;
}

export interface DepositMutation {
  id: string;
  store_id: string;
  customer_id: string;
  order_id?: string | null;
  type: "topup" | "deduct" | "refund";
  amount: number;
  balance_after: number;
  notes?: string | null;
  created_at: string;
}

export interface PromoCode {
  id: string;
  store_id: string;
  code: string;
  discount_type: "percent" | "fixed";
  discount_value: number;
  min_order: number;
  max_discount: number;
  usage_limit: number;
  used_count: number;
  is_active: boolean;
  expires_at?: string | null;
  created_at: string;
}

export interface CashShift {
  id: string;
  store_id: string;
  opened_by: string;
  opening_cash: number;
  expected_cash: number;
  actual_cash?: number | null;
  difference?: number | null;
  status: "open" | "closed";
  notes?: string | null;
  opened_at: string;
  closed_at?: string | null;
}

export interface StoreStaff {
  id: string;
  store_id: string;
  name: string;
  role: "kasir" | "kurir";
  pin?: string;
  is_active: boolean;
  created_at: string;
}

export interface PaymentIntent {
  id: string;
  store_id: string;
  order_id?: string | null;
  intent_type: PaymentIntentType;
  base_amount: number;
  unique_code: number;
  total_amount: number;
  token_amount: number;
  status: "PENDING" | "PAID" | "EXPIRED";
  expires_at: string;
  paid_at?: string | null;
  created_at: string;
}

export interface WithdrawalRecord {
  id: string;
  store_id: string;
  gross_amount: number;
  fee_percent: number;
  fee_amount: number;
  net_amount: number;
  bank_name: string;
  account_number: string;
  account_name: string;
  status: "pending" | "completed" | "rejected";
  created_at: string;
}

export interface ExpenseRecord {
  id: string;
  store_id: string;
  title: string;
  amount: number;
  created_at: string;
}

export interface PlatformAnnouncement {
  id: string;
  title: string;
  message: string;
  image_url?: string;
  cta_label?: string;
  cta_url?: string;
  is_active: boolean;
}

export interface PlatformSettings {
  id: string;
  platform_name: string;
  production_domain: string;
  maintenance_mode: boolean;
  maintenance_message: string;
  broadcast_enabled: boolean;
  broadcast_title: string;
  broadcast_message: string;
  min_withdraw_amount: number;
  free_withdraw_fee_percent: number;
  pro_plan_price: number;
  registration_policy: "INSTANT" | "APPROVAL_NEEDED";
  helpdesk_whatsapp: string;
  helpdesk_email: string;
  instagram_url: string;
  tiktok_url: string;
  qris_mode?: "qris1" | "qris2" | "mix";
  qris_payload_1?: string;
  qris_payload_2?: string;
  announcements?: PlatformAnnouncement[];
}

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  id: "global",
  platform_name: "eCuci Link-in-Bio",
  production_domain: "https://ecuci.id",
  maintenance_mode: false,
  maintenance_message:
    "Sistem eCuci sedang dalam pemeliharaan berkala untuk peningkatan layanan. Pemesanan sementara ditutup dan akan segera dibuka kembali.",
  broadcast_enabled: false,
  broadcast_title: "Pemberitahuan Resmi eCuci",
  broadcast_message: "",
  min_withdraw_amount: 10000,
  free_withdraw_fee_percent: 2,
  pro_plan_price: 99000,
  registration_policy: "INSTANT",
  helpdesk_whatsapp: "6281234567890",
  helpdesk_email: "support@ecuci.id",
  instagram_url: "https://instagram.com/ecuci.id",
  tiktok_url: "https://tiktok.com/@ecuci.id",
  qris_mode: "qris1",
  qris_payload_1: "",
  qris_payload_2: "",
  announcements: [],
};

export const ORDER_STEPS: { key: OrderStatus; label: string }[] = [
  { key: "received", label: "Diterima" },
  { key: "washing", label: "Dicuci" },
  { key: "ironing", label: "Disetrika" },
  { key: "completed", label: "Selesai" },
];

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; bg: string; text: string; stepIndex: number }
> = {
  received: {
    label: "Diterima",
    bg: "bg-[#FFF3B0]",
    text: "text-[#1D243B]",
    stepIndex: 0,
  },
  washing: {
    label: "Dicuci",
    bg: "bg-[#D9F4EE]",
    text: "text-[#136A5B]",
    stepIndex: 1,
  },
  ironing: {
    label: "Disetrika",
    bg: "bg-[#E9E4FF]",
    text: "text-[#3D2C8D]",
    stepIndex: 2,
  },
  ready: {
    label: "Siap Diambil",
    bg: "bg-[#C8F3D8]",
    text: "text-[#166534]",
    stepIndex: 2,
  },
  delivering: {
    label: "Diantar",
    bg: "bg-[#E9E4FF]",
    text: "text-[#3D2C8D]",
    stepIndex: 2,
  },
  completed: {
    label: "Selesai",
    bg: "bg-[#B8F2E6]",
    text: "text-[#1D243B]",
    stepIndex: 3,
  },
  cancelled: {
    label: "Dibatalkan",
    bg: "bg-[#FEE2E2]",
    text: "text-[#991B1B]",
    stepIndex: -1,
  },
};

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("62")) return "0" + digits.slice(2);
  return digits;
}

export function isValidIndoPhone(raw: string): boolean {
  const phone = normalizePhone(raw);
  return phone.length >= 10 && phone.length <= 14 && phone.startsWith("08");
}

export function maskAddress(address: string): string {
  const trimmed = address.trim();
  if (trimmed.length <= 12) return "***";
  return `${trimmed.slice(0, 12)}***`;
}

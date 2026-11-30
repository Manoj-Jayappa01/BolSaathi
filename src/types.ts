export type UiLanguage = 'English' | 'हिंदी' | 'मराठी';

export type BusinessSector = 'kirana' | 'tailor' | 'clinic' | 'repair' | 'tiffin';

export type PaymentStatus = 'Paid' | 'Pending (Udhaar)';

export type VoiceIntent =
  | 'CREATE_RECORD'
  | 'UPDATE_DRAFT'
  | 'DELETE_LAST'
  | 'DAILY_SUMMARY';

export type ActiveTab = 'voice' | 'ledger' | 'hisaab' | 'insights';

export interface LineItem {
  name: string;
  qty: string;
  price: number;
}

export interface BolsaathiExtraction {
  intent: VoiceIntent;
  customerName: string;
  phone: string;
  items: LineItem[];
  totalAmount: number;
  advancePaid?: number;
  deliveryDate?: string;
  paymentStatus: PaymentStatus;
  detectedLanguage: string;
  spokenConfirmation: string;
  transcript?: string;
  confirmSave?: boolean;
  editingReceiptId?: string;
  parserMode?: 'gemini' | 'local-rules';
  notice?: string;
}

export interface OwnerProfile {
  id: string;
  businessName: string;
  sector: BusinessSector;
  email: string;
  phone: string;
  merchantUpiId: string;
  createdAt: string;
  isDemo?: boolean;
}

export interface CustomerProfile {
  id: string;
  name: string;
  phone: string;
  address: string;
  notes: string;
  totalOrders: number;
  totalSpent: number;
  totalPaid: number;
  pendingUdhaar: number;
  lastOrderAtIso: string;
  createdAt: string;
  updatedAt: string;
}

export interface LedgerRecord {
  receiptId: string;
  customerId?: string;
  createdAtIso: string;
  istDateTime: string;
  customerName: string;
  phone: string;
  items: LineItem[];
  totalAmount: number;
  advancePaid: number;
  deliveryDate: string;
  paymentStatus: PaymentStatus;
  detectedLanguage: string;
  spokenConfirmation?: string;
  uiLanguage?: UiLanguage;
  syncStatus: 'Saved in Database' | 'Queued Offline' | 'Saved Locally';
  source?: 'db' | 'local' | 'queue';
}

export interface AppSettings {
  merchantUpiId: string;
  businessName: string;
}

export interface DailyInsightsResponse {
  headline: string;
  highlights: string[];
  udhaarAlert: string;
  recommendation: string;
  spokenSummary: string;
}

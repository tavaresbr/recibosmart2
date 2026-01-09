
export interface Client {
  id: string;
  name: string;
  document: string;
  email?: string;
  phone?: string;
  address?: string;
  createdAt: number;
}

export interface Supplier {
  id: string;
  name: string;
  document: string;
  email?: string;
  phone?: string;
  address?: string;
  category?: string;
  createdAt: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'operator' | 'viewer';
  active: boolean;
  avatar?: string;
}

export interface Receipt {
  id: string;
  receiptNumber: number;
  date: string;
  amount: number;
  payerName: string;
  payerDocument?: string;
  receiverName: string;
  receiverDocument?: string;
  description: string;
  detailedInfo?: string;
  category: string;
  paymentMethod: PaymentMethod;
  location: string;
  createdAt: number;
}

export enum PaymentMethod {
  CASH = 'Dinheiro',
  PIX = 'PIX',
  CREDIT_CARD = 'Cartão de Crédito',
  DEBIT_CARD = 'Cartão de Débito',
  TRANSFER = 'Transferência Bancária',
  CHECK = 'Cheque'
}

export interface AppSettings {
  defaultIssuerName: string;
  defaultIssuerDocument: string;
  defaultLocation: string;
}

export interface AppState {
  receipts: Receipt[];
  clients: Client[];
  suppliers: Supplier[];
  users: User[];
  currentUser: User | null;
  currentReceipt: Receipt | null;
  view: 'dashboard' | 'create' | 'list' | 'clients' | 'suppliers' | 'users' | 'settings';
  companyLogo?: string;
  settings: AppSettings;
}

export interface GeminiAnalysisResult {
  amount?: number;
  payerName?: string;
  receiverName?: string;
  description?: string;
  category?: string;
  date?: string;
}

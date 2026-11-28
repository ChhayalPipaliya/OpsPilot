export type UserRole =
  | 'PLATFORM_ADMIN'
  | 'OWNER'
  | 'ADMIN'
  | 'DISPATCHER'
  | 'ACCOUNTANT'
  | 'TECHNICIAN'
  | 'CUSTOMER';

export interface User {
  id: string;
  email: string;
  name?: string;
  fullName?: string;
  phone?: string;
  role: UserRole;
  organizationId?: string | null;
  isActive: boolean;
  isPlatformAdmin?: boolean;
  isDemo?: boolean;
  isCustomer?: boolean;
  customerId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Organization {
  id: string;
  name: string;
  slug?: string;
  industry?: string;
  email?: string;
  phone?: string;
  isVerified?: boolean;
  createdAt: string;
  updatedAt?: string;
  config?: Record<string, any>;
}

export interface Customer {
  id: string;
  organizationId: string;
  name: string;
  email?: string | null;
  phone: string;
  customerType?: 'residential' | 'commercial' | 'enterprise';
  addressLine1?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
  assetCount?: number;
  jobCount?: number;
}

export type JobStatus =
  | 'pending'
  | 'scheduled'
  | 'dispatched'
  | 'in_progress'
  | 'on_hold'
  | 'completed'
  | 'cancelled';

export type JobPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface Job {
  id: string;
  organizationId: string;
  jobNumber: string;
  title: string;
  description?: string | null;
  status: JobStatus;
  priority: JobPriority;
  customerId: string;
  customer?: Customer;
  technicianId?: string | null;
  technician?: Technician | null;
  scheduledStartTime?: string | null;
  scheduledEndTime?: string | null;
  completedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Technician {
  id: string;
  organizationId: string;
  userId: string;
  name: string;
  email?: string;
  phone: string;
  skills?: string[];
  status: 'available' | 'on_job' | 'offline' | 'break';
  rating?: number;
  currentLatitude?: number | null;
  currentLongitude?: number | null;
  activeJobsCount?: number;
}

export interface ServiceRequest {
  id: string;
  organizationId: string;
  requestNumber: string;
  customerId: string;
  customer?: Customer;
  serviceType: string;
  description: string;
  preferredDate?: string;
  preferredTimeSlot?: string;
  status: 'new' | 'reviewed' | 'converted' | 'rejected';
  estimatedCost?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceArea {
  id: string;
  organizationId: string;
  centerLatitude: number;
  centerLongitude: number;
  centerAddress?: string;
  radiusKm: number;
  calculationMethod: 'gps' | 'road';
  extendedZoneEnabled: boolean;
  warningRadiusKm?: number;
}

export interface Quotation {
  id: string;
  organizationId: string;
  quotationNumber: string;
  customerId: string;
  customer?: Customer;
  totalAmount: number;
  status: 'draft' | 'sent' | 'accepted' | 'rejected' | 'expired';
  validUntil: string;
  createdAt: string;
}

export interface Invoice {
  id: string;
  organizationId: string;
  invoiceNumber: string;
  customerId: string;
  customer?: Customer;
  jobId?: string;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  amountPaid: number;
  balanceDue: number;
  status: 'draft' | 'issued' | 'paid' | 'partially_paid' | 'overdue' | 'void';
  dueDate: string;
  createdAt: string;
}

export interface Asset {
  id: string;
  organizationId: string;
  customerId: string;
  name: string;
  category: string;
  brand?: string;
  modelNumber?: string;
  serialNumber?: string;
  installationDate?: string;
  warrantyExpiryDate?: string;
  status: 'active' | 'under_service' | 'decommissioned';
}

export interface AMC {
  id: string;
  organizationId: string;
  customerId: string;
  amcNumber: string;
  planName: string;
  startDate: string;
  endDate: string;
  visitsPerYear: number;
  visitsCompleted: number;
  totalAmount: number;
  status: 'active' | 'expired' | 'cancelled' | 'pending';
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
  errors?: Record<string, string>;
}

export type Theme = 'light' | 'dark' | 'system';

export interface ThemeContextType {
  theme: Theme;
  resolvedTheme: 'light' | 'dark';
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

export interface AuthContextType {
  user: User | null;
  organization: Organization | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (credentials: { email: string; password: string; rememberMe?: boolean }) => Promise<ApiResponse<any>>;
  demoLogin: (demoRoleKey: string) => Promise<ApiResponse<any>>;
  logout: () => Promise<void>;
  register: (data: any) => Promise<ApiResponse<any>>;
  updateUser: (updatedUser: Partial<User>) => void;
}

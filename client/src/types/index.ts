// Core User types
export interface User {
  id: number;
  username: string;
  email: string;
  role: 'consultant' | 'line_manager' | 'agency' | 'admin';
  first_name: string;
  last_name: string;
  department?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// Core SOW types
export interface SOW {
  id: number;
  resource_id: number;
  agency_id: number;
  created_by: number;
  sow_number: string;
  title: string;
  description?: string;
  start_date: string;
  end_date: string;
  estimated_cost?: number;
  status: 'draft' | 'submitted' | 'approved' | 'rejected' | 'expired' | 'renewed';
  priority: 'low' | 'medium' | 'high' | 'critical';
  notes?: string;
  created_at: string;
  updated_at: string;
  // Joined fields from other tables
  resource_name?: string;
  employee_id?: string;
  agency_name?: string;
  created_by_name?: string;
  approved_by_name?: string;
  approved_at?: string;
}

// Agency types
export interface Agency {
  id: number;
  name: string;
  contact_email: string;
  contact_person?: string;
  phone?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// Resource types
export interface Resource {
  id: number;
  resource_name: string;
  employee_id?: string;
  email?: string;
  department?: string;
  skill_set?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// Pagination response type
export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    pages: number;
    totalPages: number; // Keep for compatibility
  };
}

// Form data types for creating new records
export interface CreateSOWForm {
  resource_id: number;
  agency_id: number;
  title: string;
  description: string;
  start_date: string;
  end_date: string;
  estimated_cost?: number;
  priority: 'low' | 'medium' | 'high' | 'critical';
  notes: string;
}

// Dashboard stats
export interface DashboardStats {
  totalSOWs: number;
  activeSOWs: number;
  pendingApprovals: number;
  expiringSOWs: number;
  recentSOWs: SOW[];
  // Keep old structure for compatibility
  overview: {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
    expiring_soon: number;
    expired: number;
  };
  recent_sows: SOW[];
}

// Dashboard alerts
export interface DashboardAlerts {
  alerts: Array<{
    type: 'pending_approvals' | 'expiring_soon' | 'expired';
    count: number;
    message: string;
  }>;
  total_alerts: number;
}

// SOW filters
export interface SOWFilters {
  search?: string;
  status?: string;
  priority?: string;
  page?: number;
  limit?: number;
}

// Auth context type
export interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  isLoading: boolean;
  isAuthenticated: boolean;
} 
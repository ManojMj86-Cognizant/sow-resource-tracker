import axios, { AxiosInstance } from 'axios';
import { STORAGE_KEYS } from './constants';

// Types
interface ApiResponse<T> {
  success: boolean;
  message: string;
  data?: T;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    pages: number;
    totalPages: number;
  };
}

// Create axios instance
const api: AxiosInstance = axios.create({
  baseURL: 'http://localhost:5000/api',
  timeout: 10000,
});

// Request interceptor - add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(STORAGE_KEYS.TOKEN);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
      console.log('Adding auth token to request:', config.url, 'Token present:', !!token);
    } else {
      console.warn('No auth token found for request:', config.url);
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor - handle common errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem(STORAGE_KEYS.TOKEN);
      localStorage.removeItem(STORAGE_KEYS.USER);
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Generic API helpers
const createAPI = <T>(baseEndpoint: string) => ({
  getAll: async (params?: Record<string, any>): Promise<PaginatedResponse<T>> => {
    const response = await api.get<ApiResponse<PaginatedResponse<T>>>(baseEndpoint, { params });
    return response.data.data!;
  },
  
  getById: async (id: number): Promise<T> => {
    const response = await api.get<ApiResponse<T>>(`${baseEndpoint}/${id}`);
    return response.data.data!;
  },
  
  create: async (data: Partial<T>): Promise<T> => {
    const response = await api.post<ApiResponse<T>>(baseEndpoint, data);
    return response.data.data!;
  },
  
  update: async (id: number, data: Partial<T>): Promise<void> => {
    await api.put(`${baseEndpoint}/${id}`, data);
  },
  
  delete: async (id: number): Promise<void> => {
    await api.delete(`${baseEndpoint}/${id}`);
  }
});

// Auth API
export const authAPI = {
  login: async (username: string, password: string): Promise<{ token: string; user: any }> => {
    const response = await api.post<ApiResponse<{ token: string; user: any }>>('/auth/login', {
      username,
      password,
    });
    return response.data.data!;
  },

  validateToken: async (token: string): Promise<{ user: any; valid: boolean }> => {
    const response = await api.post<ApiResponse<{ user: any; valid: boolean }>>('/auth/validate', { token });
    return response.data.data!;
  },

  logout: async (): Promise<void> => {
    try {
      await api.post('/auth/logout');
    } catch (error) {
      // Ignore logout errors
      console.error('Logout API call failed:', error);
    }
  },
};

// SOW API
export const sowAPI = {
  getSOWs: async (params?: { page?: number; limit?: number; search?: string; status?: string; priority?: string }): Promise<PaginatedResponse<any>> => {
    const response = await api.get<ApiResponse<{ sows: any[]; pagination: any }>>('/sows', { params });
    return {
      data: response.data.data!.sows,
      pagination: {
        ...response.data.data!.pagination,
        totalPages: response.data.data!.pagination.pages // Add compatibility
      },
    };
  },

  getSOW: async (id: number): Promise<any> => {
    const response = await api.get<ApiResponse<any>>(`/sows/${id}`);
    return response.data.data!;
  },

  createSOW: async (data: any): Promise<any> => {
    const response = await api.post<ApiResponse<any>>('/sows', data);
    return response.data.data!;
  },

  updateSOW: async (id: number, data: any): Promise<void> => {
    await api.put(`/sows/${id}`, data);
  },

  deleteSOW: async (id: number): Promise<void> => {
    await api.delete(`/sows/${id}`);
  },

  approveSOW: async (id: number, action: 'approve' | 'reject', notes?: string): Promise<void> => {
    await api.put(`/sows/${id}/approve`, { action, notes });
  },
};

// Dashboard API
export const dashboardAPI = {
  getStats: async (): Promise<any> => {
    const response = await api.get<ApiResponse<any>>('/dashboard/stats');
    return response.data.data!;
  },

  getAlerts: async (): Promise<any> => {
    const response = await api.get<ApiResponse<any>>('/dashboard/alerts');
    return response.data.data!;
  },
};

// Agency API (simplified placeholder)
export const agencyAPI = {
  getAgencies: async (): Promise<any[]> => {
    return [
      { id: 1, name: 'TechCorp Solutions', contact_email: 'contracts@techcorp.com', contact_person: 'John Smith', phone: '+1-555-0123', is_active: true, created_at: '2024-01-01', updated_at: '2024-01-01' },
      { id: 2, name: 'Global Consulting Inc', contact_email: 'sow@globalconsulting.com', contact_person: 'Jane Doe', phone: '+1-555-0456', is_active: true, created_at: '2024-01-01', updated_at: '2024-01-01' },
      { id: 3, name: 'Innovation Partners', contact_email: 'partnerships@innovation.com', contact_person: 'Mike Johnson', phone: '+1-555-0789', is_active: true, created_at: '2024-01-01', updated_at: '2024-01-01' },
    ];
  },
};

// Resource API
const resourceBaseAPI = createAPI<any>('/resources');
export const resourceAPI = {
  getResources: resourceBaseAPI.getAll,
  getResource: resourceBaseAPI.getById,
  createResource: resourceBaseAPI.create,
  updateResource: resourceBaseAPI.update,
  deleteResource: resourceBaseAPI.delete,
};

// User API  
const userBaseAPI = createAPI<any>('/users');
export const userAPI = {
  getUsers: userBaseAPI.getAll,
  getUser: userBaseAPI.getById,
  createUser: async (data: any): Promise<any> => {
    const response = await api.post<ApiResponse<any>>('/users', data);
    return response.data.data!;
  },
  updateUser: userBaseAPI.update,
  deactivateUser: userBaseAPI.delete,
  
  resetPassword: async (id: number, newPassword: string): Promise<void> => {
    await api.put(`/users/${id}/reset-password`, { new_password: newPassword });
  },
  
  getUserStats: async (): Promise<any> => {
    const response = await api.get<ApiResponse<any>>('/users/stats/summary');
    return response.data.data!;
  },
};

export default api; 
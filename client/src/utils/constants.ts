// Essential constants only
export const STORAGE_KEYS = {
  TOKEN: 'token',
  USER: 'user',
} as const;

export const USER_ROLES = {
  ADMIN: 'admin',
  LINE_MANAGER: 'line_manager',
  CONSULTANT: 'consultant',
  AGENCY: 'agency',
} as const;

export const STATUS_COLORS = {
  approved: 'success',
  submitted: 'warning', 
  pending: 'warning',
  rejected: 'error',
  expired: 'error',
  active: 'success',
  inactive: 'default',
} as const; 
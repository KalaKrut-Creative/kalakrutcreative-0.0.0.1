export enum LogLevel {
  INFO = 'info',
  WARN = 'warn',
  ERROR = 'error',
  DEBUG = 'debug',
  CRITICAL = 'critical'
}

export enum LogCategory {
  AUTH = 'auth',
  API = 'api',
  DATA = 'data',
  GENERAL = 'general',
  NAVIGATION = 'navigation',
  ONBOARDING = 'onboarding',
  PROFILE = 'profile',
  SECURITY = 'security',
  LEAD_MANAGEMENT = 'lead_management',
  USER_MANAGEMENT = 'user_management',
  SYSTEM = 'system' 
}

export interface Log {
  id: string;
  userId?: string;
  message: string;
  timestamp: number;
  level: LogLevel;
  category: LogCategory;
  data?: any;
}

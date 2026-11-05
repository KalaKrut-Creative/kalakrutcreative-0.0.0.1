import React, { createContext, useContext, useState, ReactNode, useCallback, useEffect } from 'react';
import { loggingService } from '@/services/loggingService';
import { Log, LogLevel, LogCategory } from '@/types/logs';

interface LogContextType {
  logs: Log[];
  addLog: (message: string, level: LogLevel, category: LogCategory, data?: Record<string, unknown>) => void;
  isLoading: boolean;
  error: string | null;
}

const LogContext = createContext<LogContextType | undefined>(undefined);

export const LogProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [logs, setLogs] = useState<Log[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error] = useState<string | null>(null);

  // DEFINITIVE FIX: Removed the dependency on useAuth() to break the circular dependency with AuthContext.
  // The logger is now self-contained and will not cause the application to crash on startup.
  const addLog = useCallback((message: string, level: LogLevel, category: LogCategory, data?: Record<string, unknown>) => {
    const newLog: Log = {
      id: Date.now().toString(),
      timestamp: Date.now(),
      message,
      level,
      category,
      data,
    };
    setLogs(prevLogs => [...prevLogs, newLog]);

    const levelStr = LogLevel[level] || 'UNKNOWN';
    const categoryStr = LogCategory[category] || 'UNKNOWN';

    console.log(`[${levelStr.toUpperCase()}] [${categoryStr.toUpperCase()}] ${message}`, { ...data });
  }, []); // The dependency array is now empty and stable.

  useEffect(() => {
    // This allows other parts of the app to use the logging service without a direct dependency on the context
    loggingService.setAddLogCallback(addLog);
  }, [addLog]);

  useEffect(() => {
    setIsLoading(true);
    setIsLoading(false);
  }, []);

  return (
    <LogContext.Provider value={{ logs, addLog, isLoading, error }}>
      {children}
    </LogContext.Provider>
  );
};

const fallbackLogger: LogContextType = {
  logs: [],
  isLoading: false,
  error: 'Logger not initialized',
  addLog: (message: string, level: LogLevel, category: LogCategory, data?: Record<string, unknown>) => {
    const levelStr = (level !== undefined && LogLevel[level]) ? LogLevel[level] : 'UNKNOWN_LEVEL';
    const categoryStr = (category !== undefined && LogCategory[category]) ? LogCategory[category] : 'UNKNOWN_CATEGORY';
    console.warn(
      `[LOGGER-FALLBACK] [${levelStr}] [${categoryStr}] ${message}`,
      { data }
    );
  },
};

export const useLogger = (): LogContextType => {
  const context = useContext(LogContext);
  if (context === undefined) {
    return fallbackLogger;
  }
  return context;
};

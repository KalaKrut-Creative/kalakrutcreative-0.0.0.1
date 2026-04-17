import { LogLevel, LogCategory } from '@/types/logs';

class LoggingService {
  private addLogCallback: ((message: string, level: LogLevel, category: LogCategory, data?: any) => void) | null = null;

  setAddLogCallback(callback: (message: string, level: LogLevel, category: LogCategory, data?: any) => void) {
    this.addLogCallback = callback;
  }

  log(message: string, level: LogLevel, category: LogCategory, data?: any) {
    if (this.addLogCallback) {
      this.addLogCallback(message, level, category, data);
    }
  }
}

export const loggingService = new LoggingService();

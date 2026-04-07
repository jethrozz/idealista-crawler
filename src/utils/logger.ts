import fs from 'fs';
import path from 'path';

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

class Logger {
  private logDir: string;
  private currentLogFile: string;

  constructor(logDir: string = './output/logs') {
    this.logDir = logDir;
    this.currentLogFile = path.join(logDir, `crawl-${new Date().toISOString().split('T')[0]}.log`);
    this.ensureLogDir();
  }

  private ensureLogDir(): void {
    if (!fs.existsSync(this.logDir)) {
      fs.mkdirSync(this.logDir, { recursive: true });
    }
  }

  log(level: LogLevel, message: string, data?: Record<string, unknown>): void {
    const timestamp = new Date().toISOString();
    const logLine = `[${timestamp}] [${level.toUpperCase()}] ${message}${data ? ' ' + JSON.stringify(data) : ''}\n`;

    // Write to file
    fs.appendFileSync(this.currentLogFile, logLine);

    // Also output to console based on level
    if (level === 'error') {
      console.error(logLine.trim());
    } else if (level === 'warn') {
      console.warn(logLine.trim());
    } else {
      console.log(logLine.trim());
    }
  }

  debug(message: string, data?: Record<string, unknown>): void {
    this.log('debug', message, data);
  }

  info(message: string, data?: Record<string, unknown>): void {
    this.log('info', message, data);
  }

  warn(message: string, data?: Record<string, unknown>): void {
    this.log('warn', message, data);
  }

  error(message: string, data?: Record<string, unknown>): void {
    this.log('error', message, data);
  }
}

export const logger = new Logger();
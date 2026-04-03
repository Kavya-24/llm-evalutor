class Logger {
  private prefix: string;

  constructor(prefix = '') {
    this.prefix = prefix ? `[${prefix}] ` : '';
  }

  debug(...args: unknown[]) {
    // eslint-disable-next-line no-console
    console.debug(`${this.prefix}[DEBUG]`, ...args);
  }

  info(...args: unknown[]) {
    // eslint-disable-next-line no-console
    console.info(`${this.prefix}[INFO]`, ...args);
  }

  warn(...args: unknown[]) {
    // eslint-disable-next-line no-console
    console.warn(`${this.prefix}[WARN]`, ...args);
  }

  error(...args: unknown[]) {
    // eslint-disable-next-line no-console
    console.error(`${this.prefix}[ERROR]`, ...args);
  }
}

const defaultLogger = new Logger();

export { Logger, defaultLogger };
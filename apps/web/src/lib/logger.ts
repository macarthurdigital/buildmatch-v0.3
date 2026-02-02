/**
 * Logger utility that only logs errors in development mode
 * This prevents sensitive error details from being exposed in production
 */

const isDev = process.env.NODE_ENV !== 'production';

export const logger = {
  error: (message: string, error?: unknown) => {
    if (isDev) {
      console.error(message, error);
    }
  },
  warn: (message: string, data?: unknown) => {
    if (isDev) {
      console.warn(message, data);
    }
  },
  info: (message: string, data?: unknown) => {
    if (isDev) {
      console.info(message, data);
    }
  },
  debug: (message: string, data?: unknown) => {
    if (isDev) {
      console.log(message, data);
    }
  },
};

import pino from 'pino';
import { config } from '../config.js';

export const fastifyLoggerOptions = {
  level: config.logLevel,
  base: null,
  timestamp: pino.stdTimeFunctions.isoTime,
  formatters: {
    level(label: string) {
      return { level: label };
    },
  },
};

export const logger = pino(fastifyLoggerOptions);

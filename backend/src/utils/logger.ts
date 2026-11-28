const levels = {
    info: '\x1b[32m[INFO]\x1b[0m',
    warn: '\x1b[33m[WARN]\x1b[0m',
    error: '\x1b[31m[ERROR]\x1b[0m',
    debug: '\x1b[36m[DEBUG]\x1b[0m',
};

function formatMessage(level: string, message: string, meta: any = ''): string {
    const timestamp = new Date().toISOString();
    const metaStr = typeof meta === 'object' && Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : meta ? ` ${meta}` : '';
    return `${timestamp} ${level} ${message}${metaStr}`;
}

const isVerbose = process.env.VERBOSE_LOGS === 'true';

export interface Logger {
    info: (message: string, meta?: any) => void;
    warn: (message: string, meta?: any) => void;
    debug: (message: string, meta?: any) => void;
    error: (message: string, meta?: any) => void;
}

export const logger: Logger = {
    info: (message: string, meta?: any) => {
        if (isVerbose) {
            console.log(formatMessage(levels.info, message, meta));
        }
    },
    warn: (message: string, meta?: any) => {
        if (isVerbose) {
            console.warn(formatMessage(levels.warn, message, meta));
        }
    },
    debug: (message: string, meta?: any) => {
        if (isVerbose) {
            console.log(formatMessage(levels.debug, message, meta));
        }
    },
    error: (message: string, meta?: any) => {
        console.error(formatMessage(levels.error, message, meta));
    },
};

(global as any).logger = logger;

if (typeof module !== 'undefined' && module.exports) {
    module.exports = logger;
    (module.exports as any).default = logger;
    (module.exports as any).logger = logger;
}

export default logger;

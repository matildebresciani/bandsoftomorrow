import { resolveEnvironment } from './environment';

/** Server-only configuration shared by the database, mail and storage adapters. */
export const runtime = resolveEnvironment(process.env);

/** Only the dedicated local setup opts into file capture. Hosted mail policies stay independent. */
export const shouldCaptureMail = runtime.target === 'local' && process.env.BOT_LOCAL_CAPTURE_MAIL === '1';

import { resolveEnvironment } from './environment';

/** Server-only configuration shared by the database, mail and storage adapters. */
export const runtime = resolveEnvironment(process.env);

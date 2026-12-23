import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { resendAdapter } from '@payloadcms/email-resend';
import type { PayloadEmailAdapter } from 'payload';
import { runtime, shouldCaptureMail } from './runtime';

const sender = { defaultFromAddress: 'delivered@resend.dev', defaultFromName: 'Bands of Tomorrow' };

const localMailbox: PayloadEmailAdapter = () => ({
    ...sender,
    name: 'local-files',
    sendEmail: async (message) => {
        // Messages can include password reset links. Never log them or serve them through public/.
        const directory = path.resolve(process.cwd(), '.local/mail');
        await mkdir(directory, { recursive: true, mode: 0o700 });
        await writeFile(path.join(directory, `${Date.now()}-${randomUUID()}.json`), JSON.stringify(message, null, 2), {
            flag: 'wx',
            mode: 0o600,
        });
    },
});

const disabled: PayloadEmailAdapter = () => ({
    ...sender,
    name: 'disabled',
    sendEmail: async () => {
        throw new Error('Email delivery is disabled');
    },
});

/** Only Production can use Resend. A local capture never falls back to external delivery. */
export const mailAdapter: PayloadEmailAdapter =
    runtime.target === 'production' && process.env.RESEND_API_KEY?.trim()
        ? resendAdapter({ ...sender, apiKey: process.env.RESEND_API_KEY })
        : shouldCaptureMail
          ? localMailbox
          : disabled;

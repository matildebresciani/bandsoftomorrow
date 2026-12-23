import { resendAdapter } from '@payloadcms/email-resend';
import type { PayloadEmailAdapter } from 'payload';
import { runtime } from './runtime';

const sender = { defaultFromAddress: 'delivered@resend.dev', defaultFromName: 'Bands of Tomorrow' };

/** Refuse delivery explicitly, including Payload account messages. Never log the message. */
export const mailAdapter: PayloadEmailAdapter =
    runtime.target === 'production' && process.env.RESEND_API_KEY?.trim()
        ? resendAdapter({ ...sender, apiKey: process.env.RESEND_API_KEY })
        : () => ({
              ...sender,
              name: 'disabled',
              sendEmail: async () => {
                  throw new Error('Email delivery is disabled');
              },
          });

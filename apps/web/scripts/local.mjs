import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, writeFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { requireLocalDatabase } from '../src/lib/server/environment.ts';

const action = process.argv[2];
if (action !== 'start' && action !== 'stop') throw new Error('Expected start or stop');

const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8' }).trim();
const endpoint = process.env.DOCKER_HOST || docker('context', 'inspect', '--format', '{{.Endpoints.docker.Host}}');
if (!endpoint.startsWith('unix://') || (process.env.DOCKER_HOST && process.env.DOCKER_CONTEXT)) {
    throw new Error('Use a local Docker socket without conflicting overrides');
}
const compose = ['compose', '--project-name', 'bandsoftomorrow-local', '--file', 'docker-compose.yml'];

if (action === 'stop') {
    docker(...compose, 'stop', 'mongo');
    console.log('Local MongoDB stopped. Data retained.');
} else {
    const file = '.env.local';
    const isNew = !existsSync(file);
    if (!isNew) {
        const metadata = lstatSync(file);
        if (!metadata.isFile() || (metadata.mode & 0o077) !== 0) {
            throw new Error('Expected a private regular .env.local file. Check ownership and permissions.');
        }
    }
    const config = isNew
        ? readFileSync('.env.example', 'utf8').replace(
              'PAYLOAD_SECRET=',
              `PAYLOAD_SECRET=${randomBytes(32).toString('hex')}`,
          )
        : readFileSync(file, 'utf8');
    const settings = parseEnv(config);
    requireLocalDatabase(settings);
    requireLocalDatabase({ ...settings, ...process.env });
    if (process.env.PAYLOAD_SECRET && process.env.PAYLOAD_SECRET !== settings.PAYLOAD_SECRET) {
        throw new Error('Unset the shell Payload secret before starting local development');
    }
    if (
        ['.env', '.env.development.local', '.env.production.local', '.env.production'].some((path) => existsSync(path))
    ) {
        throw new Error('Review conflicting dotenv files before local setup');
    }
    if (isNew) writeFileSync(file, config, { flag: 'wx', mode: 0o600 });
    docker(...compose, 'up', '--detach', '--wait', '--wait-timeout', '90', 'mongo');
    console.log('Local MongoDB ready on 127.0.0.1:27028. Run pnpm dev or pnpm local:seed.');
}

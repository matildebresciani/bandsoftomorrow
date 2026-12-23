# Bands of Tomorrow web

This is the original Next.js and Payload application. Run it on your Mac against a dedicated MongoDB container. All commands below run from the repository root. Start Docker Desktop first.

## First start

Use Node 24.24.0 from [the version file](../../.node-version) and pnpm 9.15.2 from [the workspace manifest](../../package.json). If the pinned Node version is already installed through pnpm on macOS, select it for the current terminal with `export PATH="$HOME/Library/pnpm/nodejs/$(cat .node-version)/bin:$PATH"`. Check `node -v` and `pnpm -v`.

```sh
pnpm install --frozen-lockfile
pnpm local:init
pnpm local:seed
pnpm dev
```

Skip `pnpm local:seed` for an empty database. Open [the site](http://localhost:3000) or [Payload](http://localhost:3000/admin). Use localhost consistently. The first CMS visit offers account creation. Choose a local-only password. No account or password is seeded. The home route returns 404 until a published homepage is selected in Options.

## Everyday use

```sh
pnpm local:init
pnpm dev
```

Stop the web server with Ctrl+C. Run `pnpm local:stop` to stop MongoDB. Starting again retains the database, secret, mail and files. If Docker Desktop and the container are still running, just start the web server.

| Resource | Local behavior |
| --- | --- |
| [MongoDB](docker-compose.yml) | MongoDB 8.0.40, database `bot_local`, host binding `127.0.0.1:27028`, Compose volume `bandsoftomorrow-local_mongo-data`. No database password. Use only on a trusted local machine. Never expose this port to the network. |
| [Configuration](.env.example) | Initialization writes a private `apps/web/.env.local` with a random Payload secret once. An existing file is validated and never overwritten. No Atlas, Vercel, job or Resend credentials are required. |
| [Optional fixture](scripts/seed-local.ts) | Creates one synthetic published Danish page and assigns it as the homepage using Payload. Existing pages or an assigned homepage cause a no-op. Run before starting Next. If interrupted after page creation, review the page in Payload and set it in Options. |
| Files | Payload serves uploads through its own routes. Media and icons, including thumbnails, stay under `apps/web/.local/uploads/`. |
| [Mail](src/lib/server/mail.ts) | With local capture enabled, form and account messages are saved as private JSON files under `apps/web/.local/mail/`. A successful local send means the file was saved. No email leaves the Mac. Use synthetic data. Treat captured links and attachments as private. |
| Hosting | Preview and staging refuse external mail. Production has a separate configuration. Never pull cloud variables into this checkout or use real backups as fixtures. |

The initial installation, missing Docker images and Google Fonts used by Next may need network access. The database, uploads and mailbox run locally. Neither initialization nor seeding drops data. Deleting the volume or the local files can break references. Keep them together.

## Troubleshooting

- If initialization refuses a configuration, check shell variables, dotenv files and Docker context. Keep any previous credentials outside the checkout. Never paste secrets into logs or issue reports.
- If port 27028 is occupied, check which project owns it. Do not stop unrelated containers or point this application at their databases.
- If Next chooses another port, free port 3000 before using CMS login and preview. The configured origin must match.
- For an optimized local check, stop the dev server, leave MongoDB running, then run `pnpm --filter web build` and `pnpm --filter web start --hostname localhost`. This uses the local database.

## Verification

Run the following checks after changing local configuration.

```sh
pnpm --filter web test:environment
pnpm --filter web test:forms
pnpm --filter web typecheck
```

To verify persistence, seed an empty local project, stop and restart MongoDB, then run the seed again. The second run must preserve the page. Confirm the Danish homepage renders and the CMS still shows the same records. Check test uploads and the mail directory with synthetic content only.

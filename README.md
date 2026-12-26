# Drip & Press website

Static site plus two Cloudflare Pages Functions. It reads and writes the V70 ERP in Supabase. No build step.

## Cloudflare Pages settings
- Framework preset: None. Build command: empty. Build output directory: `public`.
- Functions are picked up from `functions/`.

## Environment variables (set in Cloudflare, never in this repo)
| Name | Type | Where to get it |
|---|---|---|
| `SUPABASE_URL` | Text | Supabase project settings, API |
| `SUPABASE_ANON_KEY` | Text | Supabase project settings, API keys |
| `SUPABASE_SERVICE_ROLE_KEY` | **Secret** | Supabase project settings, API keys |
| `TURNSTILE_SITE_KEY` | Text | Cloudflare, Turnstile widget |
| `TURNSTILE_SECRET_KEY` | **Secret** | Cloudflare, Turnstile widget |

Set them for Preview and Production. Add the `pages.dev` hostname to the Turnstile widget. Redeploy after any change.

## Tests (local only, TEST data)
`node test/local-server.mjs`, then `python3 test/site_test.py http://localhost:8788/ /tmp/shots`.
Needs a local Postgres with the V70 migration applied. Never point it at the live project.

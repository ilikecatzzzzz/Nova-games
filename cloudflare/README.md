# NOVA development notes

## Original game additions
- NOVA Tunnel Run: original endless-runner game.
- NOVA Duck Math: original arithmetic mini-game with a duck theme.
- NOVA Block Lab: original tile-building sandbox.

These are original projects, not copies of Run 3, Duck Algebra, or Eaglercraft. No third-party game files or school-filter bypasses are included.

## Cloudflare KV development storage
A development KV namespace was created: `nova-portal-data-dev`.
Namespace ID: `cd75c8ec0bbe4542981af527190b9c80`.

The Worker source is in `nova-data-worker.js`; the example Wrangler config binds the namespace. It is not deployed and is not connected to the public NOVA Google Site.

Before a deployment is considered:
1. Set Worker secrets `DEV_PASSWORD` and `SESSION_SECRET` in Cloudflare.
2. Set `ALLOWED_ORIGIN` to the exact Google Sites origin.
3. Review the API and authentication flow.
4. Test from a development-only page.
5. Obtain explicit approval before any deployment or Google Sites changes.

Endpoints:
- `POST /api/login` with JSON `{"password":"..."}` returns an 8-hour bearer token.
- `GET /api/data?key=...` reads a value (requires bearer token).
- `PUT /api/data?key=...` stores JSON `{"value":...}` (requires bearer token).
- `DELETE /api/data?key=...` deletes a key (requires bearer token).

KV values are limited to 16 KB per write in this starter implementation. Do not put credentials or secrets in the Google Sites page.

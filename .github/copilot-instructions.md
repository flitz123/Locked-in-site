# Locked-in Site

## Architecture

This is a Vercel application with a static storefront in `public/` and a serverless download endpoint at `api/download.js`.

- `public/index.html` contains the PayPal checkout and platform selector.
- `paypal.js` verifies PayPal orders using the PayPal API.
- `api/download.js` confirms the completed order, price, currency, and selected platform before looking up that platform's asset in the latest private GitHub release.
- `orderStore.js` uses Redis to prevent a completed order from issuing more than one download.

## Download flow

1. The buyer selects Windows, Linux, or macOS (Apple Silicon) and completes the $15 PayPal checkout.
2. The selected platform is stored in the PayPal purchase unit.
3. `/api/download` re-verifies the order with PayPal and checks its amount, currency, and platform.
4. The endpoint uses a server-side GitHub token to obtain a short-lived URL for the matching private release asset, then redirects the buyer to it.

## Configuration

Set `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_ENV`, `GITHUB_TOKEN`, and `REDIS_URL` as deployment secrets. Use a fine-grained GitHub token scoped to `flitz123/Locked-in-focus-app` with `Contents: Read-only` permission; never expose it in frontend code. Use a `rediss://` Redis URL for order reuse protection.

The latest app release must include `Locked-In-Focus-windows-x64.zip`, `Locked-In-Focus-linux-x64.zip`, and `Locked-In-Focus-macos-arm64.zip`.

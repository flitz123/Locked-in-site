# Locked-in Site

## Features

- PayPal checkout for the Locked-In Focus App
- PayPal order verification before download
- Private GitHub Release downloads for Windows, Linux, and macOS (Apple Silicon)

## Local Development

1. Clone the repository
2. Install dependencies: `npm install`
3. Configure the environment variables below
4. Run the local storefront and API: `npm run dev`

The local server loads `.env`, serves the storefront, and runs the same download handler used by the Vercel deployment. Do not use real PayPal orders during local UI testing.

## Environment Variables

Configure these values in Vercel for deployment (or in a local `.env` file):

```env
PAYPAL_CLIENT_ID=your_paypal_client_id
PAYPAL_CLIENT_SECRET=your_paypal_client_secret
PAYPAL_ENV=live
GITHUB_TOKEN=your_fine_grained_token_with_contents_read_access
REDIS_URL=rediss://default:your_redis_password@your-redis-host:your-port
```

Use a fine-grained GitHub token scoped to the private `flitz123/Locked-in-focus-app` repository with **Contents: Read-only** permission. Keep it server-side; never add it to frontend code. `REDIS_URL` is the native Redis connection URL used to prevent reuse of a completed order. Set the same variables in Vercel's environment settings.

## Security

- Never commit `.env` files or access tokens
- Configure PayPal, GitHub, and KV credentials as deployment secrets
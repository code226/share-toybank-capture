# share-toybank-capture
pwa app for volunteers to capture the donated gift and log the description, age, value of the gift

## Shared gift log

The production app uses a Vercel-hosted Upstash Redis store for the shared gift log.

1. In Vercel, open **Storage > Marketplace** and provision an Upstash Redis integration.
2. Add the integration's `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` values to the Production environment.
3. Enable deployment protection for the production deployment and verify direct requests to `/api/gift-log` are protected too.
4. Redeploy. No Redis credentials are sent to or bundled for the browser.

Legacy entries remain under `share_toybank_local_log_v2`. The app offers an explicit import and preserves that key until import succeeds.

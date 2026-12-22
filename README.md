# Mission Hired SaaS

[AI Connections](https://mission-hired-saas.vercel.app/#settings) · [Dashboard](https://mission-hired-saas.vercel.app/)

Each account starts with an empty tracker. Create an account with a unique username and a password of at least 12 characters. Save these in a password manager. This pilot has no email recovery. Fill in My profile and upload a document under Documents.

## Connect an assistant

Open Settings → AI Connections and copy the Streamable HTTP address. Choose the setup guide for your client.

- [Codex](https://developers.openai.com/codex/mcp/) accepts the URL in Settings → MCP servers. CLI users can run `codex mcp add mission-hired --url https://mission-hired-saas.vercel.app/mcp` and use `codex mcp login mission-hired` if prompted. A local callback opens after approval.
- [Claude](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) accepts a custom connector in Settings → Connectors. Paste the URL and click Connect. Organization policies may require an administrator.

Approve only requests you started. Read access includes profile details, applications and comments. Write and latest resume access are optional. Disconnect and reconnect to change scopes. Changing your password revokes all connections. Ask the assistant to list tracked jobs to verify access. Dashboard changes are saved directly in private storage. The UI checks on tab return, manual sync and every ten minutes while visible.

| Permission | MCP tools |
| --- | --- |
| read | get_profile, list_jobs, get_application |
| resume | get_resume |
| write | add_application, update_status, add_comment, add_work_log |

Writes update the application and AI Work Log together. The tools record work. External job search, form filling and submission require separate browser capabilities and user authorization.

## Development

Use Node 24+, `npm ci`, then `npm run dev`. The local site at http://127.0.0.1:4198 stores demo accounts in memory until restart. Run `npm test` for protocol and isolation tests. Run `npm run test:browser` with Chrome installed for the signup and OAuth consent flow through the MCP SDK. Run them sequentially on a free port 4198. LIVE_TEST_URL is optional and creates synthetic accounts and data at the selected test deployment.

## Deployment

Deploy the project root on Vercel with a private Blob store and a unique high-entropy SESSION_SECRET in production. Set the canonical origin in store.js before deploying under another hostname. Keep secrets and user files outside Git. Each account has its own versioned Blob writes guarded by ETags. GitHub holds source only. Personal Mission Hired remains independent.

The official MCP SDK handles Streamable HTTP, discovery, dynamic registration and PKCE. Only loopback callbacks and the allowed Claude callbacks are supported. Short-lived access tokens expire in one hour. Refresh tokens rotate and expire after 30 days without renewal.

This is a pilot. Before broad distribution add durable rate limits across instances, recovery and deletion workflows, storage quotas, privacy terms and operational monitoring. Test any new client and domain before rollout.

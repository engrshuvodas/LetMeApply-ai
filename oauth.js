import { mcpAuthRouter } from '@modelcontextprotocol/sdk/server/auth/router.js'
import {
  InvalidGrantError,
  InvalidClientMetadataError,
  InvalidScopeError,
  InvalidTargetError,
  InvalidRequestError,
} from '@modelcontextprotocol/sdk/server/auth/errors.js'
import {
  origin,
  resource,
  nonce,
  digest,
  open,
  sign,
  account,
  save,
  load,
} from './store.js'
import { track } from './usage.js'
const scopes = ['read', 'write', 'resume']
function destination(raw) {
  const u = new URL(raw)
  if (u.hash || u.search || u.username || u.password) return
  if (
    raw === 'https://claude.ai/api/mcp/auth_callback' ||
    raw === 'https://claude.com/api/mcp/auth_callback'
  )
    return 'Claude'
  if (
    u.protocol === 'http:' &&
    ['127.0.0.1', '[::1]', 'localhost'].includes(u.hostname) &&
    /^\/callback(?:\/[\w-]+)?\/?$/.test(u.pathname)
  )
    return 'Local client'
}
function target(url) {
  if (url && url.href !== resource)
    throw new InvalidTargetError('Wrong MCP resource')
}
async function grant(token, key, client) {
  if (typeof token !== 'string' || !/^[a-f0-9]{64}\.[\w-]{43}$/.test(token))
    throw new InvalidGrantError()
  const a = await account(token.split('.')[0])
  const g = a?.u.grants.find(
    (x) => x[key] === digest(token) && x[key + 'End'] > Date.now(),
  )
  if (!g || a.u.blocked || (client && g.client !== client.client_id))
    throw new InvalidGrantError()
  return { a, g }
}
export const access = (token) => grant(token, 'access')
async function issue(a, g) {
  const token = () => a.id + '.' + nonce(),
    access_token = token(),
    refresh_token = token()
  track(a.u, 'Used ' + g.provider)
  delete g.code
  Object.assign(g, {
    access: digest(access_token),
    accessEnd: Date.now() + 3600000,
    refresh: digest(refresh_token),
    refreshEnd: Date.now() + 30 * 86400000,
  })
  await a.commit()
  return {
    token_type: 'Bearer',
    expires_in: 3600,
    access_token,
    refresh_token,
    scope: g.scopes.join(' '),
  }
}
export function requestInfo(ticket) {
  const q = open('request', ticket)
  if (!q) throw new InvalidRequestError('Expired connection request')
  return q
}
export async function consent(a, { ticket, approve, permissions }) {
  const q = requestInfo(ticket),
    url = new URL(q.redirect)
  if (q.state) url.searchParams.set('state', q.state)
  if (!approve) {
    url.searchParams.set('error', 'access_denied')
    return url.href
  }
  const selected = q.scopes.filter((s) => permissions?.includes(s))
  if (!Array.isArray(permissions) || !selected.includes('read'))
    throw new InvalidScopeError()
  const code = a.id + '.' + nonce()
  a.u.grants = a.u.grants.filter(
    (g) => g.refreshEnd > Date.now() || g.codeEnd > Date.now(),
  )
  if (
    a.u.grants.some((g) => g.request === q.request) ||
    a.u.grants.length >= 32
  )
    throw new InvalidRequestError()
  a.u.grants.push({
    ...q,
    scopes: selected,
    id: nonce(),
    code: digest(code),
    codeEnd: Date.now() + 120000,
    createdAt: new Date().toISOString(),
  })
  await a.commit()
  url.searchParams.set('code', code)
  return url.href
}
const provider = {
  clientsStore: {
    async getClient(id) {
      if (/^[a-f0-9-]{36}$/.test(id))
        return (await load('clients/' + id + '.json'))?.value
    },
    async registerClient(c) {
      if (
        !c.redirect_uris.length ||
        c.redirect_uris.length > 8 ||
        !c.redirect_uris.every(destination)
      )
        throw new InvalidClientMetadataError(
          'Use the Claude or loopback OAuth callback.',
        )
      await save('clients/' + c.client_id + '.json', c)
      return c
    },
  },
  async authorize(client, p, res) {
    target(p.resource)
    if (!/^[\w-]{43}$/.test(p.codeChallenge) || !destination(p.redirectUri))
      throw new InvalidRequestError()
    const wanted = p.scopes.filter((s) => s !== 'offline_access')
    if (wanted.some((s) => !scopes.includes(s))) throw new InvalidScopeError()
    const q = {
      request: nonce(),
      redirect: p.redirectUri,
      provider: destination(p.redirectUri),
      name: (client.client_name || 'Unnamed client').slice(0, 80),
      client: client.client_id,
      state: p.state,
      challenge: p.codeChallenge,
      scopes: wanted.length ? [...new Set(['read', ...wanted])] : scopes,
    }
    res.redirect(303, origin + '/#authorize=' + sign('request', q, 600))
  },
  async challengeForAuthorizationCode(c, code) {
    return (await grant(code, 'code', c)).g.challenge
  },
  async exchangeAuthorizationCode(c, code, _, redirect, url) {
    target(url)
    const { a, g } = await grant(code, 'code', c)
    if (g.redirect !== redirect) throw new InvalidGrantError()
    return issue(a, g)
  },
  async exchangeRefreshToken(c, token, requested, url) {
    target(url)
    const { a, g } = await grant(token, 'refresh', c)
    if (requested?.length) {
      if (requested.some((s) => !g.scopes.includes(s)))
        throw new InvalidScopeError()
      g.scopes = requested
    }
    return issue(a, g)
  },
  async verifyAccessToken(token) {
    const { g } = await access(token)
    return {
      token,
      clientId: g.client,
      scopes: g.scopes,
      expiresAt: Math.floor(g.accessEnd / 1000),
    }
  },
  async revokeToken(c, { token }) {
    for (const k of ['access', 'refresh']) {
      let result
      try {
        result = await grant(token, k, c)
      } catch (e) {
        if (e instanceof InvalidGrantError) continue
        throw e
      }
      const { a, g } = result
      a.u.grants = a.u.grants.filter((x) => x !== g)
      await a.commit()
      return
    }
  },
}
export const auth = mcpAuthRouter({
  provider,
  issuerUrl: new URL(origin),
  resourceServerUrl: new URL(resource),
  resourceName: 'LetMeApply AI',
  scopesSupported: scopes,
  clientRegistrationOptions: { clientSecretExpirySeconds: 0 },
})

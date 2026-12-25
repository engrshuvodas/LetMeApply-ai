import './connections.css'
const endpoint = location.origin + '/mcp'
const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const descriptions = {
  read: 'Read my profile, jobs, interviews and comments',
  write:
    'Add jobs, update status and follow-ups, save cover letters, resumes and interviews, write comments and AI logs',
  resume: 'Read my resumes and cover letters, including contact details',
}
async function request(key, data) {
  const r = await fetch(
    '/api/dashboard?' + key,
    data
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-LetMeApply': '1' },
          body: JSON.stringify(data),
        }
      : { cache: 'no-store' },
  )
  const value = await r.json()
  if (!r.ok) throw Error(value.error || 'Sign in again and retry.')
  return value
}
export function connections() {
  return `<div class="links-ui"><section class="pad"><div class="eyeline">REMOTE MCP · OAUTH</div>
 <h2>Connect your AI assistant</h2><p>Copy this server address into your assistant. You’ll return here to choose access. No AI API key needed.</p>
 <div class="copybox"><input aria-label="Server address" readonly value="${esc(endpoint)}"><button class="primary" id="copy-server">Copy URL</button></div>
 </section><div class="clients">
 <section class="pad"><div class="client-title"><b class="glyph">&gt;_</b><h2>Codex</h2></div>
 <p>Use your tracker from Codex on your computer.</p>
 <details><summary>Set up Codex</summary><ol><li>Open Settings → MCP servers in Codex.</li><li>Add a Streamable HTTP server named <strong>letmeapply-ai</strong>. Paste the URL above and save.</li><li>Choose Log in. Review the local callback and approve access in LetMeApply AI.</li></ol>
 <p>Or run these commands in Codex CLI</p><pre>codex mcp add letmeapply-ai --url ${esc(endpoint)}
codex mcp login letmeapply-ai</pre><a href="https://developers.openai.com/codex/mcp/" target="_blank" rel="noopener">Codex instructions ↗</a></details></section>
 <section class="pad"><div class="client-title"><b class="glyph clay">✳</b><h2>Claude</h2></div>
 <p>Bring your applications into a Claude conversation.</p>
 <details><summary>Set up Claude</summary><ol><li>Open Claude → Settings → Connectors.</li><li>Choose Add → Add custom connector. Name it LetMeApply AI and paste the URL above.</li><li>Click Connect and approve the access you want. Team accounts may need an admin.</li></ol><a href="https://claude.ai/settings/connectors" target="_blank" rel="noopener">Open Claude connectors ↗</a></details></section></div>
 <section class="pad"><div class="client-title"><h2>Connected apps</h2><button id="recheck">Refresh</button></div><div id="grants" aria-live="polite">Checking your account…</div>
 <p>To test, ask your assistant to list your LetMeApply AI applications. These tools don’t submit forms or control Chrome.</p></section></div>`
}
export async function bindConnections() {
  const panel = document.querySelector('#grants')
  if (!panel) return
  const copy = document.querySelector('#copy-server')
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(endpoint)
      copy.textContent = 'Copied'
    } catch {
      panel.closest('.links-ui').querySelector('input').select()
      copy.textContent = 'Press Ctrl+C'
    }
  }
  document.querySelector('#recheck').onclick = bindConnections
  try {
    const { links, username } = await request('connections')
    panel.innerHTML =
      '<p>Signed in as <strong>' +
      esc(username) +
      '</strong></p>' +
      (links.length
        ? links
            .map(
              (l) =>
                `<div class="linkrow"><div><strong>${esc(l.name)} · ${esc(l.provider)}</strong><p>${esc(l.scopes.join(' · '))} · Connected ${esc(new Date(l.createdAt).toLocaleString())}</p>${l.lastWrite ? '<small>Last update ' + esc(new Date(l.lastWrite).toLocaleString()) + '</small>' : ''}</div><button data-link="${esc(l.id)}">Disconnect</button></div>`,
            )
            .join('')
        : '<strong>No apps connected yet</strong>')
    panel.onclick = async (e) => {
      const id = e.target.dataset.link
      if (!id) return
      try {
        await request('disconnect', { id })
        await bindConnections()
      } catch (err) {
        panel.textContent = err.message
      }
    }
  } catch (e) {
    panel.textContent = e.message
  }
}
export async function authorize() {
  const root = document.querySelector('#root'),
    ticket = location.hash.slice(11)
  root.innerHTML =
    '<div class="consent-ui"><section class="pad">Checking connection…</section></div>'
  const box = root.querySelector('section')
  const fail = (e) => {
    box.innerHTML =
      '<h2>Connection unavailable</h2><p>' +
      esc(e.message) +
      '</p><a href="/dashboard">Return to dashboard</a>'
  }
  try {
    const info = await request('request', { ticket })
    box.innerHTML = `<div class="eyeline">LETMEAPPLY AI · ${esc(info.username)}</div><h2>Allow access to your workspace?</h2><p><b>${esc(info.name)}</b> · ${esc(info.provider)}</p><p>The app supplies its own name. Only allow a connection you started. Check the return address.</p><code>${esc(info.redirect)}</code>
 ${info.scopes.map((s) => `<label><input type="checkbox" value="${s}" ${s === 'read' ? 'checked disabled' : ''}>${descriptions[s]}</label>`).join('')}
 <p>You can disconnect this app under Settings → AI Connections.</p>
 <div class="client-title"><button id="deny">Cancel</button><button class="primary" id="allow">Allow access</button></div>`
    box.onclick = async (e) => {
      if (!['deny', 'allow'].includes(e.target.id)) return
      box.querySelectorAll('button').forEach((b) => (b.disabled = true))
      try {
        const permissions = [...box.querySelectorAll('input:checked')].map(
          (n) => n.value,
        )
        const answer = await request('consent', {
          ticket,
          permissions,
          approve: e.target.id === 'allow',
          username: info.username,
        })
        location.replace(answer.redirect)
      } catch (err) {
        fail(err)
      }
    }
  } catch (e) {
    fail(e)
  }
}

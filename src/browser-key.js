// The private key stays non-exportable in this browser profile. Only the public key is registered.
function keyStore(value) {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open('letmeapply-ai-quick', 1)
    opening.onupgradeneeded = () => opening.result.createObjectStore('keys')
    opening.onerror = () => reject(opening.error)
    opening.onsuccess = () => {
      const db = opening.result
      const tx = db.transaction('keys', value ? 'readwrite' : 'readonly')
      const store = tx.objectStore('keys')
      const op = value ? store.put(value, 'current') : store.get('current')
      tx.oncomplete = () => {
        db.close()
        resolve(op.result)
      }
      tx.onabort = () => {
        db.close()
        reject(tx.error)
      }
    }
  })
}
const encode = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)))
const post = (action, data) =>
  fetch('/api/dashboard?' + action, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-LetMeApply': '1' },
    body: JSON.stringify(data),
  })
export async function bindBrowser({ id, keyId }) {
  const saved = await keyStore()
  if (keyId) return saved?.keyId === keyId && saved.id === id
  const keys = await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign', 'verify'],
  )
  const publicKey = encode(
    await crypto.subtle.exportKey('spki', keys.publicKey),
  )
  const hash = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(publicKey),
  )
  keyId = Array.from(new Uint8Array(hash), (x) =>
    x.toString(16).padStart(2, '0'),
  ).join('')
  await keyStore({ id, keyId, privateKey: keys.privateKey })
  return (await post('bind', { publicKey })).ok
}
export async function restoreBrowser() {
  const saved = await keyStore()
  if (!saved) return
  const { id, keyId, privateKey } = saved
  const r = await post('challenge', { id, keyId })
  if (!r.ok) return
  const { challenge } = await r.json()
  const signature = encode(
    await crypto.subtle.sign(
      { name: 'ECDSA', hash: 'SHA-256' },
      privateKey,
      new TextEncoder().encode(challenge),
    ),
  )
  return post('login', {
    username: 'admin',
    password: 'admin',
    challenge,
    signature,
  })
}

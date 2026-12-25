// The bookmark reads only the page it is clicked on, and only when clicked.
// Details travel after # so they never reach a server until the user saves.
export const bookmarklet = (origin) =>
  'javascript:' +
  encodeURIComponent(
    `(()=>{let j={};const f=x=>{if(!x||typeof x!='object')return;if([].concat(x['@type']).includes('JobPosting'))j=x;else Object.values(x).forEach(f)};document.querySelectorAll('script[type="application/ld+json"]').forEach(s=>{try{f(JSON.parse(s.textContent))}catch{}});const c=j.hiringOrganization,a=[].concat(j.jobLocation)[0]?.address;const t=(s,n)=>typeof s=='string'?s.slice(0,n).replace(/[\\ud800-\\udbff]$/,''):'';window.open(${JSON.stringify(origin)}+'/#add='+encodeURIComponent(JSON.stringify({url:location.href,title:t(document.title,300),role:t(j.title,200),company:t(c?.name||c,200),location:t(a?.addressLocality||a,200),text:t(String(getSelection()),5000)||t(j.description,8000)})))})()`,
  )
const line = (s) =>
  typeof s === 'string'
    ? plain(s)
        .replace(/[|[\]<>\s]+/g, ' ')
        .trim()
        .slice(0, 150)
        .trim()
    : ''
const plain = (s) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/<(br|\/p|\/li|\/div|\/h\d)\b[^>]*>/gi, '\n')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
// Turn the address into form values. Anyone can craft one, so nothing is saved
// until the user reviews the form.
export function captured(hash) {
  if (!hash.startsWith('#add=')) return null
  try {
    const v = JSON.parse(decodeURIComponent(hash.slice(5)))
    const url = new URL(v.url)
    if (!/^https?:$/.test(url.protocol)) return null
    let role = line(v.role),
      company = line(v.company),
      href = url.href
    if (/(^|\.)linkedin\.com$/.test(url.hostname)) {
      const id =
        url.searchParams.get('currentJobId') ||
        url.pathname.match(/^\/jobs\/view\/(?:.*-)?(\d+)/)?.[1]
      if (/^\d+$/.test(id || ''))
        href = 'https://www.linkedin.com/jobs/view/' + id + '/'
      const parts = String(v.title || '')
        .replace(/^\(\d+\+?\)\s*/, '')
        .split(' | ')
      if (parts.length === 3 && url.pathname.startsWith('/jobs/view/')) {
        role ||= line(parts[0])
        company ||= line(parts[1])
      }
    }
    const source = line(v.source),
      from = v.sourceUrl ? new URL(v.sourceUrl) : null
    if (from && !/^https?:$/.test(from.protocol)) return null
    return {
      ...(source && { source }),
      ...(from && { sourceUrl: from.href }),
      url: href,
      role: role || line(v.title),
      company,
      location: line(v.location),
      description:
        typeof v.text === 'string'
          ? plain(v.text)
              .replace(/\n\s*\n\s*/g, '\n\n')
              .trim()
              .slice(0, 8000)
          : '',
    }
  } catch {
    return null
  }
}

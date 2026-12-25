// The address of each page, in the same order as the page names in app.js.
// vercel.json lists the same addresses so a refresh works; a test compares them.
export const routes = [
  'dashboard',
  'applications',
  'follow-ups',
  'documents',
  'activity',
  'security',
  'kanban',
  'profile',
  'interviews',
  'analytics',
  'skill-match',
  'ai-work-log',
  'ai-connections',
  'admin',
]
export const addresses = ['login', 'signup', ...routes].map((r) => '/' + r)

# Changelog

Notable changes to LetMeApply AI are listed here, newest first.

Version numbers follow [Semantic Versioning](https://semver.org/): fixes raise the last number, new features raise the middle one, and breaking changes raise the first.

## [1.0.0] - 2026-12-31

First numbered release of the pilot.

### Job tracking

- Applications with status, notes, follow-up dates, interviews and a Kanban board.
- Warning when a company and role, or a job link, is already tracked.
- Separate links for where a job was found and where it was applied to.
- Bookmark button that opens the job form with details from the current page.
- Form history: each page of an application form, in order, with the original questions and exact answers.
- Skill match that compares the skills listed on a job with the profile, word for word.

### Profile and documents

- Reusable profile answers, including nationality, visa and work authorization.
- Saved resumes and cover letters.

### AI connections

- MCP server with 15 tools for compatible assistants. Codex and Claude setup is documented.
- OAuth with PKCE and separate read, write and resume permissions.
- Users can disconnect an assistant at any time, and changing the password disconnects all of them.

### Accounts and owner tools

- Sign-up with a username or an email address, and username changes that keep the workspace.
- Owner dashboard with sign-ins, feature usage, password reset links, a sign-up switch, account deletion and a history of owner actions.

### Website

- Public landing page with a product video.
- A separate address for every page.
- Light and dark themes.

### Known limits

- No email verification or password recovery by email. The site owner can create a reset link that lasts 24 hours.
- Users cannot yet export their data or delete their own account.
- The app does not find jobs or submit applications by itself.

[1.0.0]: https://github.com/engrshuvodas/LetMeApply-ai/releases/tag/v1.0.0

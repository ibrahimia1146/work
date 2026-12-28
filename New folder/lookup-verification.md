# Scanner lookup fix verification

- The configured Google Apps Script endpoint returned HTTP 403 with an HTML response for both GET and POST lookup probes. This indicates the deployment is private, unavailable, or otherwise not accessible from the server; it is not a valid student JSON response.
- The backend now treats that condition as a structured `source_unavailable` response instead of throwing the generic `Failed to fetch student data` error.
- The backend also returns a structured `not_found` response for a valid source with no matching student, without fabricating profile data.
- The Scanner page renders successfully in preview and shows a non-blocking camera fallback (`Camera Unavailable`) with manual/USB input instructions.
- TypeScript check passed and the focused `server/scanner.lookup.test.ts` suite passed 6/6 tests.
- Browser manual-input interaction was interrupted by the preview authentication redirect, so the not-found toast was verified by code path and unit coverage rather than an authenticated browser interaction.

# Optional Umami analytics

StudyPortal does not load a tracker unless both `VITE_UMAMI_URL` and
`VITE_UMAMI_WEBSITE_ID` are set at build time. No backend change is required.

## Local evaluation

Run `./ops/umami/start.sh` from the repository root. It generates ignored local
secrets once, then starts Umami 3.4.1 and a separate PostgreSQL 15 container.
The dashboard binds only to `127.0.0.1:3002`; PostgreSQL is not published.
Set `UMAMI_PORT` in `ops/umami/.env.local` if that port is occupied.

1. Open http://localhost:3002. Initial Umami credentials are `admin` / `umami`.
   Change these before exposing any deployment beyond localhost.
2. Add a website named `StudyPortal Local`, with domain `localhost`.
3. Copy its website UUID into your existing frontend `.env.local`:

   ```dotenv
   VITE_UMAMI_URL=http://localhost:3002
   VITE_UMAMI_WEBSITE_ID=<local-website-uuid>
   ```

4. Start the frontend using the repository's usual `./start.sh` workflow.
   Preserve existing backend/OAuth/proxy configuration. Restart Vite after
   changing analytics environment variables.
5. Navigate between pages, open a PDF, and click Download or Save As. Open
   Umami's website overview and event breakdown to see the records. A view is
   sent only after page 1's canvas render succeeds, including offline PDFs.
   Refreshing the page or opening a viewer again can produce another view.
6. Use a separate website ID for production so local tests never pollute it.

Stop analytics without deleting its data:

```sh
docker compose --env-file ops/umami/.env.local -f ops/umami/compose.yml down
```

## Collected data and event meaning

- Manual pageviews on initial load, SPA navigation, and back/forward. Repeated
  navigation to the same address does not add a pageview.
- `document_viewed`: the first page rendered in a PDF viewer. Metadata:
  `file_id`, `course_code`, `file_type`.
- `download_clicked`: a download or Save As attempt, including later failures
  and picker cancellations. Metadata: `file_id`, `course_code`, `file_type`,
  and `source` (`viewer`, `save_as`, or `file_menu`). This is not a count of
  completed downloads or files saved to disk.
- `upload_completed`: the backend acknowledged upload completion. This is a
  submission, not moderation approval. Demo-mode submissions also emit this
  event, so keep demo/local data in a separate website.

No account identification, emails, names, file names, project names, search
terms, error messages or signed object URLs are attached. Query strings and
fragments are omitted; project IDs, branch IDs and share tokens are replaced
with route placeholders. Page titles are fixed and referrers are omitted.
Umami still receives ordinary HTTP/network metadata and our explicit browser
language/screen fields. This is anonymous usage measurement, not exact
per-account daily active users. Browser blocking, Do Not Track, offline use,
and network failures can undercount events. No session replay is enabled.

The tracker is asynchronous, has a bounded startup queue, respects Do Not
Track, and cannot block app actions when its server is unavailable.

## Production deployment

This Compose setup is for local evaluation, not a public production recipe.
Host Umami behind your normal HTTPS reverse proxy, use new secrets and a strong
admin password, persist/back up its database, restrict dashboard access and
configure retention. Use a dedicated website ID and HTTPS `VITE_UMAMI_URL`, then
rebuild StudyPortal. If CSP is configured, allow the analytics origin in
`script-src` and `connect-src`. Keep dashboard/API admin tokens out of Vite env.
Update the site's privacy notice to describe the enabled analytics before
turning it on. Leave either Vite setting unset to disable collection.

## Verification

`npm test -- src/test/analytics.test.ts` covers disabled/invalid settings,
Do Not Track, startup deduplication, navigation, URL/metadata filtering and
collector failure isolation. Run the full suite and production build as well.
For end-to-end validation, inspect the local Umami database or dashboard after
using the real frontend; sending synthetic events straight to `/api/send`
alone does not validate the frontend integration.

References:
- https://docs.umami.is/docs/tracker-functions
- https://docs.umami.is/docs/tracker-configuration
- https://github.com/umami-software/umami/blob/master/docker-compose.yml

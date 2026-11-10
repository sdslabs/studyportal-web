# StudyPortal — React Web Frontend

_A React port of [StudyPortal-Web-Frontend](../StudyPortal-Web-Frontend), the Flutter web client of StudyPortal._

Same backend, same design, same pages: this project recreates the Flutter app's UI in
React for the browser. The mobile Flutter app remains the design reference — colours,
type, icons and components are carried over one-to-one, including the responsive shell.

## Stack

- **Vite + React 18 + TypeScript** — no UI framework; every widget is hand-built to
  match the Flutter originals.
- **Plain CSS** (`src/index.css`) mirrors the Flutter theme. The Flutter build runs with
  `flutter_screenutil` scaling disabled, so every `.sp`/`.w`/`.h` value maps 1:1 to CSS px.
- No router: navigation replicates the Flutter navigator semantics instead (see below).

## Layout

Identical to the Flutter client:

| Width | Navigation | Card grids |
| --- | --- | --- |
| `< 720px` | bottom bar, as on mobile | one column |
| `720–1080px` | side rail, icons only | two columns (grid formula: `floor(width / 172)`) |
| `≥ 1080px` | side rail with labels | three or more columns |

Content is centred and capped at `1160px`. Breakpoints live in
`src/theme/breakpoints.ts`.

Navigation mirrors `study_portal_main.dart`: three top-level destinations whose stacks
survive tab switches, pushed routes covering the whole window on phones but only the
content area beside the rail on wider windows, and a root navigator (e.g. Activity after
a successful request) covering everything.

## Pages

| Page(s) | Flutter source |
| --- | --- |
| Google sign-in | `google_auth_page.dart` |
| Home (+ Pinned/Recent/Bookmarked/Downloaded see-all) | `home_page.dart`, `see_all_*_page.dart` |
| Explore → Course list → Files list | `explore_flow/*` |
| Profile, Upload, Request, Activity | `profile_flow/*` |
| Report sheet, Filters sheet, dialogs | `show_report_sheet.dart`, `filters_page.dart` |

## Platform behaviour

As in the Flutter web build:

- **Sign-in** uses Google Identity Services' OAuth2 token client (script tag in
  `index.html`), exchanging the access token at `POST /auth/google` for our JWT.
  The JWT is stored locally (`x-auth-token`) and sent as a bearer token.
- **Downloads** are fetched with progress, handed to the browser's download manager,
  and remembered per-browser; the Downloads list is advisory.
- **Recent files / downloads** live in local storage, exactly like the Flutter build's
  SharedPreferences lists.
- **File opening** claims a new tab synchronously before resolving the signed S3 URL.

## Configuration

Create `.env.local` (the equivalent of the Flutter `config.json` +
`--dart-define-from-file`):

```
VITE_BACKEND_URL=https://api.example.com
```

**Demo mode:** when `VITE_BACKEND_URL` is empty the app runs against an in-browser mock
backend (`src/api/mock.ts`) with seeded IITR-style data, instant fake sign-in and
simulated uploads/downloads — so every page stays explorable without a server.

## Run

```
npm install
npm run dev        # http://localhost:5173
npm run build      # production bundle in dist/
npm run preview
```

## Project layout

```
src/
  api/            authenticated HTTP client, remote data source, mock backend
  auth/           auth state machine + Google Identity Services integration
  components/     widgets ported from lib/features/studymaterial/presentation/widgets
  navigation/     nested destination stacks + root navigator
  pages/          pages ported from .../presentation/pages
  services/       snackbar host, local storage (token/user/recent/downloads)
  store/          the BLoC cubits expressed as one React context
  theme/          constants (colours/endpoints) + breakpoints
```

Optional self-hosted usage analytics: see [docs/analytics.md](docs/analytics.md).

# CloudOps Desk

MERN foundation for an IT incident and support workspace. The initial setup
contains a Vite/React client and an Express API backed by MongoDB.

## Requirements

- Node.js 20 or newer and npm
- MongoDB running locally

## Configuration

Copy `server/.env.example` to `server/.env` and adjust values if needed. The
defaults use MongoDB at `mongodb://127.0.0.1:27017/cloudops_desk`, the API on
port `5000`, and the frontend on port `5173`.

## Install

```powershell
npm install --prefix server
npm install --prefix client
```

## Run and verify

Start the API in one terminal:

```powershell
npm --prefix server run dev
```

It connects to MongoDB before listening. Verify the API in another terminal:

```powershell
curl.exe --fail http://127.0.0.1:5000/api/health
```

The health endpoint responds with `{"status":"ok"}`.

Start the frontend in a second terminal:

```powershell
npm --prefix client run dev -- --host 127.0.0.1
```

Open `http://127.0.0.1:5173/`. Verify the production bundle with:

```powershell
npm --prefix client run build
curl.exe --fail http://127.0.0.1:5173/
```

## Project layout

- `client/src/App.jsx`: initial React Router routes and placeholder screens.
- `client/src/main.jsx`: React entry point and router setup.
- `client/src/services/api.js`: shared Axios instance targeting the API.
- `client/src/styles.css`: global styles for the starter UI.
- `client/vite.config.js`: Vite React plugin and frontend host/port.
- `server/src/server.js`: loads environment values, connects to MongoDB, then starts Express.
- `server/src/app.js`: Express middleware, API routing, and error-handler registration.
- `server/src/config/db.js`: Mongoose connection.
- `server/src/routes/healthRoutes.js`: `GET /api/health`.
- `server/src/middleware/errorMiddleware.js`: not-found and centralized error responses.
- `server/src/models/User.js`: user persistence and bcrypt password hashing.
- `server/src/config/auth.js`: JWT signing and verification configuration.
- `server/src/middleware/authMiddleware.js`: bearer authentication and role checks.
- `server/src/validators/authValidators.js`: request schema validation.
- `server/src/controllers/` and `server/src/routes/`: authentication and admin user APIs.
- `server/src/scripts/createAdmin.js`: interactive first-admin bootstrap.
- `server/test/auth.test.js`: API authentication tests using the isolated test database.
- `server/.env.example`: local environment variable template.
- `.gitignore`: excludes secrets, dependencies, and generated outputs.

## Authentication configuration

Set `JWT_SECRET` in `server/.env` to a cryptographically random value of at
least 32 bytes. For example, generate one with:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Configure `JWT_EXPIRES_IN`, `JWT_ISSUER`, and `JWT_AUDIENCE` as needed. The API
refuses to start if the JWT secret is missing or too short. Never commit
`server/.env` or paste the secret into source code.

## Authentication API

All request and response bodies use JSON. Registration accepts only `name`,
`email`, and `password`, always creates a regular `user`, and returns `201`
with `{ "token": "...", "user": { ... } }`. Login uses the same response
shape. Passwords must be at least 8 characters and at most 72 UTF-8 bytes.
Authentication endpoints are rate limited.

| Method and path | Access | Purpose |
|---|---|---|
| `POST /api/auth/register` | Public | Create a regular user |
| `POST /api/auth/login` | Public | Verify credentials and issue a JWT |
| `GET /api/auth/me` | Bearer token | Return the authenticated user's public profile |
| `GET /api/users` | Admin bearer token | List public user profiles for future assignment |

Send protected requests with `Authorization: Bearer <token>`. Tokens are
signed with HS256, expire according to `JWT_EXPIRES_IN`, and carry no role
claim; the API reloads the account and checks its current role. Error
responses use a safe `{ "error": { "message": "..." } }` shape and do not
include password data, secrets, or stack traces.

Create the initial admin through the interactive, masked CLI. It reads the
MongoDB configuration from `server/.env`, validates the entered details, and
refuses to proceed if an admin already exists:

```powershell
npm --prefix server run create-admin
```

Public registration cannot create admins. The admin CLI has no embedded
credentials; provide the account details only through its prompts.

## API tests and security audit

Tests use the dedicated `TEST_MONGODB_URI`, defaulting to
`mongodb://127.0.0.1:27017/cloudops_desk_test`. The test runner refuses to
clear a database whose name is not explicitly test-scoped or that matches
`MONGODB_URI`. Make sure MongoDB is running and do not point this setting at
development or production data.

```powershell
npm --prefix server run test
npm audit --prefix server
```

The tests cover registration and role escalation, duplicate email handling,
input validation, login, invalid and expired tokens, protected profile access,
admin-only user listing, and safe 404 responses.

## Ticket management API

All ticket endpoints require a bearer token. Ticket payloads include `title`,
`description`, `category` (`hardware`, `software`, `network`, `access`,
`cloud`, `other`), `priority` (`low`, `medium`, `high`, `critical`), `status`
(`open`, `in_progress`, `resolved`, `closed`), creator and assignee references,
resolution time, and timestamps. The server sets creator and initial status;
clients cannot set ownership or timestamps when creating a ticket.

| Method and path | Access | Purpose |
|---|---|---|
| `POST /api/tickets` | Authenticated | Create a ticket; regular users create for themselves |
| `GET /api/tickets` | Authenticated | List visible tickets with filters and pagination |
| `GET /api/tickets/:id` | Authenticated | Read a visible ticket |
| `PATCH /api/tickets/:id` | Authenticated | Update permitted ticket fields |
| `GET /api/dashboard/stats` | Authenticated | Get visibility-scoped totals and recent tickets |

`GET /api/tickets` accepts `q` (case-insensitive title/description search),
`status`, `priority`, `category`, `page` (default 1), `limit` (default 20,
maximum 100), `sort` (`createdAt`, `updatedAt`, `priority`, `status`, or
`title`), and `order` (`asc` or `desc`). The response contains `tickets` and
pagination metadata: current page, page size, total matches, and page count.
Filters and sorting are allowlisted and search strings are escaped before use.

Regular users can list and read only tickets they created or that are assigned
to them. Creators can edit title, description, category, and priority while
their own ticket is open. Assigned users can move a ticket to `in_progress` or
`resolved`; resolving it records `resolvedAt`. Admins can view and edit every
ticket, assign or unassign existing users, change status, and close tickets.
Only admins can change assignment. Unauthorized attempts do not bypass these
rules through query parameters or request body fields.

The dashboard response contains `total`, `open`, `in_progress`, `resolved`,
`closed`, and `critical` counts, `priorityDistribution` for each priority, and
the five most recently created visible tickets. Its visibility follows the
same creator/assignee scope as listing tickets.

Example create request:

```json
{
  "title": "VPN access unavailable",
  "description": "Remote access fails during login.",
  "category": "network",
  "priority": "high"
}
```

Admins assign and move a ticket to in progress with `PATCH
/api/tickets/:id` and `{"assignedTo":"<user-id>","status":"in_progress"}`.
The assignee can resolve it using `{"status":"resolved"}`; an admin can close
it using `{"status":"closed"}`.

The ticket API tests use the same test-only database guard as authentication
tests and run sequentially to avoid dropping one another's fixtures.

## React workspace

The client uses React, Vite, React Router, and the shared Axios client. Copy
`client/.env.example` to `client/.env` to configure the API URL; the default is
`http://127.0.0.1:5000/api`, matching the backend's default CORS origin
(`http://127.0.0.1:5173`). Start the backend and client in separate terminals:

```powershell
npm --prefix server run dev
npm --prefix client run dev
```

Open `http://127.0.0.1:5173/`. To verify the production frontend:

```powershell
npm --prefix client run build
```

### Frontend features

- Login and public registration use the backend's `/auth/login`,
  `/auth/register`, and `/auth/me` contracts. JWTs live only in browser
  `sessionStorage` and are sent in the Authorization bearer header. A rejected
  session clears local auth state; signing out removes the token.
- The protected application shell provides Overview and Tickets navigation.
  Admin-only assignment controls load people from `GET /users`; the frontend
  never embeds an administrator account or secret.
- The dashboard renders the server's `{ stats }` response, including status
  counts, critical count, priority distribution, and recent tickets. It
  supports manual refresh and provides loading, error, and empty states.
- Ticket search, filters, sorting, and pagination use the backend's validated
  `q`, `status`, `priority`, `category`, `page`, `limit`, `sort`, and `order`
  query parameters. Create and detail screens send only accepted fields and
  use the backend's `{ ticket }` response. Creator and assignee references
  are IDs; admin screens resolve assignee names through the users endpoint.
- Available ticket actions are shown according to the current user, ticket
  creator/assignee relationship, and status. The server remains the final
  authority and returns clear permission errors for any rejected operation.
- The interface uses an enterprise navy sidebar, light workspace, blue
  accents, responsive layouts, keyboard-visible focus states, and inline SVG
  icons without an additional icon package.

The main frontend areas are `client/src/features/auth/`,
`client/src/features/dashboard/`, and `client/src/features/tickets/`.
`client/src/contexts/AuthContext.jsx` owns session state,
`client/src/services/api.js` configures bearer transport and 401 handling,
`client/src/layout/AppShell.jsx` provides the responsive application shell,
and `client/src/components/` contains reusable route guards, badges, icons,
and feedback states.

### Phase 4 verification

Run the production build, both dependency audits, and the complete isolated
backend API suite:

```powershell
npm --prefix client run build
npm --prefix client audit
npm audit --prefix server
npm --prefix server run test
```

For browser workflow smoke checks, start MongoDB and an API configured with
the normal development `.env`, create the initial admin using the interactive
server CLI, then run both dev servers. Verify registration and login, reload
to restore a session, sign out, create a ticket, search/filter/sort/page the
ticket list, use an admin to assign it, use the assignee to update its status,
and refresh the dashboard. Also confirm that an unauthenticated visitor is
sent to login and that a non-admin cannot see admin assignment controls.

## Application Screenshots

### Login Page
![Login Page](docs/screenshots/login.png)

### Dashboard
![Dashboard](docs/screenshots/dashboard.png)

### Ticket Management
![Ticket Management](docs/screenshots/tickets.png)

### Create Ticket
![Create Ticket](docs/screenshots/create-ticket.png)


## Application Architecture

React Frontend → Axios → Express REST API → Controllers and Services → Mongoose → MongoDB

JWT authentication protects private routes, while role-based authorization controls access to ticket management operations.

## AI Development Experience - Code0

I used the Code0 VS Code extension to assist with development, application structure, implementation and testing.

| Activity | How Code0 helped | Verification and outcome |
|---|---|---|
| Project foundation | Assisted with MERN project structure, Express configuration, MongoDB integration and React setup. | Verified server startup, API health response and frontend build. |
| Authentication | Assisted with registration, login, JWT authentication, password hashing and role-based access. | Ran authentication tests covering valid and invalid credentials and protected routes. |
| Frontend development | Assisted with React components, authentication screens, dashboard and ticket management interfaces. | Verified the production build and captured screenshots of the application. |
| Testing and documentation | Assisted with API test cases, dependency checks and README documentation. | Independently ran the final test commands. All 13 backend tests passed, the frontend build succeeded and both dependency audits reported zero vulnerabilities. |

Code0 was used as a development assistant. The final application was verified through automated tests, build checks and selected application workflows.

## Known Limitations

- The application currently requires a local development setup with MongoDB.
- A publicly hosted live demo is not currently provided.
- Dashboard updates require a manual refresh.
- Automated tests primarily cover backend APIs rather than complete browser workflows.


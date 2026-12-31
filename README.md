# Project 300 - Task Manager API

A Node.js, Express, MongoDB/Mongoose, JWT task manager API for Vephla Project 300.

## Overview

The API supports:

- User registration, login, profile updates, password changes, and JWT authentication
- System categories and authenticated-user custom categories
- Owner-only projects
- Tasks with category/project references, status, priority, due dates, assignment, search, filters, sorting, pagination, and dashboard totals
- Creator-only assignment/reassignment and assignee status-only updates
- Admin user management, platform statistics, task visibility, and invalid-resource cleanup

## Tech stack

- Node.js ES modules
- Express 5
- MongoDB and Mongoose
- JWT and bcrypt
- Jest and Supertest
- Swagger/OpenAPI and Swagger UI
- Helmet and CORS

## Installation

Requirements:

- Node.js 20 or newer
- A MongoDB database
- A separate MongoDB test database ending in `_test`

```powershell
npm install
Copy-Item .env.example .env
npm start
```

Edit `.env` locally and replace placeholders. Never paste real secrets into source control or this README.

## Environment variables

| Variable | Required | Purpose |
|---|---:|---|
| `PORT` | No | HTTP port; default is `5000` |
| `MONGODB_URI` | Yes | Production/development MongoDB connection string |
| `MONGODB_TEST_URI` | Tests | Separate database URI; database name must end in `_test` |
| `JWT_SECRET` | Yes | JWT signing secret; at least 32 characters |
| `CLIENT_ORIGIN` | No | One allowed browser origin |
| `MONGODB_DNS_SERVERS` | No | Optional comma-separated DNS resolver addresses |
| `ADMIN_EMAIL` | Initial setup only | Initial admin account email |
| `ADMIN_PASSWORD` | Initial setup only | Initial admin password; at least 12 characters |
| `ADMIN_DISPLAY_NAME` | No | Initial admin display name |

Create the first admin locally or in a controlled deployment shell:

```powershell
npm run admin:create
```

This command requires `ADMIN_EMAIL` and `ADMIN_PASSWORD`.

## Running

```powershell
npm start
```

The server starts only after MongoDB connects and environment validation passes.

Health check:

```text
GET /health
```

Swagger UI:

```text
http://localhost:5000/api/docs
```

OpenAPI JSON:

```text
http://localhost:5000/api/docs/openapi.json
```

## Testing

Unit and Supertest suites:

```powershell
npm test
```

MongoDB integration suites are enabled only when `MONGODB_TEST_URI` is set. The test URI guard refuses databases whose names do not end in `_test`, preventing fallback to the development database.

Postman collection:

```text
postman/Task_Manager_API.postman_collection.json
```

Import it into Postman, set `baseUrl`, use the Login request to populate `jwtToken`, and set resource IDs after they are created. Do not save real passwords or JWT values in the exported collection.

## API base routes

| Area | Base route |
|---|---|
| Authentication/profile | `/api/auth` |
| Categories | `/api/categories` |
| Projects | `/api/projects` |
| Tasks | `/api/tasks` |
| Admin | `/api/admin` |
| Swagger | `/api/docs` |

All private routes require:

```text
Authorization: Bearer <jwt>
```

## Database design

### Relationships

- `User` 1-to-many custom `Category` records through `Category.owner`
- `User` 1-to-many `Project` records through `Project.owner`
- `User` 1-to-many `Task` records through `Task.owner` and `Task.creator`
- `Task.assignee` is optional and references one active `User`
- `Task.category` references a system or user-owned `Category`
- `Task.project` references a project owned by the task creator

### Main fields

- `User`: email, displayName, passwordHash, role, isActive, tokenVersion
- `Category`: name, owner, isSystem
- `Project`: name, description, owner
- `Task`: title, description, category, project, status, priority, dueDate, creator, owner, assignee, completedAt

`passwordHash` is excluded from normal Mongoose queries and is never returned by API responses.

## Task permissions

- Creator and owner values come from the JWT-authenticated account, never the request body.
- Creators can update task details and assign/reassign.
- Assignees can view assigned tasks and update status only.
- Regular users cannot access admin routes.
- Deactivated users are rejected by authentication middleware.
- Category/project/task reads and mutations enforce the relevant owner or creator scope.
- Search and dashboard aggregates include only owner, creator, or assignee-visible tasks.

Task statuses:

- Pending
- In Progress
- Completed
- Cancelled

Task priorities:

- Low
- Medium
- High
- Urgent

Logical priority sort order is Low, Medium, High, Urgent.

## Search, filtering, sorting, and pagination

`GET /api/tasks` supports:

- `search`: escaped regular-expression text matching title or description
- `status`
- `priority`
- `category`
- `project`
- `dueDate`
- `dueFrom`
- `dueTo`
- `overdue=true`
- `sortBy=createdAt|dueDate|priority`
- `sortDirection=asc|desc`
- `page`
- `pageSize`

Responses include `currentPage`, `pageSize`, and `total`.

Dashboard “today” boundaries use UTC. See `GET /api/tasks/dashboard`.

## Railway deployment

Create one Railway Web Service for this repository and set these service variables:

- `MONGODB_URI`
- `JWT_SECRET`
- `PORT` or let Railway supply the platform port
- `CLIENT_ORIGIN`
- Optional `MONGODB_DNS_SERVERS`

Use a separate production MongoDB database. Do not reuse the `_test` database for production. Do not add `.env` or credentials to the repository.

Start command:

```text
npm start
```

After deployment, verify `/health`, `/api/docs/openapi.json`, login, task CRUD, dashboard, and admin authorization.

## Live links

Live API URL: `<add verified Railway URL>`

Swagger UI: `<add verified Railway URL>/api/docs`

OpenAPI JSON: `<add verified Railway URL>/api/docs/openapi.json`

## Security notes

- Helmet sets security headers.
- CORS allows only `CLIENT_ORIGIN` when configured.
- Authentication endpoints use a rate limiter.
- Passwords use bcrypt hashes.
- JWT claims are checked against current user activity, role, and token version.
- Unexpected fields are rejected by feature validators.
- Internal 500 errors do not expose stack traces or internal messages.
- Search input is escaped before it is used as a regular expression.

## Access-control evidence

The test suite includes authentication, normal-user/admin role boundaries, deactivation/token invalidation, owner/creator checks, assignee status-only updates, and invalid resource handling.

Run the suite with:

```powershell
npm test
```

After live deployment, record permission test results for at least:

- Normal user cannot call admin routes
- Deactivated user is rejected
- User cannot update another user's project
- User cannot view another user's task
- Only creator can assign/reassign
- Assignee cannot change task details

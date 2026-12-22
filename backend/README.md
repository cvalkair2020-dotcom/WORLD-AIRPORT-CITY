# WORLD AIRPORT & CITY — Central backend specification

## Current deployment status

The public site is a static GitHub Pages website. Airport data is loaded from OurAirports, map tiles and nearby places use OpenStreetMap services, and saved favourites/business drafts are currently stored in the visitor's browser. There is no central database, real user account, server-side company registration, or administrator authentication yet.

This document defines the backend contract before connecting the public form. It is not a deployed backend.

## Recommended architecture

- Frontend: the existing static website on GitHub Pages.
- API: a separately hosted HTTPS service (Node.js/TypeScript or another maintained server framework).
- Database: PostgreSQL.
- Authentication: managed identity provider or secure server-side sessions; never store plaintext passwords.
- Company contact and account data must be protected by access controls and data-retention rules.

## API contract (version 1)

All endpoints are under `/api/v1`. Responses use JSON. The server must validate all fields and return suitable HTTP status codes.

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| GET | `/health` | Service health only; no secrets | Public |
| POST | `/auth/register` | Create a user account | Public, rate-limited |
| POST | `/auth/login` | Start an authenticated session | Public, rate-limited |
| POST | `/auth/logout` | End the current session | Authenticated |
| GET | `/account` | Read the current account | Authenticated |
| PATCH | `/account` | Update permitted account fields | Authenticated |
| POST | `/businesses` | Submit a company listing for review | Authenticated |
| GET | `/businesses/mine` | List the current user's listings | Authenticated |
| PATCH | `/businesses/:id` | Update an owned listing | Owner or admin |
| GET | `/businesses` | Browse approved public listings | Public |
| POST | `/businesses/:id/verification-requests` | Request document review | Owner |
| PATCH | `/admin/businesses/:id/status` | Approve, reject, or suspend a listing | Admin only |

## Initial data model

### users
- `id` UUID primary key
- `email` unique, normalized
- `password_hash` only if password authentication is selected
- `role` constrained to `business` or `admin`
- `created_at`, `updated_at`

### businesses
- `id` UUID primary key
- `owner_user_id` foreign key to users
- `name`, `city`, `country_code`
- `category` constrained to `hotel`, `taxi`, or `rental`
- `nearby_airport`, `contact`, `description`
- `status` constrained to `pending`, `approved`, `rejected`, or `suspended`
- `created_at`, `updated_at`

### verification_reviews
- `id` UUID primary key
- `business_id` foreign key
- `reviewer_user_id` foreign key to an admin user
- `document_type`, `decision`, `review_notes`, `reviewed_at`

## Security and trust requirements

1. Enforce HTTPS, secure cookies, CSRF protection where cookie sessions are used, and strict CORS allowlists.
2. Rate-limit registration, login, and public listing requests; validate and length-limit every field on the server.
3. Enforce ownership checks for every company edit. Never trust an owner ID supplied by the browser.
4. Keep secrets and database credentials in the hosting provider's secret manager, never in Git or frontend JavaScript.
5. Add audit logs for administrative status changes and verification decisions.
6. A paid featured listing may change placement only. It must never buy a safety or verification badge.
7. Safety claims require independent checks of relevant licences, insurance, operating procedures, and review evidence. Show the verification scope and review date.
8. Publish a privacy notice, retention schedule, and contact route before collecting personal data centrally.

## Frontend integration plan

1. Deploy and test the API and database separately.
2. Configure the production API base URL through a controlled build/deployment setting; do not hard-code credentials.
3. Add authenticated account screens and replace local-only company submission with the API.
4. Keep backup export/import as an owner-controlled recovery option, with clear warnings that it does not sync devices.
5. Test registration, login, authorization failures, validation, account recovery, and deletion before public launch.

## Not implemented yet

No backend service, database, account login, payment processing, identity verification, or central company synchronization is deployed by this specification. The existing local-storage form must continue to be described as device-local until the API is actually deployed and tested.

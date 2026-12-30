# Project APIs

All endpoints use JSON under /api/projects.

| Method | Path | Result |
| --- | --- | --- |
| POST | /api/projects | Create a project, HTTP 201 |
| GET | /api/projects | List projects, HTTP 200 |
| PATCH | /api/projects/:id | Update supplied fields, HTTP 200 |
| DELETE | /api/projects/:id | Delete a project, HTTP 204 |

Create requires name and key. Description defaults to an empty string.
PATCH accepts any nonempty subset of name, key and description.
Unknown fields, invalid types, empty names and malformed UUIDs return HTTP 400.
Name and key accept at most 200 characters, description at most 5000.
Keys start with a lowercase letter and contain lowercase letters, digits,
underscores or hyphens. Strings are trimmed.

Names are unique ignoring case and surrounding whitespace. Keys are unique.
Database constraints enforce uniqueness across concurrent requests.
Duplicate names or keys return HTTP 409. Deleting an audited project returns
HTTP 409 because audit retention prevents deletion. Missing projects return
HTTP 404. Unexpected database failures return a generic HTTP 500 response
with details logged on the server.

Successful create and update responses wrap the project in a data property.
Lists return a data array. Errors contain an error object with a message.

Apply migration 006 before using these endpoints. If existing project names
conflict after normalization, resolve those names before retrying migration.

## Feature flag APIs

Flags belong to the project in the URL.

| Method | Path | Result |
| --- | --- | --- |
| POST | /api/projects/:projectId/flags | Create, HTTP 201 |
| GET | /api/projects/:projectId/flags | List, HTTP 200 |
| GET | /api/projects/:projectId/flags/:id | Read, HTTP 200 |
| PATCH | /api/projects/:projectId/flags/:id | Update supplied fields, HTTP 200 |
| DELETE | /api/projects/:projectId/flags/:id | Delete, HTTP 204 |

Create requires name and key. Description defaults to an empty string.
The boolean default_state defaults to false. PATCH accepts any nonempty subset
of name, key, description and default_state. A false state and empty description
are valid updates. The default state provides the flag-level fallback value.
Environment configurations keep their own enabled and rollout settings.

Names and keys accept at most 200 characters, descriptions at most 5000.
Strings are trimmed. Names must be nonempty. Keys start with a lowercase
letter and contain lowercase letters, digits, underscores or hyphens.
Unknown fields and invalid types return HTTP 400.

Keys are unique within a project, enforced by the database even for concurrent
requests. Duplicate keys return HTTP 409. The same key is valid in another
project. Missing projects, missing flags and flags outside the URL project
return HTTP 404. Malformed UUIDs return HTTP 400.

Responses use the same data and error envelopes as project endpoints.
Audited flags are retained and deletion returns HTTP 409. Apply migration 007
before using these endpoints. Existing flags receive default_state false.

## Environment configurations

Environment endpoints are scoped to /api/projects/:projectId/environments.

| Method | Path suffix | Result |
| --- | --- | --- |
| POST | / | Create a simulated environment, HTTP 201 |
| GET | / | List project environments, HTTP 200 |
| GET | /:environmentId | Retrieve an environment, HTTP 200 |
| GET | /:environmentId/flags/:flagId | Retrieve a flag configuration, HTTP 200 |
| PATCH | /:environmentId/flags/:flagId | Save supplied configuration fields, HTTP 200 |

Create accepts a JSON object with a key of development, staging or production.
The display name is derived from the key. Each key is unique within a project.
Duplicate keys return HTTP 409. The synthetic seed includes all three
environments with checkout rollouts of 100, 50 and 25 percent respectively.

Configuration PATCH accepts a nonempty subset of enabled (boolean),
rollout_percentage (integer from 0 to 100), and targeting_rules (JSON array).
Unknown fields, invalid values and malformed UUIDs return HTTP 400.
Targeting arrays are stored for future evaluation.

Before an override is saved, GET returns the flag default state, zero rollout,
an empty targeting array, and version 0. The first PATCH persists an override
at version 1. Subsequent updates atomically increment the version and timestamp.
Omitted fields retain their current values, including during concurrent updates.
A first override inherits omitted enabled from the flag default state.
Stored overrides remain independent of subsequent flag default-state changes.

Project, environment and flag relationships are validated. Missing records
and resources belonging to another project return HTTP 404. Database composite
foreign keys also enforce project ownership. Responses use the existing data
and error envelopes.

## Feature evaluation

POST /api/evaluate accepts a JSON object with project_id and environment_id
(UUIDs), flag_key, and user_id (a nonempty string of at most 200 characters).
The environment and flag must belong to the supplied project.

Example request body

```json
{"project_id":"11111111-1111-1111-1111-111111111111","environment_id":"22222222-2222-2222-2222-222222222222","flag_key":"checkout","user_id":"user-42"}
```

Responses contain data.enabled (boolean) and data.reason.

| Reason | Meaning |
| --- | --- |
| FLAG_DEFAULT | No environment override, using the flag default |
| ENVIRONMENT_DISABLED | Environment explicitly disabled the flag |
| ROLLOUT_INCLUDED | User included in the configured rollout |
| ROLLOUT_EXCLUDED | User outside the configured rollout |
| RESOURCE_NOT_FOUND | Missing flag, environment, project, or mismatched ownership |
| INVALID_INPUT | Invalid or missing request fields |
| UNSUPPORTED_TARGETING_RULES | Nonempty or invalid targeting rules |
| INVALID_CONFIGURATION | Invalid rollout percentage |
| EVALUATION_ERROR | Database or evaluation failure |

Invalid input returns HTTP 400. Valid requests return HTTP 200, including
disabled fallback decisions. Missing resources and evaluation errors fail
closed. Unexpected errors are logged on the server.
Malformed JSON uses the centralized HTTP 400 error envelope.

An environment override takes precedence over the flag default. Enabled
overrides use rollout_percentage with stable user buckets from 0 through 99.
Zero percent excludes every user and 100 percent includes every user.
The bucket depends on project, environment, flag key and exact user ID.
Renaming the key changes assignment. Whitespace in nonempty user IDs is
preserved. Targeting rules are stored but currently fail closed during
evaluation because user attributes are outside this endpoint's input.

Run npm test from backend to build and execute the evaluation unit tests.

## Percentage rollout updates

PATCH /api/projects/:projectId/environments/:environmentId/flags/:flagId
with enabled and rollout_percentage to control a rollout.

```json
{"enabled":true,"rollout_percentage":25}
```

Percentages are integers from 0 through 100. Fractions, strings, null and
out-of-range values return HTTP 400. Zero includes no users, 100 includes
every user, and enabled false overrides every percentage.

The rollout service hashes the JSON tuple of project UUID, environment UUID,
flag key and exact user ID into a bucket from 0 through 99. UUIDs are
normalized to lowercase. A user is included when their bucket is below the
percentage. Increasing a percentage retains users already included.
A small user sample can differ from the configured population percentage.
Assignments remain stable for the same tuple. Changing the flag key,
environment or user ID can change assignment.

## Redis configuration caching

Set REDIS_URL to the local Redis connection URL. The default is
redis://127.0.0.1:6379. CACHE_TTL_SECONDS defaults to 30 and accepts integers
from 1 through 86400. Apply migration 008 before starting the updated backend.

Evaluation and stored configuration retrieval share the cache service.
Entries contain configuration data, so user decisions still run independently.
Redis connections are lazy and use bounded connection and command timeouts.
Connection failures, command failures and malformed JSON entries fall back to
PostgreSQL. Missing values are not cached. Redis is optional for API startup.

PostgreSQL triggers increment a project configuration revision whenever flags,
environments or configurations are inserted, updated or deleted. Cache keys
include that revision, project and resource identity. Changes invalidate the
project's previous cache entries logically. Old entries expire through their TTL.
A cache fill racing an update uses an older revision and cannot become visible
to reads started after the committed update. Flag renames, default changes,
deletions and updates made outside the API also advance the revision.

Each cache lookup reads the small project revision from PostgreSQL, including
on Redis hits. This preserves invalidation through Redis outages while avoiding
the more expensive configuration query on hits. PostgreSQL remains required.
A request already in progress may finish using its earlier configuration
snapshot. PostgreSQL failures continue to use the evaluation engine's disabled
fallback. Redis outage recovery is attempted on subsequent reads.

Verification covered 19 unit tests and live Redis/PostgreSQL checks for cache
hits, misses, expiration, configuration updates, and Redis shutdown fallback.
The local integration check used a portable Windows Redis test server and a
fresh temporary PostgreSQL cluster on port 5433 after the older temporary
cluster was found to have missing files.

## Audit history and rollback

Apply migration 009. Configuration inserts and updates now append audit rows
inside the same PostgreSQL transaction, with before_state, after_state,
created_at, actor and action. Direct SQL writes also use this trigger.
The initial before_state is null. Seed inserts rely on the same trigger.

Supply X-Operator-Id on configuration PATCH and rollback requests.
The fallback is LOCAL_OPERATOR_ID, then local-operator. Labels must contain
1 through 200 characters after trimming. These are caller-provided local
operator labels. They do not authenticate the caller. Direct SQL operations
without the transaction setting record the PostgreSQL role as actor.

GET /api/projects/:projectId/audit returns the most recent 100 entries,
ordered by timestamp and ID descending, using the existing data array envelope.
Missing projects return HTTP 404 and malformed IDs return HTTP 400.

POST /api/projects/:projectId/audit/:auditId/rollback accepts an empty JSON
object or no body. It restores enabled, rollout_percentage and targeting_rules
from the selected entry's after_state. Entries lacking a valid configuration
snapshot return HTTP 409. Missing entries and entries from another project
return HTTP 404.

Rollback uses the historical entry's project, environment and flag identifiers.
The live configuration retains its ID and increments its version and timestamp.
Every rollback appends a new configuration.rollback entry containing the live
before_state and restored after_state, with source_audit_id referencing the
selected history entry. Rolling back to another rollback entry is supported.

Configuration, audit insertion and cache revision changes commit together.
Failed transactions restore all three. Transaction-local operator settings
are cleared on completion. Existing revision-based cache keys invalidate
previous values after commit, including when Redis is unavailable.

To verify against a local migrated database, set DATABASE_URL, run npm run build
from backend, then run node --test tests/integration/audit.test.mjs.
The integration test creates and removes its own synthetic records.

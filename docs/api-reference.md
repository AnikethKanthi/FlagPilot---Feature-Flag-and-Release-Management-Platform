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

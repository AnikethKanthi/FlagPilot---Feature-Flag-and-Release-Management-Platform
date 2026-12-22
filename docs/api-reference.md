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

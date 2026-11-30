
# LocalLoop – Food Listing Management API

## Overview

The Food Listing Management module allows users to create,
retrieve, update and delete surplus food listings using
Node.js, Express.js and PostgreSQL.

## API Endpoints

Base URL: http://localhost:3000

| Method | Endpoint | Description | Success Status |
|---|---|---|---|
| POST | /api/listings | Create a listing | 201 |
| GET | /api/listings | Retrieve all listings | 200 |
| GET | /api/listings/:id | Retrieve one listing | 200 |
| PATCH | /api/listings/:id | Update a listing | 200 |
| DELETE | /api/listings/:id | Delete a listing | 200 |
| GET | /health | Check server status | 200 |

## Example POST Request

```json
{
    "listingName": "Fresh Bread",
    "organisationID": 1,
    "category": "Bakery",
    "quantity": 20,
    "collectionLocation": "Surabaya",
    "storageRequirements": "Keep dry",
    "allergenInformation": "Contains gluten",
    "collectionDeadline": "2027-06-10T17:00:00+07:00"
}
```

Use an existing organisation ID and a future deadline.

POST, GET by ID and PATCH return a listing object.
GET all returns a listings array.
DELETE returns a confirmation message.

## Validation and Business Rules

- Listing name must contain 1–50 characters.
- Organisation ID must refer to an existing organisation.
- Required food information cannot be empty.
- Quantity must be a positive finite number.
- Submitted collection deadlines must be in the future.
- New listings are unreserved.
- Reserved listings cannot be updated or deleted.
- PATCH supports partial updates.
- Listing ID, organisation ID and reservation status
  cannot be changed through PATCH.

## Error Responses

| Status | Meaning |
|---|---|
| 400 | Invalid request |
| 404 | Listing not found |
| 409 | Reserved listing or related record conflict |
| 500 | Internal server or database error |

## Setup

Configure PGDATABASE, PGUSER and PGPASSWORD in a local
environment file or shell environment.

Run from the repository root:

```bash
npm --prefix local-loop ci
docker compose -f local-loop/compose.yaml up -d --build
```

Apply the database schema:

```bash
docker compose -f local-loop/compose.yaml exec -T db sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "${POSTGRES_DB:-$POSTGRES_USER}"' < sql/listing_setup.sql
```

## Testing

```bash
npm --prefix local-loop test
npm --prefix local-loop run test:coverage
npm --prefix local-loop run test:integration
```

Integration tests require a running local development
database and server.

## Test Results

| Metric | Result |
|---|---:|
| Mock-based tests | 54/54 |
| Integration tests | 2/2 |
| Overall line coverage | 99.80% |
| Overall branch coverage | 98.94% |
| Listing route coverage | 100% |
| Reported dependency vulnerabilities | 0 |

## Security and Limitations

The module uses parameterised SQL queries, input validation,
database constraints and environment variables.

Authentication, organisation eligibility and ownership
authorisation remain pending group integration.

Development branch: feature/listings-wesley

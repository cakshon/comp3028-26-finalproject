
# LocalLoop – Requirements Traceability Matrix

Module: Surplus Food Listing Management

Branch: feature/listings-wesley

## Requirements

| Req ID | Req Title | SDD Filename | Test Suite ID | Test File | Responsibility | Main Branch Commit |
|---|---|---|---|---|---|---|
| REQ-01 | Create Surplus Food Listing | Software Design Document_Wesley-22174790.pdf | TS-R1 | listingCreation.test.js, listingValidation.test.js, listingIntegration.js | Wesley | Pending |
| REQ-02 | View Surplus Food Listing | Software Design Document_Wesley-22174790.pdf | TS-R2 | listingRetrieval.test.js, listingIntegration.js | Wesley | Pending |
| REQ-03 | Update Surplus Food Listing | Software Design Document_Wesley-22174790.pdf | TS-R3 | listingUpdate.test.js, listingBusinessRules.test.js, listingIntegration.js | Wesley | Pending |
| REQ-04 | Remove Surplus Food Listing | Software Design Document_Wesley-22174790.pdf | TS-R4 | listingDeletion.test.js, listingBusinessRules.test.js, listingIntegration.js | Wesley | Pending |

## Test Results

| Test Suite | Passed | Failed |
|---|---:|---:|
| Creation | 13 | 0 |
| Retrieval | 7 | 0 |
| Update | 14 | 0 |
| Deletion | 7 | 0 |
| Validation | 5 | 0 |
| Business rules | 7 | 0 |
| Health check | 1 | 0 |
| Integration | 2 | 0 |
| Total | 56 | 0 |

## Coverage

- Line coverage: 99.58%
- Branch coverage: 98.82%
- Function coverage: 92.31%
- Listing route coverage: 100%
- Test passing rate: 100%

## Outstanding Requirements

The backend CRUD operations are implemented and tested.

Authentication, organisation-specific retrieval, eligibility,
ownership authorisation, frontend deletion confirmation
and reservation-module compatibility remain pending integration.

Deletion currently uses permanent removal rather than
marking the listing as unavailable.

Main branch commit references will be added after merging.

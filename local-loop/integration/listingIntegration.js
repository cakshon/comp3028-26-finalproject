import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomInt } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const BASE_URL = process.env.LISTING_TEST_URL || 'http://localhost:3000';
const repositoryRoot = fileURLToPath(new URL('../../', import.meta.url));

// Execute SQL against the local Docker database.
function databaseQuery(query) {
    return execFileSync('docker', [
        'compose', '-f', 'local-loop/compose.yaml', 'exec', '-T', 'db', 'sh', '-c',
        'psql -qAt -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "${POSTGRES_DB:-$POSTGRES_USER}"'
    ], { cwd: repositoryRoot, input: query, encoding: 'utf8' }).trim();
}

async function apiRequest(method, path, body) {
    const options = { method, signal: AbortSignal.timeout(10000) };
    if (body !== undefined) {
        options.headers = { 'Content-Type': 'application/json' };
        options.body = JSON.stringify(body);
    }
    const response = await fetch(`${BASE_URL}${path}`, options);
    return { status: response.status, body: await response.json() };
}

function createTestOrganisation(t) {
    const organisationID = randomInt(1000000000, 2000000000);
    const result = databaseQuery(`
        INSERT INTO organisation (organisationid, organisationname, contactemail, approvalstatus)
        VALUES (${organisationID}, 'Listing Integration Test', 'listing-test@example.invalid', B'1')
        ON CONFLICT (organisationid) DO NOTHING RETURNING organisationid;
    `);
    assert.equal(result, String(organisationID));

    // Remove only temporary test records, even if a test fails.
    t.after(() => databaseQuery(`
        BEGIN;
        DELETE FROM foodlisting WHERE organisationid = ${organisationID};
        DELETE FROM organisation WHERE organisationid = ${organisationID};
        COMMIT;
    `));
    return organisationID;
}

function createListingData(organisationID) {
    return {
        listingName: 'Integration Test Bread', organisationID,
        category: 'Bakery', quantity: 20, collectionLocation: 'Surabaya',
        storageRequirements: 'Keep dry', allergenInformation: 'Contains gluten',
        collectionDeadline: new Date(Date.now() + 86400000).toISOString()
    };
}

function getDatabaseListing(listingID) {
    assert.ok(Number.isSafeInteger(listingID) && listingID > 0);
    const result = databaseQuery(`
        SELECT row_to_json(foodlisting)::text FROM foodlisting WHERE listingid = ${listingID};
    `);
    return result ? JSON.parse(result) : null;
}

// Verify the complete CRUD lifecycle and actual database persistence.
test('should create, retrieve, update and delete a real listing', async t => {
    const organisationID = createTestOrganisation(t);
    const data = createListingData(organisationID);
    const created = await apiRequest('POST', '/api/listings', data);
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const listingID = created.body.listing.listingID;
    assert.ok(Number.isInteger(listingID));
    const path = `/api/listings/${listingID}`;

    const savedListing = getDatabaseListing(listingID);
    assert.ok(savedListing);
    assert.equal(savedListing.listingname, data.listingName);
    assert.equal(savedListing.organisationid, organisationID);
    assert.equal(savedListing.category, data.category);
    assert.equal(savedListing.quantity, data.quantity);
    assert.equal(savedListing.collectionlocation, data.collectionLocation);
    assert.equal(savedListing.storagerequirements, data.storageRequirements);
    assert.equal(savedListing.allergeninformation, data.allergenInformation);
    assert.equal(Date.parse(savedListing.collectiondeadline), Date.parse(data.collectionDeadline));
    assert.equal(savedListing.reservationstatus, '0');

    const allListings = await apiRequest('GET', '/api/listings');
    assert.equal(allListings.status, 200);
    assert.ok(allListings.body.listings.some(listing => listing.listingID === listingID));

    const retrieved = await apiRequest('GET', path);
    assert.equal(retrieved.status, 200);
    assert.equal(retrieved.body.listing.listingName, data.listingName);
    assert.equal(retrieved.body.listing.quantity, data.quantity);

    const updated = await apiRequest('PATCH', path, {
        quantity: 15, listingName: 'Updated Integration Bread'
    });
    assert.equal(updated.status, 200, JSON.stringify(updated.body));
    assert.equal(updated.body.listing.quantity, 15);
    const updatedListing = getDatabaseListing(listingID);
    assert.equal(updatedListing.quantity, 15);
    assert.equal(updatedListing.listingname, 'Updated Integration Bread');
    assert.equal(updatedListing.category, data.category);
    assert.equal(updatedListing.collectionlocation, data.collectionLocation);
    assert.equal(updatedListing.allergeninformation, data.allergenInformation);

    const deleted = await apiRequest('DELETE', path);
    assert.equal(deleted.status, 200, JSON.stringify(deleted.body));
    assert.equal(getDatabaseListing(listingID), null);
    const missing = await apiRequest('GET', path);
    assert.equal(missing.status, 404);
});

// Verify that a reserved listing cannot be updated or deleted.
test('should protect a real reserved listing from updates and deletion', async t => {
    const organisationID = createTestOrganisation(t);
    const created = await apiRequest('POST', '/api/listings', createListingData(organisationID));
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const listingID = created.body.listing.listingID;
    assert.ok(Number.isSafeInteger(listingID) && listingID > 0);
    const path = `/api/listings/${listingID}`;

    databaseQuery(`UPDATE foodlisting SET reservationstatus = B'1' WHERE listingid = ${listingID};`);
    const updated = await apiRequest('PATCH', path, { quantity: 10 });
    assert.equal(updated.status, 409);
    const deleted = await apiRequest('DELETE', path);
    assert.equal(deleted.status, 409);

    const existingListing = getDatabaseListing(listingID);
    assert.ok(existingListing);
    assert.equal(existingListing.quantity, 20);
    assert.equal(existingListing.reservationstatus, '1');

    databaseQuery(`UPDATE foodlisting SET reservationstatus = B'0' WHERE listingid = ${listingID};`);
    const finalDeletion = await apiRequest('DELETE', path);
    assert.equal(finalDeletion.status, 200);
    assert.equal(getDatabaseListing(listingID), null);
});

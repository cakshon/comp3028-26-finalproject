import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomInt } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const BASE_URL = process.env.LISTING_TEST_URL || 'http://localhost:3000';
const repositoryRoot = fileURLToPath(new URL('../../', import.meta.url));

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

function createTestUser(t) {
    const userID = randomInt(1000000000, 2000000000);
    const createDate = new Date(Date.now()).toISOString();
    const result = databaseQuery(`
        INSERT INTO Users (userID, fullName, passwordHash, isAdmin, createdAt)
        VALUES (${userID}, 'Test User', 'testpasswordhash', false, ${createDate})
        ON CONFLICT (userid) DO NOTHING RETURNING userid;
    `);
    assert.equal(result, String(userID));

    t.after(() => databaseQuery(`
        BEGIN;
        DELETE FROM reservation WHERE userid = ${userID};
        DELETE FROM users WHERE userid = ${userID};
        COMMIT;
    `));
    return userID;
}

function createTestListing(t, organisationID) {
    const listingID = randomInt(1000000000, 2000000000);
    const result = databaseQuery(`
        INSERT INTO foodlisting (listingid, organisationID, listingName, reservationStatus)
        VALUES (${listingID}, ${organisationID}, 'Test Listing', B'0')
        ON CONFLICT (listingid) DO NOTHING RETURNING userid;
    `);
    assert.equal(result, String(userID));

    t.after(() => databaseQuery(`
        BEGIN;
        DELETE FROM reservation WHERE listingid = ${listingID};
        DELETE FROM foodlisting WHERE listingid = ${listingID}; 
        COMMIT;
    `));
    return listingID;
}

function createReservationData(listingID, userID){
    return {
        userID,
        listingID,
        rAddress: "123 Street",
        deliveryStatus: "Reserved",
        completedAt: null
    }
}

function getReservation(reservationID) {
    assert.ok(Number.isSafeInteger(reservationID) && reservationID > 0);
    const result = databaseQuery(`
        SELECT row_to_json(reservation)::text FROM reservation WHERE reservation = ${reservationID};
    `);
    return result ? JSON.parse(result) : null;
}

describe("Reservation CRUD Testing", async t => {
    const organisationID = createTestOrganisation(t);
    const listingID = createTestListing(t, organisationID);
    const userID = createTestUser(t);
    const reservationData = createReservationData(listingID, userID);
    let reservationID;
    
    test("Create reservation record", async () => {
        const created = await apiRequest("POST", `/api/listings/${listingID}/reserve`, reservationData);
        assert.equal(created.status, 201, JSON.stringify(created.body));
        reservationID = created.body.reservationID;
        assert.ok(Number.isInteger(listingID));
    });

    test("Retrieve reservation record", async () => {
        const savedReservation = getReservation(reservationID);
        assert.ok(savedReservation);
        assert.equal(savedReservation.userID, reservationData.userID);
        assert.equal(savedReservation.listingID, reservationData.listingID);
        assert.equal(savedReservation.rAddress, reservationData.rAddress);
        assert.equal(savedReservation.deliveryStatus, reservationData.deliveryStatus);
        assert.equal(savedReservation.completedAt, null);

        // From path
        const retrievedReservation = await apiRequest('GET', `api/reservations/${reservationID}`);
        assert.equal(retrievedReservation.status, 200);
        assert.equal(retrievedReservation.body.reservationID, reservationID);
    });

    test("Update reservation record (Confirmed)", async () => {
        const confirmed = await apiRequest('PATCH', `api/reservations/${reservationID}/confirm`);
        assert.equal(confirmed.status, 200, JSON.stringify(confirmed.body));
        assert.equal(confirmed.body.deliveryStatus, "Confirmed");
        const confirmedReservation = getReservation(reservationID);
        assert.equal(confirmedReservation.deliveryStatus, "Confirmed");
    });

    test("Update reservation record (Complete)", async () => {
        const completed = await apiRequest('PATCH', `api/reservations/${reservationID}/close`);
        assert.equal(completed.status, 200, JSON.stringify(completed.body));
        assert.equal(completed.body.deliveryStatus, "Complete");
        const completedReservation = getReservation(reservationID);
        assert.equal(completedReservation.deliveryStatus, "Complete");
    });

    test("Delete reservation record", async () => {
        // New reserved
        const created = await apiRequest("POST", `/api/listings/${listingID}/reserve`, reservationData);
        assert.equal(created.status, 201, JSON.stringify(created.body));
        const nReservationID = created.body.reservationID;
        assert.ok(Number.isInteger(listingID));

        const deleted = await apiRequest('DELETE', `api/reservations/${nReservationID}`);
        assert.equal(deleted.status, 200, JSON.stringify(deleted.body));
        assert.equal(getReservation(nReservationID), null);
        const noMatch = await apiRequest('GET', `api/reservations/${nReservationID}`);
        assert.equal(noMatch.status, 404);
    });
});

test("Block deletion of confirmed/completed reservation", async t => {
    const organisationID = createTestOrganisation(t);
    const listingID = createTestListing(t, organisationID);
    const userID = createTestUser(t);
    const reservationData = createReservationData(listingID, userID);

    // Create reservation
    const created = await apiRequest("POST", `/api/listings/${listingID}/reserve`, reservationData);
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const reservationID = created.body.reservationID;
    assert.ok(Number.isInteger(listingID));

    // Confirm reservation
    const confirmed = await apiRequest('PATCH', `api/reservations/${reservationID}/confirm`);
    assert.equal(confirmed.status, 200, JSON.stringify(confirmed.body));
    assert.equal(confirmed.body.deliveryStatus, "Confirmed");
    const confirmedReservation = getReservation(reservationID);
    assert.equal(confirmedReservation.deliveryStatus, "Confirmed");

    // Try delete confirmed
    const deleteConfirmed = await apiRequest('DELETE', `api/reservations/${reservationID}`);
    assert.equal(deleteConfirmed.status, 409);
    assert.equal(deleteConfirmed.body.message, "A confirmed/completed reservation cannot be deleted.");

    // Complete reservation
    const completed = await apiRequest('PATCH', `api/reservations/${reservationID}/close`);
    assert.equal(completed.status, 200, JSON.stringify(completed.body));
    assert.equal(completed.body.deliveryStatus, "Complete");
    const completedReservation = getReservation(reservationID);
    assert.equal(completedReservation.deliveryStatus, "Complete");

    // Try delete confirmed
    const deleteCompleted = await apiRequest('DELETE', `api/reservations/${reservationID}`);
    assert.equal(deleteCompleted.status, 409);
    assert.equal(deleteCompleted.body.message, "A confirmed/completed reservation cannot be deleted.");
})
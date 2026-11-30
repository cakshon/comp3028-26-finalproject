import { describe, test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

// Mock the database
const sql = mock.fn();

mock.module(new URL('../src/models/db.js', import.meta.url), { exports: { default: sql } });

const { default: app } = await import('../src/app.js');

// Generate sample listing data
function sampleListing() {
    return {
        listingID: 1,
        organisationID: 1,
        listingName: 'Fresh Bread',
        category: 'Bakery',
        quantity: 20,
        collectionLocation: 'Surabaya',
        storageRequirements: 'Room temperature',
        allergenInformation: 'Contains gluten',
        collectionDeadline: new Date(Date.now() + 86400000).toISOString(),
        reservationStatus: '0'
    };
}

describe('PATCH /api/listings/:id', () => {
    beforeEach(() => {
        sql.mock.resetCalls();

        sql.mock.mockImplementation(async () => { throw new Error('Unexpected database call'); });
    });

    test('should update complete listing information', async () => {
        const data = {
            listingName: 'Updated Bread',
            category: 'Bakery Products',
            quantity: 30,
            collectionLocation: 'West Surabaya',
            storageRequirements: 'Keep dry',
            allergenInformation: 'Contains wheat',
            collectionDeadline: new Date(Date.now() + 86400000).toISOString()
        };

        const listing = {
            ...sampleListing(),
            ...data
        };

        sql.mock.mockImplementation(async () => [listing]);

        const response = await request(app).patch('/api/listings/1').send(data);

        assert.equal(response.status, 200);
        assert.deepEqual(response.body, { listing });
        assert.equal(sql.mock.callCount(), 1);

        assert.deepEqual(
            sql.mock.calls[0].arguments.slice(1),
            [
                data.listingName,
                data.category,
                data.quantity,
                data.collectionLocation,
                data.storageRequirements,
                data.allergenInformation,
                data.collectionDeadline,
                1
            ]
        );
    });

    test('should update only the listing name', async () => {
        const listing = {
            ...sampleListing(),
            listingName: 'Updated Bread'
        };

        sql.mock.mockImplementation(async () => [listing]);

        const response = await request(app).patch('/api/listings/1').send({ listingName: '  Updated Bread  ' });

        assert.equal(response.status, 200);
        assert.deepEqual(response.body, { listing });

        assert.deepEqual(sql.mock.calls[0].arguments.slice(1), ['Updated Bread', null, null, null, null, null, null, 1]);
    });

    test('should update only the quantity', async () => {
        const listing = {
            ...sampleListing(),
            quantity: 15
        };

        sql.mock.mockImplementation(async () => [listing]);

        const response = await request(app).patch('/api/listings/1').send({ quantity: 15 });

        assert.equal(response.status, 200);
        assert.deepEqual(response.body, { listing });

        assert.deepEqual(sql.mock.calls[0].arguments.slice(1), [null, null, 15, null, null, null, null, 1]);
    });

    test('should reject empty update information', async () => {
        const response = await request(app).patch('/api/listings/1').send({});

        assert.equal(response.status, 400);
        assert.equal(response.body.message, 'No listing information provided.');

        assert.equal(sql.mock.callCount(), 0);
    });

    test('should reject invalid listing names', async () => {
        for (const listingName of ['', '   ', null, 123]) {
            const response = await request(app).patch('/api/listings/1').send({ listingName });

            assert.equal(response.status, 400);
        }

        assert.equal(sql.mock.callCount(), 0);
    });

    test('should reject a listing name that is too long', async () => {
        const response = await request(app).patch('/api/listings/1').send({ listingName: 'a'.repeat(51) });

        assert.equal(response.status, 400);
        assert.equal(sql.mock.callCount(), 0);
    });

    test('should reject invalid listing IDs', async () => {
        for (const id of ['0', '-1', 'abc', '1.5', '2147483648']) {
            const response = await request(app).patch(`/api/listings/${id}`).send({ listingName: 'Updated Bread' });

            assert.equal(response.status, 400);
        }

        assert.equal(sql.mock.callCount(), 0);
    });

    test('should return 404 if listing does not exist', async () => {
        sql.mock.mockImplementation(async () => []);

        const response = await request(app).patch('/api/listings/999').send({ listingName: 'Updated Bread' });

        assert.equal(response.status, 404);
        assert.equal(response.body.message, 'Listing not found.');
    });

    test('should handle database errors', async (t) => {
        t.mock.method(console, 'error', () => {});

        sql.mock.mockImplementation(async () => { throw new Error('Database error'); });

        const response = await request(app).patch('/api/listings/1').send({ listingName: 'Updated Bread' });

        assert.equal(response.status, 500);
        assert.equal(response.body.message, 'Unable to update listing.');
    });

    test('should reject invalid food information', async () => {
        const fields = [
            'category',
            'collectionLocation',
            'storageRequirements',
            'allergenInformation'
        ];

        for (const field of fields) {
            for (const value of ['', '   ', null, 123]) {
                const response = await request(app).patch('/api/listings/1').send({ [field]: value });

                assert.equal(response.status, 400);
            }
        }

        assert.equal(sql.mock.callCount(), 0);
    });

    test('should reject invalid quantities', async () => {
        for (const quantity of [0, -1, '10', null]) {
            const response = await request(app).patch('/api/listings/1').send({ quantity });

            assert.equal(response.status, 400);
        }

        assert.equal(sql.mock.callCount(), 0);
    });

    test('should reject invalid collection deadlines', async () => {
        const deadlines = [
            'invalid-date',
            null,
            new Date(Date.now() - 86400000).toISOString()
        ];

        for (const collectionDeadline of deadlines) {
            const response = await request(app).patch('/api/listings/1').send({ collectionDeadline });

            assert.equal(response.status, 400);
        }

        assert.equal(sql.mock.callCount(), 0);
    });

    test('should reject fields that cannot be updated', async () => {
        const fields = [
            'listingID',
            'organisationID',
            'reservationStatus',
            'unknownField'
        ];

        for (const field of fields) {
            const response = await request(app).patch('/api/listings/1').send({ [field]: 2 });

            assert.equal(response.status, 400);
            assert.equal(response.body.message, `${field} cannot be updated.`);
        }

        assert.equal(sql.mock.callCount(), 0);
    });

    test('should reject a request without a body', async () => {
        const response = await request(app).patch('/api/listings/1');

        assert.equal(response.status, 400);
        assert.equal(sql.mock.callCount(), 0);
    });
});

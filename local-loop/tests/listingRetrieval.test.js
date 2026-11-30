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

beforeEach(() => {
    sql.mock.resetCalls();

    sql.mock.mockImplementation(async () => { throw new Error('Unexpected database call'); });
});

describe('GET /api/listings', () => {
    test('should retrieve all complete food listings', async () => {
        const listings = [
            {
                ...sampleListing(),
                listingID: 2,
                listingName: 'Fresh Rice',
                category: 'Grains'
            },
            sampleListing()
        ];

        sql.mock.mockImplementation(async () => listings);

        const response = await request(app).get('/api/listings');

        assert.equal(response.status, 200);
        assert.deepEqual(response.body, { listings });
        assert.equal(sql.mock.callCount(), 1);

        // Verify that the SQL includes the additional fields
        const query = sql.mock.calls[0].arguments[0].join(' ');

        for (const field of [
            'category',
            'quantity',
            'collectionlocation',
            'storagerequirements',
            'allergeninformation',
            'collectiondeadline'
        ]) {
            assert.ok(query.includes(field));
        }
    });

    test('should return an empty array when no listings exist', async () => {
        sql.mock.mockImplementation(async () => []);

        const response = await request(app).get('/api/listings');

        assert.equal(response.status, 200);
        assert.deepEqual(response.body, {
            listings: []
        });
    });

    test('should handle database errors', async (t) => {
        t.mock.method(console, 'error', () => {});

        sql.mock.mockImplementation(async () => { throw new Error('Database error'); });

        const response = await request(app).get('/api/listings');

        assert.equal(response.status, 500);
        assert.equal(response.body.message, 'Unable to retrieve listings.');
    });
});

describe('GET /api/listings/:id', () => {
    test('should retrieve an individual food listing', async () => {
        const listing = sampleListing();

        sql.mock.mockImplementation(async () => [listing]);

        const response = await request(app).get('/api/listings/1');

        assert.equal(response.status, 200);
        assert.deepEqual(response.body, { listing });

        assert.equal(sql.mock.callCount(), 1);
        assert.equal(sql.mock.calls[0].arguments[1], 1);

        const query = sql.mock.calls[0].arguments[0].join(' ');

        assert.ok(query.includes('WHERE listingid'));
    });

    test('should reject invalid listing IDs', async () => {
        for (const id of ['0', '-1', 'abc', '1.5', '2147483648']) {
            const response = await request(app).get(`/api/listings/${id}`);

            assert.equal(response.status, 400);
            assert.equal(response.body.message, 'Invalid listing ID.');
        }

        assert.equal(sql.mock.callCount(), 0);
    });

    test('should return 404 if listing does not exist', async () => {
        sql.mock.mockImplementation(async () => []);

        const response = await request(app).get('/api/listings/999');

        assert.equal(response.status, 404);
        assert.equal(response.body.message, 'Listing not found.');
    });

    test('should handle individual listing database errors', async (t) => {
        t.mock.method(console, 'error', () => {});

        sql.mock.mockImplementation(async () => { throw new Error('Database error'); });

        const response = await request(app).get('/api/listings/1');

        assert.equal(response.status, 500);
        assert.equal(response.body.message, 'Unable to retrieve listing.');
    });
});

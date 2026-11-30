
import { describe, test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

const sql = mock.fn();

mock.module(new URL('../src/models/db.js', import.meta.url), {
    exports: {
        default: sql
    }
});

const { default: app } = await import('../src/app.js');

describe('GET /api/listings', () => {

    beforeEach(() => {
        sql.mock.resetCalls();
        sql.mock.mockImplementation(async () => {
            throw new Error('Unexpected database call');
        });
    });

    // Test 1: Retrieve existing listings
    test('should retrieve all food listings', async () => {
        const listings = [
            {
                listingID: 2,
                organisationID: 1,
                listingName: 'Fresh Rice',
                reservationStatus: '0'
            },
            {
                listingID: 1,
                organisationID: 1,
                listingName: 'Fresh Bread',
                reservationStatus: '0'
            }
        ];

        sql.mock.mockImplementation(async () => listings);

        const response = await request(app)
            .get('/api/listings');

        assert.equal(response.status, 200);
        assert.deepEqual(response.body, { listings });
        assert.equal(sql.mock.callCount(), 1);
    });

    // Test 2: No listings exist
    test('should return an empty array when no listings exist', async () => {
        sql.mock.mockImplementation(async () => []);

        const response = await request(app)
            .get('/api/listings');

        assert.equal(response.status, 200);
        assert.deepEqual(response.body, {
            listings: []
        });
    });

    // Test 3: Handle database errors
    test('should handle database errors', async (t) => {
        t.mock.method(console, 'error', () => {});

        sql.mock.mockImplementation(async () => {
            throw new Error('Database error');
        });

        const response = await request(app)
            .get('/api/listings');

        assert.equal(response.status, 500);
        assert.equal(
            response.body.message,
            'Unable to retrieve listings.'
        );
    });

});

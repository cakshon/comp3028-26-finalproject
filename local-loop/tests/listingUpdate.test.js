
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

describe('PATCH /api/listings/:id', () => {

    beforeEach(() => {
        sql.mock.resetCalls();
        sql.mock.mockImplementation(async () => {
            throw new Error('Unexpected database call');
        });
    });

    // Test 1: Successfully update a listing
    test('should update a listing successfully', async () => {
        const listing = {
            listingID: 1,
            organisationID: 1,
            listingName: 'Updated Bread',
            reservationStatus: '0'
        };

        sql.mock.mockImplementation(async () => [listing]);

        const response = await request(app)
            .patch('/api/listings/1')
            .send({
                listingName: '  Updated Bread  '
            });

        assert.equal(response.status, 200);
        assert.deepEqual(response.body, { listing });
        assert.equal(sql.mock.callCount(), 1);

        assert.deepEqual(
            sql.mock.calls[0].arguments.slice(1),
            ['Updated Bread', 1]
        );
    });

    // Test 2: Missing listing name
    test('should reject a missing listing name', async () => {
        const response = await request(app)
            .patch('/api/listings/1')
            .send({});

        assert.equal(response.status, 400);
        assert.equal(sql.mock.callCount(), 0);
    });

    // Test 3: Empty listing name
    test('should reject an empty listing name', async () => {
        const response = await request(app)
            .patch('/api/listings/1')
            .send({
                listingName: ''
            });

        assert.equal(response.status, 400);
        assert.equal(sql.mock.callCount(), 0);
    });

    // Test 4: Listing name is too long
    test('should reject a listing name that is too long', async () => {
        const response = await request(app)
            .patch('/api/listings/1')
            .send({
                listingName: 'a'.repeat(51)
            });

        assert.equal(response.status, 400);
        assert.equal(sql.mock.callCount(), 0);
    });

    // Test 5: Negative listing ID
    test('should reject a negative listing ID', async () => {
        const response = await request(app)
            .patch('/api/listings/-1')
            .send({
                listingName: 'Updated Bread'
            });

        assert.equal(response.status, 400);
        assert.equal(sql.mock.callCount(), 0);
    });

    // Test 6: Nonnumeric listing ID
    test('should reject a nonnumeric listing ID', async () => {
        const response = await request(app)
            .patch('/api/listings/abc')
            .send({
                listingName: 'Updated Bread'
            });

        assert.equal(response.status, 400);
        assert.equal(sql.mock.callCount(), 0);
    });

    // Test 7: Listing does not exist
    test('should return 404 if listing does not exist', async () => {
        sql.mock.mockImplementation(async () => []);

        const response = await request(app)
            .patch('/api/listings/999')
            .send({
                listingName: 'Updated Bread'
            });

        assert.equal(response.status, 404);
        assert.equal(
            response.body.message,
            'Listing not found.'
        );
    });

    // Test 8: Handle database errors
    test('should handle database errors', async (t) => {
        t.mock.method(console, 'error', () => {});

        sql.mock.mockImplementation(async () => {
            throw new Error('Database error');
        });

        const response = await request(app)
            .patch('/api/listings/1')
            .send({
                listingName: 'Updated Bread'
            });

        assert.equal(response.status, 500);
        assert.equal(
            response.body.message,
            'Unable to update listing.'
        );
    });

});

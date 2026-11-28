
import { describe, test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

// Mock the database
const sql = mock.fn();

mock.module(new URL('../src/models/db.js', import.meta.url), {
    exports: {
        default: sql
    }
});

const { default: app } = await import('../src/app.js');

describe('DELETE /api/listings/:id', () => {

    beforeEach(() => {
        sql.mock.resetCalls();
        sql.mock.mockImplementation(async () => {
            throw new Error('Unexpected database call');
        });
    });

    // Test 1: Successfully delete a listing
    test('should delete a listing successfully', async () => {
        sql.mock.mockImplementation(async () => [
            { listingid: 1 }
        ]);

        const response = await request(app)
            .delete('/api/listings/1');

        assert.equal(response.status, 200);
        assert.equal(
            response.body.message,
            'Listing deleted successfully.'
        );

        assert.equal(sql.mock.callCount(), 1);
        assert.equal(sql.mock.calls[0].arguments[1], 1);
    });

    // Test 2: Reject a negative listing ID
    test('should reject a negative listing ID', async () => {
        const response = await request(app)
            .delete('/api/listings/-1');

        assert.equal(response.status, 400);
        assert.equal(sql.mock.callCount(), 0);
    });

    // Test 3: Reject a nonnumeric listing ID
    test('should reject a nonnumeric listing ID', async () => {
        const response = await request(app)
            .delete('/api/listings/abc');

        assert.equal(response.status, 400);
        assert.equal(sql.mock.callCount(), 0);
    });

    // Test 4: Reject zero as a listing ID
    test('should reject a zero listing ID', async () => {
        const response = await request(app)
            .delete('/api/listings/0');

        assert.equal(response.status, 400);
        assert.equal(sql.mock.callCount(), 0);
    });

    // Test 5: Listing does not exist
    test('should return 404 if listing does not exist', async () => {
        sql.mock.mockImplementation(async () => []);

        const response = await request(app)
            .delete('/api/listings/999');

        assert.equal(response.status, 404);
        assert.equal(
            response.body.message,
            'Listing not found.'
        );
    });

    // Test 6: Listing has related records
    test('should reject deletion when related records exist', async () => {
        sql.mock.mockImplementation(async () => {
            throw { code: '23503' };
        });

        const response = await request(app)
            .delete('/api/listings/1');

        assert.equal(response.status, 409);
        assert.equal(
            response.body.message,
            'Listing has related records and cannot be deleted.'
        );
    });

    // Test 7: Handle database errors
    test('should handle database errors', async (t) => {
        t.mock.method(console, 'error', () => {});

        sql.mock.mockImplementation(async () => {
            throw new Error('Database error');
        });

        const response = await request(app)
            .delete('/api/listings/1');

        assert.equal(response.status, 500);
        assert.equal(
            response.body.message,
            'Unable to delete listing.'
        );
    });

});

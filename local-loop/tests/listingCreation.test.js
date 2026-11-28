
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

describe('POST /api/listings', () => {

    beforeEach(() => {
        sql.mock.resetCalls();
        sql.mock.mockImplementation(async () => {
            throw new Error('Unexpected database call');
        });
    });

    // Test 1: Successfully create a listing
    test('should create a listing successfully', async () => {
        const listing = {
            listingID: 1,
            organisationID: 1,
            listingName: 'Fresh Bread',
            reservationStatus: '0'
        };

        sql.mock.mockImplementation(async () => [listing]);

        const response = await request(app)
            .post('/api/listings')
            .send({
                listingName: '  Fresh Bread  ',
                organisationID: 1
            });

        assert.equal(response.status, 201);
        assert.deepEqual(response.body, { listing });
        assert.equal(sql.mock.callCount(), 1);

        assert.deepEqual(
            sql.mock.calls[0].arguments.slice(1),
            ['Fresh Bread', 1]
        );
    });

    // Test 2: Reject an empty listing name
    test('should reject an empty listing name', async () => {
        const response = await request(app)
            .post('/api/listings')
            .send({
                listingName: '',
                organisationID: 1
            });

        assert.equal(response.status, 400);
        assert.equal(sql.mock.callCount(), 0);
    });

    // Test 3: Reject a listing name exceeding 50 characters
    test('should reject a listing name that is too long', async () => {
        const response = await request(app)
            .post('/api/listings')
            .send({
                listingName: 'a'.repeat(51),
                organisationID: 1
            });

        assert.equal(response.status, 400);
        assert.equal(sql.mock.callCount(), 0);
    });

    // Test 4: Reject zero organisation ID
    test('should reject zero organisation ID', async () => {
        const response = await request(app)
            .post('/api/listings')
            .send({
                listingName: 'Fresh Bread',
                organisationID: 0
            });

        assert.equal(response.status, 400);
        assert.equal(sql.mock.callCount(), 0);
    });

    // Test 5: Reject organisation ID supplied as text
    test('should reject organisation ID supplied as text', async () => {
        const response = await request(app)
            .post('/api/listings')
            .send({
                listingName: 'Fresh Bread',
                organisationID: '1'
            });

        assert.equal(response.status, 400);
        assert.equal(sql.mock.callCount(), 0);
    });

    // Test 6: Organisation does not exist
    test('should reject an organisation that does not exist', async () => {
        sql.mock.mockImplementation(async () => {
            throw { code: '23503' };
        });

        const response = await request(app)
            .post('/api/listings')
            .send({
                listingName: 'Fresh Bread',
                organisationID: 999999
            });

        assert.equal(response.status, 400);
        assert.equal(
            response.body.message,
            'Organisation does not exist.'
        );
    });

    // Test 7: Handle database errors
    test('should handle database errors', async (t) => {
        t.mock.method(console, 'error', () => {});

        sql.mock.mockImplementation(async () => {
            throw new Error('Database error');
        });

        const response = await request(app)
            .post('/api/listings')
            .send({
                listingName: 'Fresh Bread',
                organisationID: 1
            });

        assert.equal(response.status, 500);
        assert.equal(
            response.body.message,
            'Unable to create listing.'
        );
    });

});

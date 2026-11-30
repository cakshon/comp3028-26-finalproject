import { describe, test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

// Mock PostgreSQL database
const sql = mock.fn();

mock.module(new URL('../src/models/db.js', import.meta.url), { exports: { default: sql } });

const { default: app } = await import('../src/app.js');

describe('Food listing business rules', () => {
    beforeEach(() => {
        sql.mock.resetCalls();

        sql.mock.mockImplementation(async () => { throw new Error('Unexpected database call'); });
    });

    test('should allow updating an unreserved listing', async () => {
        const listing = {
            listingID: 1,
            organisationID: 1,
            listingName: 'Updated Bread',
            reservationStatus: '0'
        };

        sql.mock.mockImplementation(async () => [listing]);

        const response = await request(app).patch('/api/listings/1').send({ listingName: 'Updated Bread' });

        assert.equal(response.status, 200);
        assert.deepEqual(response.body, { listing });
        assert.equal(sql.mock.callCount(), 1);

        const query = sql.mock.calls[0].arguments[0].join(' ');

        assert.ok(query.includes("reservationstatus = B'0'"));
    });

    test('should reject updating a reserved listing', async () => {
        const results = [
            [],
            [{ listingid: 1 }]
        ];

        sql.mock.mockImplementation(async () => results.shift());

        const response = await request(app).patch('/api/listings/1').send({ quantity: 15 });

        assert.equal(response.status, 409);

        assert.equal(response.body.message, 'Reserved listings cannot be updated.');

        assert.equal(sql.mock.callCount(), 2);
    });

    test('should allow deleting an unreserved listing', async () => {
        sql.mock.mockImplementation(async () => [{ listingid: 1 }]);

        const response = await request(app).delete('/api/listings/1');

        assert.equal(response.status, 200);

        assert.equal(response.body.message, 'Listing deleted successfully.');

        assert.equal(sql.mock.callCount(), 1);

        const query = sql.mock.calls[0].arguments[0].join(' ');

        assert.ok(query.includes("reservationstatus = B'0'"));
    });

    test('should reject deleting a reserved listing', async () => {
        const results = [
            [],
            [{ listingid: 1 }]
        ];

        sql.mock.mockImplementation(async () => results.shift());

        const response = await request(app).delete('/api/listings/1');

        assert.equal(response.status, 409);

        assert.equal(response.body.message, 'Reserved listings cannot be deleted.');

        assert.equal(sql.mock.callCount(), 2);
    });

    test('should allow setting a new future collection deadline', async () => {
        const collectionDeadline = new Date(Date.now() + 86400000).toISOString();

        const listing = {
            listingID: 1,
            collectionDeadline,
            reservationStatus: '0'
        };

        sql.mock.mockImplementation(async () => [listing]);

        const response = await request(app).patch('/api/listings/1').send({ collectionDeadline });

        assert.equal(response.status, 200);
        assert.deepEqual(response.body, { listing });

        assert.equal(sql.mock.calls[0].arguments[7], collectionDeadline);
    });

    test('should reject changing a deadline to a past date', async () => {
        const response = await request(app).patch('/api/listings/1')
            .send({ collectionDeadline: new Date(Date.now() - 86400000).toISOString() });

        assert.equal(response.status, 400);
        assert.equal(sql.mock.callCount(), 0);
    });

    test('should reject direct changes to reservation status', async () => {
        const response = await request(app).patch('/api/listings/1').send({ reservationStatus: '0' });

        assert.equal(response.status, 400);
        assert.equal(sql.mock.callCount(), 0);
    });
});

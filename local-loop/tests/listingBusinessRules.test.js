import { describe, test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import jwt from 'jsonwebtoken';

process.env.JWT_SECRET = 'test-only-secret-that-is-at-least-32-characters';

function organisationCookie(organisationID = 1) {
    const token = jwt.sign(
        { organisationID, role: 'organisation' },
        process.env.JWT_SECRET,
        {
            algorithm: 'HS256',
            issuer: 'local-loop',
            audience: 'local-loop-api',
            expiresIn: '3m'
        }
    );
    return `token=${token}`;
}

function mockDatabaseResults(sql, ...results) {
    let resultIndex = 0;
    sql.mock.mockImplementation(async () => {
        if (resultIndex >= results.length) {
            throw new Error('Unexpected database call');
        }
        const result = results[resultIndex++];
        if (result instanceof Error || (result && !Array.isArray(result) && result.code)) {
            throw result;
        }
        return result;
    });
}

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

        mockDatabaseResults(sql, [listing]);

        const response = await request(app).patch('/api/listings/1')
            .set('Cookie', organisationCookie())
            .send({ listingName: 'Updated Bread' });

        assert.equal(response.status, 200);
        assert.deepEqual(response.body, { listing });
        assert.equal(sql.mock.callCount(), 1);

        const query = sql.mock.calls[0].arguments[0].join(' ');

        assert.ok(query.includes("reservationstatus = B'0'"));
        assert.ok(query.includes('approvalstatus = TRUE'));
    });

    test('should reject updating a reserved listing', async () => {
        const results = [
            [],
            [{ listingid: 1, organisationID: 1 }],
            [{ approvalStatus: true }]
        ];

        mockDatabaseResults(sql, ...results);

        const response = await request(app).patch('/api/listings/1')
            .set('Cookie', organisationCookie())
            .send({ quantity: 15 });

        assert.equal(response.status, 409);

        assert.equal(response.body.message, 'Reserved listings cannot be updated.');

        assert.equal(sql.mock.callCount(), 3);
    });

    test('should allow deleting an unreserved listing', async () => {
        mockDatabaseResults(sql, [{ listingid: 1 }]);

        const response = await request(app).delete('/api/listings/1')
            .set('Cookie', organisationCookie());

        assert.equal(response.status, 200);

        assert.equal(response.body.message, 'Listing deleted successfully.');

        assert.equal(sql.mock.callCount(), 1);

        const query = sql.mock.calls[0].arguments[0].join(' ');

        assert.ok(query.includes("reservationstatus = B'0'"));
        assert.ok(query.includes('approvalstatus = TRUE'));
    });

    test('should reject deleting a reserved listing', async () => {
        const results = [
            [],
            [{ listingid: 1, organisationID: 1 }],
            [{ approvalStatus: true }]
        ];

        mockDatabaseResults(sql, ...results);

        const response = await request(app).delete('/api/listings/1')
            .set('Cookie', organisationCookie());

        assert.equal(response.status, 409);

        assert.equal(response.body.message, 'Reserved listings cannot be deleted.');

        assert.equal(sql.mock.callCount(), 3);
    });

    test('should block all listing writes from an unapproved organisation', async () => {
        mockDatabaseResults(
            sql,
            [],
            [{ approvalStatus: false }],
            [],
            [{ listingid: 1, organisationID: 1 }],
            [{ approvalStatus: false }],
            [],
            [{ listingid: 1, organisationID: 1 }],
            [{ approvalStatus: false }]
        );

        const cookie = organisationCookie();
        const listing = {
            listingName: 'Fresh Bread',
            organisationID: 1,
            category: 'Bakery',
            quantity: 20,
            collectionLocation: 'Surabaya',
            storageRequirements: 'Room temperature',
            allergenInformation: 'Contains gluten',
            collectionDeadline: new Date(Date.now() + 86400000).toISOString()
        };

        const createResponse = await request(app)
            .post('/api/listings')
            .set('Cookie', cookie)
            .send(listing);
        const updateResponse = await request(app)
            .patch('/api/listings/1')
            .set('Cookie', cookie)
            .send({ quantity: 15 });
        const deleteResponse = await request(app)
            .delete('/api/listings/1')
            .set('Cookie', cookie);

        for (const response of [createResponse, updateResponse, deleteResponse]) {
            assert.equal(response.status, 403);
            assert.equal(response.body.error, 'Organisation approval is required to manage listings.');
        }
        assert.equal(sql.mock.callCount(), 8);
    });

    test('should allow setting a new future collection deadline', async () => {
        const collectionDeadline = new Date(Date.now() + 86400000).toISOString();

        const listing = {
            listingID: 1,
            collectionDeadline,
            reservationStatus: '0'
        };

        mockDatabaseResults(sql, [listing]);

        const response = await request(app).patch('/api/listings/1')
            .set('Cookie', organisationCookie())
            .send({ collectionDeadline });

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

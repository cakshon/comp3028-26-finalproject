import { describe, test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

const sql = mock.fn();

mock.module(new URL('../src/models/db.js', import.meta.url), { exports: { default: sql } });

const { default: app } = await import('../src/app.js');

// Generate valid food listing data
function validListing() {
    return {
        listingName: 'Fresh Bread',
        organisationID: 1,
        category: 'Bakery',
        quantity: 20,
        collectionLocation: 'Surabaya',
        storageRequirements: 'Room temperature',
        allergenInformation: 'Contains gluten',
        collectionDeadline: new Date(Date.now() + 86400000).toISOString()
    };
}

describe('POST /api/listings', () => {
    beforeEach(() => {
        sql.mock.resetCalls();

        sql.mock.mockImplementation(async () => { throw new Error('Unexpected database call'); });
    });

    test('should create a complete food listing', async () => {
        const data = validListing();

        const listing = {
            listingID: 1,
            ...data,
            reservationStatus: '0'
        };

        sql.mock.mockImplementation(async () => [listing]);

        const response = await request(app).post('/api/listings').send({ ...data, listingName: '  Fresh Bread  ' });

        assert.equal(response.status, 201);
        assert.deepEqual(response.body, { listing });
        assert.equal(sql.mock.callCount(), 1);

        assert.deepEqual(
            sql.mock.calls[0].arguments.slice(1),
            [
                data.listingName,
                data.organisationID,
                data.category,
                data.quantity,
                data.collectionLocation,
                data.storageRequirements,
                data.allergenInformation,
                data.collectionDeadline
            ]
        );
    });

    test('should reject an empty listing name', async () => {
        const response = await request(app).post('/api/listings').send({ ...validListing(), listingName: '' });

        assert.equal(response.status, 400);
        assert.equal(sql.mock.callCount(), 0);
    });

    test('should reject a listing name that is too long', async () => {
        const response = await request(app).post('/api/listings')
            .send({ ...validListing(), listingName: 'a'.repeat(51) });

        assert.equal(response.status, 400);
        assert.equal(sql.mock.callCount(), 0);
    });

    test('should reject zero organisation ID', async () => {
        const response = await request(app).post('/api/listings').send({ ...validListing(), organisationID: 0 });

        assert.equal(response.status, 400);
        assert.equal(sql.mock.callCount(), 0);
    });

    test('should reject organisation ID supplied as text', async () => {
        const response = await request(app).post('/api/listings').send({ ...validListing(), organisationID: '1' });

        assert.equal(response.status, 400);
        assert.equal(sql.mock.callCount(), 0);
    });

    test('should reject an organisation that does not exist', async () => {
        sql.mock.mockImplementation(async () => { throw { code: '23503' }; });

        const response = await request(app).post('/api/listings').send({ ...validListing(), organisationID: 999999 });

        assert.equal(response.status, 400);
        assert.equal(response.body.message, 'Organisation does not exist.');
    });

    test('should handle database errors', async (t) => {
        t.mock.method(console, 'error', () => {});

        sql.mock.mockImplementation(async () => { throw new Error('Database error'); });

        const response = await request(app).post('/api/listings').send(validListing());

        assert.equal(response.status, 500);
        assert.equal(response.body.message, 'Unable to create listing.');
    });

    test('should reject a missing category', async () => {
        const data = validListing();
        delete data.category;

        const response = await request(app).post('/api/listings').send(data);

        assert.equal(response.status, 400);
        assert.equal(sql.mock.callCount(), 0);
    });

    test('should reject an invalid quantity', async () => {
        const response = await request(app).post('/api/listings').send({ ...validListing(), quantity: 0 });

        assert.equal(response.status, 400);
        assert.equal(sql.mock.callCount(), 0);
    });

    test('should reject an empty collection location', async () => {
        const response = await request(app).post('/api/listings').send({ ...validListing(), collectionLocation: '' });

        assert.equal(response.status, 400);
        assert.equal(sql.mock.callCount(), 0);
    });

    test('should reject empty storage requirements', async () => {
        const response = await request(app).post('/api/listings').send({ ...validListing(), storageRequirements: '' });

        assert.equal(response.status, 400);
        assert.equal(sql.mock.callCount(), 0);
    });

    test('should reject empty allergen information', async () => {
        const response = await request(app).post('/api/listings').send({ ...validListing(), allergenInformation: '' });

        assert.equal(response.status, 400);
        assert.equal(sql.mock.callCount(), 0);
    });

    test('should reject a past collection deadline', async () => {
        const response = await request(app).post('/api/listings')
            .send({
                ...validListing(),
                collectionDeadline: new Date(Date.now() - 86400000).toISOString()
            });

        assert.equal(response.status, 400);
        assert.equal(sql.mock.callCount(), 0);
    });
});

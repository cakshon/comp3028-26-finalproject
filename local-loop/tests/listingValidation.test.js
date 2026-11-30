
import { describe, test, mock } from 'node:test';
import assert from 'node:assert/strict';

import validateListing from '../src/middlewares/validateListing.js';

// Create valid listing data
function validListing() {
    return {
        category: 'Bakery',
        quantity: 10,
        collectionLocation: 'Surabaya',
        storageRequirements: 'Room temperature',
        allergenInformation: 'Contains gluten',
        collectionDeadline: new Date(
            Date.now() + 86400000
        ).toISOString()
    };
}

// Create mock Express request and response
function validate(body) {
    const req = { body };

    const res = {
        status: mock.fn(),
        json: mock.fn()
    };

    res.status.mock.mockImplementation(() => res);

    const next = mock.fn();

    validateListing(req, res, next);

    return { res, next };
}

describe('Listing validation', () => {

    // Test 1: Valid listing
    test('should accept valid listing data', () => {
        const { res, next } = validate(validListing());

        assert.equal(next.mock.callCount(), 1);
        assert.equal(res.status.mock.callCount(), 0);
    });

    // Test 2: Missing required text fields
    test('should reject missing required text fields', () => {
        const listing = validListing();

        listing.category = '';
        listing.collectionLocation = '';
        listing.storageRequirements = '';
        listing.allergenInformation = '';

        const { res, next } = validate(listing);

        assert.equal(res.status.mock.calls[0].arguments[0], 400);
        assert.equal(next.mock.callCount(), 0);

        const errors = res.json.mock.calls[0].arguments[0].errors;

        assert.ok(errors.includes('category is required'));
        assert.ok(errors.includes('collectionLocation is required'));
        assert.ok(errors.includes('storageRequirements is required'));
        assert.ok(errors.includes('allergenInformation is required'));
    });

    // Test 3: Invalid quantity
    test('should reject invalid quantities', () => {
        for (const quantity of [0, -1, '10', NaN, Infinity]) {
            const listing = validListing();

            listing.quantity = quantity;

            const { res, next } = validate(listing);

            assert.equal(
                res.status.mock.calls[0].arguments[0],
                400
            );

            assert.equal(next.mock.callCount(), 0);
        }
    });

    // Test 4: Invalid collection deadline
    test('should reject an invalid collection deadline', () => {
        const listing = validListing();

        listing.collectionDeadline = 'invalid-date';

        const { res, next } = validate(listing);

        assert.equal(res.status.mock.calls[0].arguments[0], 400);
        assert.equal(next.mock.callCount(), 0);
    });

    // Test 5: Collection deadline in the past
    test('should reject a past collection deadline', () => {
        const listing = validListing();

        listing.collectionDeadline = new Date(
            Date.now() - 86400000
        ).toISOString();

        const { res, next } = validate(listing);

        assert.equal(res.status.mock.calls[0].arguments[0], 400);
        assert.equal(next.mock.callCount(), 0);
    });

});

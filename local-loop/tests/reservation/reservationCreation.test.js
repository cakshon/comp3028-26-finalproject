import { describe, test, mock } from 'node:test';
import assert from 'node:assert/strict';

const sql = mock.fn();
mock.module(new URL('../src/models/db.js', import.meta.url), {exports: { default : sql }});
const { default: app } = await import('../src/app.js');

async function withServer(run) {
    const server = app({ logger: () => {} });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const base = `http://127.0.0.1:${server.address().port}`;
    try { await run(base); }
    finally { await new Promise((resolve) => server.close(resolve)); }
};

function listing() {
    return {
        listingID: 1,
        listingName: 'Fresh Bread',
        organisationID: 1,
        category: 'Bakery',
        quantity: 20,
        collectionLocation: 'Surabaya',
        storageRequirements: 'Room temperature',
        allergenInformation: 'Contains gluten',
        collectionDeadline: new Date(Date.now() + 86400000).toISOString()
    }
}

describe('POST /api/listings/:listingID/reserve', () => {
    
    
    test('Must reserve available listing', async () => {
        const data = listing();
        const openListing = {
            ...data,
            reservationStatus: '0'
        };

        sql.mock.mockImplementation(async () => [openListing]);

    })
});
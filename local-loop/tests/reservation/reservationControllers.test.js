import { describe, test, mock } from 'node:test';
import assert from 'node:assert/strict';
import * as resCon from "../controllers/reservationController";

const sampleID = mock.fn();
const sql = mock.fn();

function foodListingStub() {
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

describe('Reservation Creation', () => {
    test('Reserves available listing', async () => {
        const data = foodListingStub();
        const availableListing = {
            ...data,
            reservationStatus: '0'
        };

    })

    test("Rejects unavailable listing", async() => {
        const data = foodListingStub();
        const unavailableListing = {
            ...data,
            reservationStatus: '1'
        };

    });

    test("Rejects unknown listing", async() => {
       

    });
    
});

describe("Reservation Retrieval", () => {
    test("Retrieves existing reservation", async() => {

    });

    test("Rejects non-existent reservation record", async() => {

    });
});

describe("Reservation Confirmation", () => {
    test("Complete on-going reservation", async() => {

    });
})

describe("Reservation Closure", () => {
    test("Close completed reservation", async() => {

    });
})

describe("Reservation Cancellation", () => {
    test("Cancel on-going reservation", async() => {

    });
})


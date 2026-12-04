import { describe, test, mock, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const sampleID = mock.fn();
const validateRequiredStr = mock.fn();
const checkListing = mock.fn();
const checkUser = mock.fn();
const sql = mock.fn();

mock.module("../../src/middlewares/reservationValidation.js", {
    namedExports: {
        validateRequiredString: validateRequiredStr,
        checkIDExistence: checkListing,
        checkListingAvailability: checkUser
    }
})

const {createReservation, getReservation, confirmReservation, closeReservation } = await import("../../src/controllers/reservationController.js")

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
    beforeEach(() => {
        // Reset all
        sampleID.mock.resetCalls();
        validateRequiredStr.mock.resetCalls();
        checkListing.mock.resetCalls();
        checkUser.mock.resetCalls();
        sql.mock.resetCalls();
    });

    test('Reserves available listing', async() => {
        const data = foodListingStub();
        const availableListing = {
            ...data,
            reservationStatus: '0'
        };
        const res = {
            body: {
                userID: "1",
                listingID: "1",
                nAddress: "123 Street"
            }
        }
        const req = {
            status: mock.fn(),
            json: mock.fn()
        }
        sql.mock.mockImplementation(async() => [availableListing]);
        await createReservation(res, req)
        assert.deepEqual(res.status.mock.calls[0].arguments, 201);
    })

    test("Rejects unavailable listing", async() => {
        const data = foodListingStub();
        const unavailableListing = {
            ...data,
            reservationStatus: '1'
        };

    });

    test("Rejects unknown listing", async() => {
       const unknownListing = {

       }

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


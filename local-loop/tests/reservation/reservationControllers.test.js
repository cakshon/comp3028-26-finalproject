import { describe, test, mock, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const validateRequiredStr = mock.fn();
const checkAvailability = mock.fn();
const checkIDExist = mock.fn();
const sql = mock.fn();

mock.module("../../src/models/db.js",{
    namedExports: {
        sql: sql
    }
});

mock.module("../../src/middlewares/reservationValidation.js", {
    namedExports: {
        validateRequiredString: validateRequiredStr,
        checkIDExistence: checkIDExist,
        checkListingAvailability: checkAvailability
    }
});

const {createReservation, getReservation, confirmReservation, closeReservation, deleteReservation } = await import("../../src/controllers/reservationController.js")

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
    };
};

function reservationStub() {
    return {
        reservationID: 1,
        userID: 1,
        listingID: 1,
        rAddress: "123 Street"
    };
};

// Mocked response object
const res = {
    status: mock.fn(() => res),
    json: mock.fn()
};

describe('Reservation Creation', () => {
    beforeEach(() => {
        // Reset all
        validateRequiredStr.mock.resetCalls();
        checkIDExist.mock.resetCalls();
        checkAvailability.mock.resetCalls();
        sql.mock.resetCalls();
    });

    test('Reserves available listing', async() => {
        const data = foodListingStub();
        const availableListing = {
            ...data,
            reservationStatus: '0'
        };
        const reservedListing = {
            ...data,
            reservationStatus: '1'
        };

        // Mock req
        const req = {
            body: {
                userID: "1",
                listingID: "1",
                nAddress: "123 Street"
            }
        };

        validateRequiredStr.mock.mockImplementation(() => "123 Street");
        checkAvailability.mock.mockImplementation(async () => 1);
        checkIDExist.mock.mockImplementation(async () => 1);
        sql.mock.mockImplementationOnce(async () => []);
        sql.mock.mockImplementationOnce(async () => []);
        sql.mock.mockImplementationOnce(async () => []);

        await createReservation(req, res)

        // Call each function exactly once
        assert.equal(validateRequiredStr.mock.callCount(), 1);
        assert.equal(checkAvailability.mock.callCount(), 1);
        assert.equal(checkIDExist.mock.callCount(), 1);
        // Call sql 3 times
        assert.equal(sql.mock.callCount(), 3);

        assert.deepEqual(res.status.mock.calls[0].arguments, 201);
        assert.deepEqual(res.json.mock.calls[0], { reservedListing })
    });

    test("Rejects unavailable listing", async() => {
        const data = foodListingStub();
        const unavailableListing = {
            ...data,
            reservationStatus: '1'
        };

        const req = {
            body: {
                userID: "1",
                listingID: "1",
                nAddress: "123 Street"
            }
        };

        validateRequiredStr.mock.mockImplementation(() => "123 Street");
        checkAvailability.mock.mockImplementation(async () => 1);
        checkIDExist.mock.mockImplementation(async () => 1);
        sql.mock.mockImplementation(async () => [unavailableListing]);

        await createReservation(req, res)

        assert.equal(validateRequiredStr.mock.callCount(), 1);
        assert.equal(checkAvailability.mock.callCount(), 1);
        assert.equal(checkIDExist.mock.callCount(), 1);
        assert.equal(sql.mock.callCount(), 1);

        assert.deepEqual(res.status.mock.calls[0].arguments, 409);
        assert.deepEqual(res.json.mock.calls[0].arguments[0], { error: "Listing is unavailable."});
    });
    
});

describe("Reservation Retrieval", () => {
    test("Retrieves existing reservation", async () => {
        const data = reservationStub();
        const existingReservation = {
            ...data,
            deliveryStatus: "Reserved",
            completedAt: null
        };

        const req = {
            params: {
                id: 1
            }
        };

        checkIDExist.mock.mockImplementation(async () => 1);
        sql.mock.mockImplementation(async () => [existingReservation]);

        await getReservation(req, res);

        assert.equal(checkIDExist.mock.callCount(), 1);
        assert.equal(sql.mock.callCount(), 1);
        assert.deepEqual(res.status.mock.calls[0].arguments, 200);
        assert.deepEqual(res.json.mock.calls[0].arguments, existingReservation);
    });

    test("Rejects non-existent reservation record", async() => {
        const errorMessage = {
            body: {
                error: "Reservation not found"
            }
        }
        const req = {
            params: {
                id: 999999
            }
        };

        checkIDExist.mock.mockImplementation(async () => { throw new Error('Reservation 999999 does not exist.')});
        
        await getReservation(req, res);

        assert.equal(checkIDExist.mock.callCount(), 1);
        // Check that sql did not run
        assert.equal(sql.mock.callCount(), 0);
        assert.deepEqual(res.status.mock.calls[0].arguments, 404);
        assert.deepEqual(res.json.mock.calls[0].arguments, errorMessage);

    });
});

describe("Reservation Confirmation", () => {
    test("Confirm on-going reservation", async() => {
        const data = reservationStub();
        const existingReservation = {
            ...data,
            deliveryStatus: "Reserved",
            completedAt: null
        };

        const completed = {
            ...data,
            deliveryStatus: "Confirm",
            completedAt: null
        }

        const req = {
            params: {
                id: 1
            }
        }

        checkIDExist.mock.mockImplementation(async () => 1);
        sql.mock.mockImplementationOnce(async () => [existingReservation]);
        sql.mock.mockImplementationOnce(async () => [completed])

        await confirmReservation(req, res);

        assert.equal(checkIDExist.mock.callCount(), 1);
        // Two calls: 1 for checking status and 1 for updating
        assert.equal(sql.mock.callCount(), 2);
        assert.deepEqual(res.status.mock.calls[0].arguments[0], 200);
        assert.deepEqual(res.json.mock.calls[0].arguments[0], [completed]);
    });

    test("Reject request to confirm completed reservation", async() => {
        const req = {
            params: {
                id: 1
            }
        };

        checkIDExist.mock.mockImplementation(async () => 1);
        sql.mock.mockImplementationOnce(async () => []);

        await confirmReservation(req, res);

        assert.equal(checkIDExist.mock.callCount(), 1);
        assert.equal(sql.mock.callCount(), 1);
        assert.deepEqual(res.status.mock.calls[0].arguments[0], 409);
        assert.deepEqual(res.json.mock.calls[0].arguments[0], {error: 'Could not close reservation'});
    });
});

describe("Reservation Closure", () => {
    test("Complete fulfilled reservation", async() => {
        const data = reservationStub();
        const currentDate = new Date();

        const completed = {
            ...data,
            deliveryStatus: "Confirm",
            completedAt: null
        };

        const closed = {
            ...data,
            deliveryStatus: "Complete",
            completedAt: currentDate
        }

        const req = {
            params: {
                id: 1
            }
        };

        checkIDExist.mock.mockImplementation(async () => 1);
        sql.mock.mockImplementationOnce(async () => [completed]);
        sql.mock.mockImplementationOnce(async () => [closed])

        await closeReservation(req, res);

        assert.equal(checkIDExist.mock.callCount(), 1);
        // Two calls: 1 for checking status and 1 for updating
        assert.equal(sql.mock.callCount(), 2);
        assert.deepEqual(res.status.mock.calls[0].arguments[0], 200);
        assert.deepEqual(res.json.mock.calls[0].arguments[0], [closed]);

    });

    test("Reject request to complete reserved reservation", async() => {
        const req = {
            params: {
                id: 1
            }
        };

        checkIDExist.mock.mockImplementation(async () => 1);
        sql.mock.mockImplementationOnce(async () => []);

        await closeReservation(req, res);

        assert.equal(checkIDExist.mock.callCount(), 1);
        assert.equal(sql.mock.callCount(), 1);
        assert.deepEqual(res.status.mock.calls[0].arguments[0], 409);
        assert.deepEqual(res.json.mock.calls[0].arguments[0], {error: "Could not complete reservation."});
    });
});

describe("Reservation deletion", () => {
    const data = reservationStub();
    const currentDate = new Date();

    test("Delete reserved reservation", async () => {
        const mockListingID = {
            listingID: 1
        };

        const req = {
            params: {
                id: 1
            }
        };

        checkIDExist.mock.mockImplementation(async () => 1);
        sql.mock.mockImplementationOnce(async () => [mockListingID]);
        sql.mock.mockImplementation(async () => []);

        await deleteReservation(req, res);

        assert.equal(checkIDExist.mock.callCount(), 1);
        assert.equal(sql.mock.callCount(), 2);
        assert.deepEqual(res.status.mock.calls[0].arguments[0], 200);
        assert.deepEqual(res.json.mock.calls[0].arguments[0], { message: 'Reservation deleted successfully.'});
    });

    test("Reject deletion of confirmed reservation", async () => {
        const req = {
            params: {
                id: 1
            }
        };

        checkIDExist.mock.mockImplementation(async () => 1);
        sql.mock.mockImplementationOnce(async () => []);

        await deleteReservation(req, res);

        assert.equal(checkIDExist.mock.callCount(), 1);
        assert.equal(sql.mock.callCount(), 1);
        assert.deepEqual(res.status.mock.calls[0].arguments[0], 409);
        assert.deepEqual(res.json.mock.calls[0].arguments[0], {message: "A confirmed/completed reservation cannot be deleted."});
    });

    test("Reject deletion of completed reservation", async () => {
        const req = {
            params: {
                id: 1
            }
        };

        checkIDExist.mock.mockImplementation(async () => 1);
        sql.mock.mockImplementationOnce(async () => []);

        await deleteReservation(req, res);

        assert.equal(checkIDExist.mock.callCount(), 1);
        assert.equal(sql.mock.callCount(), 1);
        assert.deepEqual(res.status.mock.calls[0].arguments[0], 409);
        assert.deepEqual(res.json.mock.calls[0].arguments[0], {message: "A confirmed/completed reservation cannot be deleted."});
    });
});
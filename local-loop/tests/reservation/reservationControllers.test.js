import { describe, test, mock, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const validateRequiredStr = mock.fn();
const checkAvailability = mock.fn();
const checkIDExist = mock.fn();
const sql = mock.fn();

mock.module("../../src/models/db.js",{
    exports: { default: sql }
});

mock.module("../../src/middlewares/reservationValidation.js", {
    exports: {
        validateRequiredString: validateRequiredStr,
        checkIDExistence: checkIDExist,
        checkListingAvailability: checkAvailability
    }
});

const {createReservation, getReservation, confirmReservation, closeReservation, deleteReservation } = await import("../../src/controllers/reservationController.js")

function mockDatabaseResults(results) {
    let callIndex = 0;
    sql.mock.mockImplementation(async () => results[callIndex++] ?? []);
}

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

beforeEach(() => {
    sql.mock.resetCalls();
    res.status.mock.resetCalls();
    res.json.mock.resetCalls();
});

describe('Reservation Creation', () => {
    beforeEach(() => {
        // Reset all
        validateRequiredStr.mock.resetCalls();
        checkIDExist.mock.resetCalls();
        checkAvailability.mock.resetCalls();
        sql.mock.resetCalls();
    });

    test('Reserves available listing', async() => {
        // Mock req
        const req = {
            user: { 
                userID: 2, 
                role: "user" 
            },
            body: {
                userID: "1",
                listingID: "1",
                nAddress: "123 Street"
            }
        };

        validateRequiredStr.mock.mockImplementation(() => "123 Street");
        checkAvailability.mock.mockImplementation(async () => 1);
        checkIDExist.mock.mockImplementation(async () => 1);
        const createdReservation = { ...reservationStub(), userID: 2 };
        mockDatabaseResults([[], [], [createdReservation]]);

        await createReservation(req, res)

        // Call each function exactly once
        assert.equal(validateRequiredStr.mock.callCount(), 1);
        assert.equal(checkAvailability.mock.callCount(), 1);
        // Call sql 3 times
        assert.equal(sql.mock.callCount(), 3);
        
        assert.equal(sql.mock.calls[2].arguments.includes(2), true);
        assert.equal(res.status.mock.calls[0].arguments[0], 201);
        assert.deepEqual(res.json.mock.calls[0].arguments[0], createdReservation);
    });

    test("Rejects unavailable listing", async() => {
        const data = foodListingStub();
        const unavailableListing = {
            ...data,
            reservationStatus: '1'
        };

        const req = {
            user: { 
                userID: 1, 
                role: "user" 
            },
            body: {
                userID: "1",
                listingID: "1",
                nAddress: "123 Street"
            }
        };

        validateRequiredStr.mock.mockImplementation(() => "123 Street");
        checkAvailability.mock.mockImplementation(async () => 1);
        checkIDExist.mock.mockImplementation(async () => 1);
        mockDatabaseResults([[unavailableListing]]);

        await createReservation(req, res)

        assert.equal(validateRequiredStr.mock.callCount(), 1);
        assert.equal(checkAvailability.mock.callCount(), 1);
        assert.equal(sql.mock.callCount(), 1);

        assert.equal(res.status.mock.calls[0].arguments[0], 409);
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
            },
            user: { 
                userID: 1, 
                role: "user" 
            }
        };

        checkIDExist.mock.mockImplementation(async () => 1);
        sql.mock.mockImplementation(async () => [existingReservation]);

        await getReservation(req, res);

        assert.equal(sql.mock.callCount(), 1);
        assert.equal(res.status.mock.calls[0].arguments[0], 200);
        assert.deepEqual(res.json.mock.calls[0].arguments[0], existingReservation);
    });

    test("Rejects non-existent reservation record", async() => {
        const errorMessage = { 
            error: "Reservation not found" 
        };
        const req = {
            params: {
                id: 999999
            },
            user: { 
                userID: 1, 
                role: "user" 
            }
        };

        sql.mock.mockImplementation(async () => []);

        await getReservation(req, res);

        assert.equal(sql.mock.callCount(), 1);
        assert.equal(res.status.mock.calls[0].arguments[0], 404);
        assert.deepEqual(res.json.mock.calls[0].arguments[0], errorMessage);

    });

    test("Does not return another user's reservation", async () => {
        const req = {
            params: { 
                id: 1 
            },
            user: { 
                userID: 2, 
                role: "user" 
            }
        };
        sql.mock.mockImplementation(async () => []);

        await getReservation(req, res);

        assert.equal(res.status.mock.calls[0].arguments[0], 404);
        assert.equal(sql.mock.calls[0].arguments.includes(2), true);
    });

    test("Allows the listing organisation to retrieve its reservation", async () => {
        const req = {
            params: { 
                id: 1 
            },
            user: { 
                organisationID: 3, 
                role: "organisation" 
            }
        };
        const existingReservation = reservationStub();
        sql.mock.mockImplementation(async () => [existingReservation]);

        await getReservation(req, res);

        assert.equal(res.status.mock.calls[0].arguments[0], 200);
        assert.equal(sql.mock.calls[0].arguments.includes(3), true);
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
            },
            user: { 
                organisationID: 3, 
                role: "organisation" 
            }
        }

        checkIDExist.mock.mockImplementation(async () => 1);
        mockDatabaseResults([[existingReservation], [completed]]);

        await confirmReservation(req, res);

        // Two calls: 1 for checking status and 1 for updating
        assert.equal(sql.mock.callCount(), 2);
        assert.deepEqual(res.status.mock.calls[0].arguments[0], 200);
        assert.deepEqual(res.json.mock.calls[0].arguments[0], completed);
    });

    test("Reject request to confirm completed reservation", async() => {
        const req = {
            params: {
                id: 1
            },
            user: { 
                organisationID: 3, 
                role: "organisation" 
            }
        };

        checkIDExist.mock.mockImplementation(async () => 1);
        mockDatabaseResults([[]]);

        await confirmReservation(req, res);

        assert.equal(sql.mock.callCount(), 1);
        assert.deepEqual(res.status.mock.calls[0].arguments[0], 409);
        assert.deepEqual(res.json.mock.calls[0].arguments[0], {error: 'Could not confirm reservation.'});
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
            },
            user: { 
                organisationID: 3, 
                role: "organisation" 
            }
        };

        checkIDExist.mock.mockImplementation(async () => 1);
        mockDatabaseResults([[completed], [closed]]);

        await closeReservation(req, res);

        // Two calls: 1 for checking status and 1 for updating
        assert.equal(sql.mock.callCount(), 2);
        assert.deepEqual(res.status.mock.calls[0].arguments[0], 200);
        assert.deepEqual(res.json.mock.calls[0].arguments[0], closed);

    });

    test("Reject request to complete reserved reservation", async() => {
        const req = {
            params: {
                id: 1
            },
            user: { 
                organisationID: 3, 
                role: "organisation" 
            }
        };

        checkIDExist.mock.mockImplementation(async () => 1);
        mockDatabaseResults([[]]);

        await closeReservation(req, res);

        assert.equal(sql.mock.callCount(), 1);
        assert.deepEqual(res.status.mock.calls[0].arguments[0], 409);
        assert.deepEqual(res.json.mock.calls[0].arguments[0], {error: "Could not complete reservation."});
    });
});

describe("Reservation deletion", () => {
    const data = reservationStub();
    const currentDate = new Date();

    test("Delete reserved reservation", async () => {
        const req = {
            params: {
                id: 1
            },
            user: { 
                userID: 2, 
                role: "user" 
            }
        };

        checkIDExist.mock.mockImplementation(async () => 1);
        mockDatabaseResults([{ length: 1, rows: [{ listingID: 1 }] }, []]);

        await deleteReservation(req, res);

        assert.equal(sql.mock.callCount(), 2);
        assert.deepEqual(res.status.mock.calls[0].arguments[0], 200);
        assert.deepEqual(res.json.mock.calls[0].arguments[0], { message: 'Reservation deleted successfully.'});
    });

    test("Reject deletion of confirmed reservation", async () => {
        const req = {
            params: {
                id: 1
            },
            user: { 
                userID: 1, 
                role: "user" 
            }
        };

        checkIDExist.mock.mockImplementation(async () => 1);
        mockDatabaseResults([[]]);

        await deleteReservation(req, res);

        assert.equal(sql.mock.callCount(), 1);
        assert.deepEqual(res.status.mock.calls[0].arguments[0], 409);
        assert.deepEqual(res.json.mock.calls[0].arguments[0], {message: "A confirmed/completed reservation cannot be deleted."});
    });

    test("Reject deletion of completed reservation", async () => {
        const req = {
            params: {
                id: 1
            },
            user: { 
                userID: 1, 
                role: "user" 
            }
        };

        checkIDExist.mock.mockImplementation(async () => 1);
        mockDatabaseResults([[]]);

        await deleteReservation(req, res);

        assert.equal(sql.mock.callCount(), 1);
        assert.deepEqual(res.status.mock.calls[0].arguments[0], 409);
        assert.deepEqual(res.json.mock.calls[0].arguments[0], {message: "A confirmed/completed reservation cannot be deleted."});
    });
});
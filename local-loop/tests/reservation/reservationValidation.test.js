import { describe, test, mock } from "node:test";
import assert from "node:assert/strict";
import { validateRequiredString, checkIDExistence, checkListingAvailability } from "../../src/middlewares/reservationValidation.js";

// Test String Inputs
const mockField = "Required";
const validRequired = "Test Name";
const numName = 9;
const expectedNumName = "9";
const invalidRequiredEmpty = "";
const invalidWhiteSpace = " ";
const invalidRequiredOverLimit = "qwertyuiopasdfghjklzxcvbnmqwertyuiopasdfghjklzxcvbnm";

describe("Reservation Validation: String Fields", () => {
    test("Accept required string under character limit", () => {
        const str = validateRequiredString(validRequired, mockField);
        // Accept string
        assert.equal(str, validRequired);
    });

    test("Accept convertible non-string input", () => {
        const str = validateRequiredString(numName, mockField);
        // Accept string
        assert.equal(str, expectedNumName);
    });

    test("Reject empty required field", () => {
        // Throw error
        assert.throws(() => validateRequiredString(invalidRequiredEmpty, mockField), Error);
    });

    test("Reject whitespace only required field", () => {
        // Throw error
        assert.throws(() => validateRequiredString(invalidWhiteSpace, mockField), Error);
    });

    test("Reject empty required field", () => {
        // Throw error
        assert.throws(() => validateRequiredString(invalidRequiredOverLimit, mockField), Error);
    });
});

// Test ID Inputs (Mock DB)
const checkFoodListing = "listingID"
function validFoodListingRecord() {
    return {
        listingID: 1,
        organisationID: 1,
        listingName: 'Fresh Bread',
        category: 'Bakery',
        quantity: 20,
        collectionLocation: 'Surabaya',
        storageRequirements: 'Room temperature',
        allergenInformation: 'Contains gluten',
        collectionDeadline: new Date(Date.now() + 86400000).toISOString(),
        reservationStatus: '0'
    };
}

const checkUsers = "userID";
function validUserRecord() {
    return {
        userID: 1,
        fullName: "Jane Doe",
        email: "test@test.com",
        isAdmin: false,
        createdAt: new Date(Date.now()).toISOString()
    }
}
 
const invalidField = "invalidID";
const invalidID = ["0", "-1", "str", "2.2", "12345678900987655"];
// Mock database
const testID = 1;
const sampleID = mock.fn();
const sql = mock.fn();
mock.module(new URL('../../src/models/db.js', import.meta.url), {exports: {default: sql}});

describe("Reservation Validation: ID Existence and Food Listing Availability", () => {
    test("Verifies existing food listing record", async () => {
        const validFL = validFoodListingRecord();
        sampleID.mock.mockImplementation(() => 1);
        sql.mock.mockImplementation(async() => [validFL]);
        assert.doesNotThrow(() => checkIDExistence(testID, checkFoodListing));
    });

    test("Verifies existing user record", async() => {
        const validU = validUserRecord();
        sampleID.mock.mockImplementation(() => 1);
        sql.mock.mockImplementation(async() => [validU]);
        assert.doesNotThrow(() => checkIDExistence(testID, checkUsers));
    });

    test("Rejects unknown incoming field", async() => {
        sampleID.mockImplementation(() => 1);
        assert.throws(() => checkIDExistence(testID, invalidField), Error);
    });
    
    test("Rejects invalid ID (formatting)", async() => {
        invalidID.forEach((id) => {
            // Check throws for food listing
            assert.throws(() => checkIDExistence(id, checkFoodListing));
            // Check throws for users
            assert.throws(() => checkIDExistence(id, checkUsers));
        })
    });

    test("Rejects unknown food listing record", async() => {
        sampleID.mock.mockImplementation(() => 1);
        sql.mock.mockImplementation(async() => []);
        assert.throws(() => checkIDExistence(testID, checkFoodListing));
    })

    test("Rejects unknown user record", async() => {
        sampleID.mock.mockImplementation(() => 1);
        sql.mock.mockImplementation(async() => []);
        assert.throws(() => checkIDExistence(testID, checkUsers));
    });

    test("Rejects reserved food listing record", async() => {
        sampleID.mock.mockImplementation(() => 1);
        sql.mock.mockImplementation(async() = []);
        assert.throws(() => checkListingAvailability(testID, checkFoodListing));
    });

});
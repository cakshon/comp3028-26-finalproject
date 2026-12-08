import sql from "../models/db.js"

const charaLimit = 50;

// Check if string is under database limit
function validateStringLength(value, field) {
    const str = String(value);
    if (str.length > charaLimit){
        throw new Error(`${sql(field)} must be under 50 characters.`)
    }
    return str;
}

// Check for required string field
export function validateRequiredString(value, field) {
    const str = validateStringLength(value, field);
    if (str == "" || !str.trim().length){
        throw new Error(`${sql(field)} is required.`);
    }
    return str
}

// Check for positive Int IDs
function validateID(value, field) {
    const id = Number(value);
    if (!Number.isSafeInteger(id) || id < 1){
        throw new Error(`${sql(field)} must be a positive integer.`);
    }
    return id;
}

// Check if userID/listingID exists
export async function checkIDExistence(value, field) {
    const id = validateID(value);
    let table = "";
    if (field == "userID") {
        table = "Users";
    } else if (field == "listingID") {
        table = "FoodListing";
    } else if (field == "reservationID") {
        table = "Reservation";
    } else {
        throw new Error ("Invalid field.");
    }

    const record = await sql`
        SELECT * FROM ${sql(table)}
        WHERE ${sql(field)} = ${id}
    `;

    if (record.length < 1){
        throw new Error(`${sql(field)} ${value} does not exist.`);
    }

    return id;
}

// Check if listingID is available
export async function checkListingAvailability(value, field) {
    const id = checkIDExistence(value, field);

    const record = await sql`
        SELECT * FROM FoodListing
        WHERE ${sql(field)} = ${id} AND reservationStatus = 0
    `;

    if (record.length < 1){
        throw new Error(`${sql(field)} ${value} is unavailable.`);
    }

    return id;
}
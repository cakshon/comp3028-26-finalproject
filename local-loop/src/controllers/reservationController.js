import sql from "../models/db.js"
import { validateRequiredString, checkIDExistence, checkListingAvailability } from "../middlewares/reservationValidation.js";
import { readID } from "../middlewares/validation.js";

// Add new reservation record
export async function createReservation(req, res) {
    const nAddress = validateRequiredString(req.body.address, "address");
    const listingID = await checkListingAvailability(req.body.listingID, "listingID");
    const userID = req.user.userID;

    try {
        const [checkAvailability] = await sql`
        SELECT * FROM FoodListing
        WHERE listingID = ${listingID} AND reservationStatus = 1
        `;
        if (checkAvailability){
            return res.status(409).json({error: "Listing is unavailable."})
        }
        
        const [updateListing] = await sql`
        UPDATE FoodListing SET reservationStatus =
        (CASE WHEN reservarvationStatus = '0' THEN '1' END)
        WHERE listingID = ${listingID}
        `;

        const nRes = await sql`
        INSERT INTO Reservation (userID, listingID, rAddress, deliveryStatus, completedAt)
        VALUES (${userID}, ${listingID}, ${nAddress}, 'Reserved', NULL)
        RETURNING *
        `;
        return res.status(201).json(nRes[0]);
    } catch (e) {
        console.error('Error when creating reservation: ', e);
        return res.status(500).json({error: 'Could not create reservation'});
    }
}

// Get existing reservation record
export async function getReservation(req, res) {
    const resID = readID(req.params.id, "reservationID");

    try {
        const result = await sql`
        SELECT r.reservationID, r.userID, r.listingID, r.rAddress, r.deliveryStatus, r.completedAt
        FROM Reservation AS r
        JOIN FoodListing AS f ON f.listingID = r.listingID
        WHERE r.reservationID = ${resID}
        AND (r.userID = ${req.user.userID ?? null}
            OR f.organisationID = ${req.user.organisationID ?? null})
        `;
        if (result.length === 0) {
            return res.status(404).json({error: 'Reservation not found'});
        }
        return res.status(200).json(result[0]);
    } catch (e) {
        console.error('Error when retrieving reservation record: ', e);
        return res.status(500).json({error: 'Could not retrieve reservation'});
    }
}

// Confirm reservation by updating status to "Confirmed"
export async function confirmReservation(req, res) {
    const resID = readID(req.params.id, "reservationID");

    try {
        const [checkStatus] = await sql`
        SELECT * FROM Reservation AS r
        WHERE r.reservationID = ${resID}
        AND r.deliveryStatus = 'Reserved'
        AND EXISTS (
            SELECT 1 FROM FoodListing AS f
            WHERE f.listingID = r.listingID
            AND f.organisationID = ${req.user.organisationID}
        )
        `;
        if (!checkStatus){
            return res.status(409).json({error: "Could not confirm reservation."})
        }

        const confirmed = await sql`
        UPDATE Reservation AS r
        SET deliveryStatus = 'Confirmed'
        WHERE r.reservationID = ${resID}
        AND EXISTS (
            SELECT 1 FROM FoodListing AS f
            WHERE f.listingID = r.listingID
            AND f.organisationID = ${req.user.organisationID}
        )
        RETURNING *
        `;
        return res.status(200).json(confirmed[0]);
    } catch (e) {
        console.error('Error when confirming reservation: ', e);
        return res.status(500).json({error: 'Could not confirm reservation'});
    }
}

// Close reservation by updating status to "Complete"
export async function closeReservation(req, res) {
    const resID = readID(req.params.id, "reservationID");
    const date = new Date()

    try {
        const [checkStatus] = await sql`
        SELECT * FROM Reservation AS r
        WHERE r.reservationID = ${resID}
        AND r.deliveryStatus = 'Confirmed'
        AND EXISTS (
            SELECT 1 FROM FoodListing AS f
            WHERE f.listingID = r.listingID
            AND f.organisationID = ${req.user.organisationID}
        )
        `;
        if (!checkStatus){
            return res.status(409).json({error: "Could not complete reservation."})
        }

        const closed = await sql`
        UPDATE Reservation AS r
        SET deliveryStatus = 'Complete', completedAt = ${date}
        WHERE r.reservationID = ${resID}
        AND EXISTS (
            SELECT 1 FROM FoodListing AS f
            WHERE f.listingID = r.listingID
            AND f.organisationID = ${req.user.organisationID}
        )
        RETURNING *
        `;
        return res.status(200).json(closed[0]);
    } catch (e){
        console.error('Error when closing reservation: ', e);
        return res.status(500).json({error: 'Could not close reservation'});
    }
}

// Delete (Cancel) reservation record (only if record's delivery status = "Reserved")
export async function deleteReservation(req, res) {
    const resID = readID(req.params.id, "reservationID");

    try {
        const deleted = await sql`
        DELETE FROM reservation
        WHERE reservationID = ${resID}
        AND userID = ${req.user.userID}
        AND deliveryStatus = 'Reserved'
        RETURNING listingID`
        if (deleted.length === 0){
            return res.status(409).json({message: "A confirmed/completed reservation cannot be deleted."})
        }

        const listingID = Number(deleted.rows[0].listingID);

        const updateListing = await sql`
        UPDATE FoodListing SET reservationStatus =
        (CASE WHEN reservationStatus = '1' THEN '0' END)
        WHERE listingID = ${listingID}
        `;

        return res.status(200).json({ message: 'Reservation deleted successfully.'});
    } catch (e) {
        console.error('Error when deleting reservation: ', e);
        return res.status(500).json({error: 'Could not delete reservation'});
    }
}
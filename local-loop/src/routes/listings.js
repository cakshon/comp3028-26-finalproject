import { Router } from 'express';
import sql from '../models/db.js';
import validateListing, {
    isNonEmptyText, isValidQuantity, isFutureDeadline, textFields
} from '../middlewares/validateListing.js';
import authorise from '../middlewares/authentication.js';

const router = Router();
const isValidID = id => Number.isInteger(id) && id > 0 && id <= 2147483647;
const isValidName = name => isNonEmptyText(name) && name.trim().length <= 50;
const nameError = 'Listing name must contain between 1 and 50 characters.';
const allowedFields = ['listingName', ...textFields, 'quantity', 'collectionDeadline'];

// Create a listing.
router.post('/', validateListing, (req, res, next) => {
    const { listingName, organisationID } = req.body;
    if (!isValidName(listingName)) {
        return res.status(400).json({ message: nameError });
    }
    if (!isValidID(organisationID)) {
        return res.status(400).json({ message: 'Organisation ID must be a positive 32-bit integer.' });
    }
    return authorise(['organisation'])(req, res, next);
}, async (req, res) => {
    const { listingName, organisationID, category, quantity, collectionLocation,
        storageRequirements, allergenInformation, collectionDeadline } = req.body;

    if (organisationID !== req.user.organisationID) {
        return res.status(403).json({ message: 'You can only post listings for your own organisation.' });
    }

    try {
        const [listing] = await sql`
            INSERT INTO foodlisting (
                listingname, organisationid, category, quantity, collectionlocation,
                storagerequirements, allergeninformation, collectiondeadline, reservationstatus
            )
            SELECT ${listingName.trim()}, organisation.organisationid, ${category.trim()}, ${quantity},
                ${collectionLocation.trim()}, ${storageRequirements.trim()},
                ${allergenInformation.trim()}, ${collectionDeadline}, B'0'
            FROM organisation
            WHERE organisation.organisationid = ${req.user.organisationID}
                AND organisation.approvalstatus = TRUE
            RETURNING listingid AS "listingID", organisationid AS "organisationID",
                listingname AS "listingName", category, quantity,
                collectionlocation AS "collectionLocation",
                storagerequirements AS "storageRequirements",
                allergeninformation AS "allergenInformation",
                collectiondeadline AS "collectionDeadline", reservationstatus AS "reservationStatus"
        `;
        if (!listing) {
            const [organisation] = await sql`
                SELECT approvalstatus AS "approvalStatus"
                FROM organisation
                WHERE organisationid = ${req.user.organisationID}
            `;
            if (!organisation) {
                return res.status(401).json({ error: 'The organisation account no longer exists.' });
            }
            if (organisation.approvalStatus !== true) {
                return res.status(403).json({ error: 'Organisation approval is required to manage listings.' });
            }
            return res.status(500).json({ message: 'Unable to create listing.' });
        }
        return res.status(201).json({ listing });
    } catch (error) {
        if (error.code === '23503') {
            return res.status(400).json({ message: 'Organisation does not exist.' });
        }
        console.error('Failed to create listing:', error.code);
        return res.status(500).json({ message: 'Unable to create listing.' });
    }
});

// Retrieve all listings.
router.get('/', async (req, res) => {
    try {
        const listings = await sql`
            SELECT listingid AS "listingID", organisationid AS "organisationID",
                listingname AS "listingName", category, quantity,
                collectionlocation AS "collectionLocation",
                storagerequirements AS "storageRequirements",
                allergeninformation AS "allergenInformation",
                collectiondeadline AS "collectionDeadline", reservationstatus AS "reservationStatus"
            FROM foodlisting ORDER BY listingid DESC
        `;
        return res.status(200).json({ listings });
    } catch (error) {
        console.error('Failed to retrieve listings:', error.code);
        return res.status(500).json({ message: 'Unable to retrieve listings.' });
    }
});

// Retrieve one listing.
router.get('/:id', async (req, res) => {
    const listingID = Number(req.params.id);
    if (!isValidID(listingID)) {
        return res.status(400).json({ message: 'Invalid listing ID.' });
    }

    try {
        const [listing] = await sql`
            SELECT listingid AS "listingID", organisationid AS "organisationID",
                listingname AS "listingName", category, quantity,
                collectionlocation AS "collectionLocation",
                storagerequirements AS "storageRequirements",
                allergeninformation AS "allergenInformation",
                collectiondeadline AS "collectionDeadline", reservationstatus AS "reservationStatus"
            FROM foodlisting WHERE listingid = ${listingID}
        `;
        if (!listing) return res.status(404).json({ message: 'Listing not found.' });
        return res.status(200).json({ listing });
    } catch (error) {
        console.error('Failed to retrieve listing:', error.code);
        return res.status(500).json({ message: 'Unable to retrieve listing.' });
    }
});

// Update only the supplied fields of an unreserved listing.
router.patch('/:id', (req, res, next) => {
    const listingID = Number(req.params.id);
    const body = req.body ?? {};
    const fields = Object.keys(body);

    if (!isValidID(listingID)) {
        return res.status(400).json({ message: 'Invalid listing ID.' });
    }
    if (fields.length === 0) {
        return res.status(400).json({ message: 'No listing information provided.' });
    }
    for (const field of fields) {
        if (!allowedFields.includes(field)) {
            return res.status(400).json({ message: `${field} cannot be updated.` });
        }
    }
    if (Object.hasOwn(body, 'listingName') && !isValidName(body.listingName)) {
        return res.status(400).json({ message: nameError });
    }
    for (const field of textFields) {
        if (Object.hasOwn(body, field) && !isNonEmptyText(body[field])) {
            return res.status(400).json({ message: `${field} is required.` });
        }
    }
    if (Object.hasOwn(body, 'quantity') && !isValidQuantity(body.quantity)) {
        return res.status(400).json({ message: 'Quantity must be greater than zero.' });
    }
    if (Object.hasOwn(body, 'collectionDeadline') && !isFutureDeadline(body.collectionDeadline)) {
        return res.status(400).json({ message: 'Collection deadline must be a valid future date.' });
    }

    return authorise(['organisation'])(req, res, next);
}, async (req, res) => {
    const listingID = Number(req.params.id);
    const body = req.body ?? {};

    try {
        const [listing] = await sql`
            UPDATE foodlisting SET
                listingname = COALESCE(${body.listingName?.trim() ?? null}, listingname),
                category = COALESCE(${body.category?.trim() ?? null}, category),
                quantity = COALESCE(${body.quantity ?? null}, quantity),
                collectionlocation = COALESCE(${body.collectionLocation?.trim() ?? null}, collectionlocation),
                storagerequirements = COALESCE(${body.storageRequirements?.trim() ?? null}, storagerequirements),
                allergeninformation = COALESCE(${body.allergenInformation?.trim() ?? null}, allergeninformation),
                collectiondeadline = COALESCE(${body.collectionDeadline ?? null}, collectiondeadline)
            WHERE listingid = ${listingID}
                AND organisationid = ${req.user.organisationID}
                AND reservationstatus = B'0'
                AND EXISTS (
                    SELECT 1
                    FROM organisation
                    WHERE organisationid = ${req.user.organisationID}
                        AND approvalstatus = TRUE
                )
            RETURNING listingid AS "listingID", organisationid AS "organisationID",
                listingname AS "listingName", category, quantity,
                collectionlocation AS "collectionLocation",
                storagerequirements AS "storageRequirements",
                allergeninformation AS "allergenInformation",
                collectiondeadline AS "collectionDeadline", reservationstatus AS "reservationStatus"
        `;
        if (!listing) {
            const [existingListing] = await sql`
                SELECT listingid, organisationid AS "organisationID"
                FROM foodlisting
                WHERE listingid = ${listingID}
            `;
            if (!existingListing) return res.status(404).json({ message: 'Listing not found.' });
            if (existingListing.organisationID !== req.user.organisationID) {
                return res.status(404).json({ message: 'Listing not found.' });
            }
            const [organisation] = await sql`
                SELECT approvalstatus AS "approvalStatus"
                FROM organisation
                WHERE organisationid = ${req.user.organisationID}
            `;
            if (!organisation) {
                return res.status(401).json({ error: 'The organisation account no longer exists.' });
            }
            if (organisation.approvalStatus !== true) {
                return res.status(403).json({ error: 'Organisation approval is required to manage listings.' });
            }
            return res.status(409).json({ message: 'Reserved listings cannot be updated.' });
        }
        return res.status(200).json({ listing });
    } catch (error) {
        console.error('Failed to update listing:', error.code, error.message);
        return res.status(500).json({ message: 'Unable to update listing.' });
    }
});

// Delete an unreserved listing.
router.delete('/:id', (req, res, next) => {
    const listingID = Number(req.params.id);
    if (!isValidID(listingID)) {
        return res.status(400).json({ message: 'Invalid listing ID.' });
    }
    return authorise(['organisation'])(req, res, next);
}, async (req, res) => {
    const listingID = Number(req.params.id);

    try {
        const [listing] = await sql`
            DELETE FROM foodlisting
            WHERE listingid = ${listingID}
                AND organisationid = ${req.user.organisationID}
                AND reservationstatus = B'0'
                AND EXISTS (
                    SELECT 1
                    FROM organisation
                    WHERE organisationid = ${req.user.organisationID}
                        AND approvalstatus = TRUE
                )
            RETURNING listingid
        `;
        if (!listing) {
            const [existingListing] = await sql`
                SELECT listingid, organisationid AS "organisationID"
                FROM foodlisting
                WHERE listingid = ${listingID}
            `;
            if (!existingListing) return res.status(404).json({ message: 'Listing not found.' });
            if (existingListing.organisationID !== req.user.organisationID) {
                return res.status(404).json({ message: 'Listing not found.' });
            }
            const [organisation] = await sql`
                SELECT approvalstatus AS "approvalStatus"
                FROM organisation
                WHERE organisationid = ${req.user.organisationID}
            `;
            if (!organisation) {
                return res.status(401).json({ error: 'The organisation account no longer exists.' });
            }
            if (organisation.approvalStatus !== true) {
                return res.status(403).json({ error: 'Organisation approval is required to manage listings.' });
            }
            return res.status(409).json({ message: 'Reserved listings cannot be deleted.' });
        }
        return res.status(200).json({ message: 'Listing deleted successfully.' });
    } catch (error) {
        if (error.code === '23503') {
            return res.status(409).json({ message: 'Listing has related records and cannot be deleted.' });
        }
        console.error('Failed to delete listing:', error.code, error.message);
        return res.status(500).json({ message: 'Unable to delete listing.' });
    }
});

export default router;

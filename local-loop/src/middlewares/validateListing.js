// Shared validation rules for POST and PATCH.
export const isNonEmptyText = value =>
    typeof value === 'string' && value.trim() !== '';

export const isValidQuantity = value => Number.isFinite(value) && value > 0;

export const isFutureDeadline = value =>
    typeof value === 'string' && Date.parse(value) > Date.now();

export const textFields = [
    'category', 'collectionLocation', 'storageRequirements', 'allergenInformation'
];

export default function validateListing(req, res, next) {
    const body = req.body ?? {};
    const errors = [];

    for (const field of textFields) {
        if (!isNonEmptyText(body[field])) errors.push(`${field} is required`);
    }

    if (!isValidQuantity(body.quantity)) {
        errors.push('Quantity must be greater than zero');
    }
    if (!isFutureDeadline(body.collectionDeadline)) {
        errors.push('Collection deadline must be a valid future date');
    }
    if (errors.length > 0) {
        return res.status(400).json({ message: 'Invalid listing data', errors });
    }
    next();
}

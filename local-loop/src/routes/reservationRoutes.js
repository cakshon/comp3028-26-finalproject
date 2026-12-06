import express from "express";
import * as resCon from "../controllers/reservationController.js";

const router = express.Router();

// Create new reservation
router.post('/listings/:listingID/reserve', resCon.createReservation);
// Get specific reservation
router.get('/reservations/:id', resCon.getReservation);
// Confirm reservation
router.patch('/reservations/:id/confirm', resCon.confirmReservation);
// Close reservation (Mark as successful)
router.patch('/reservations/:id/close', resCon.closeReservation);
// Delete reservation
router.delete('/reservations/:id', resCon.deleteReservation);

export default router;
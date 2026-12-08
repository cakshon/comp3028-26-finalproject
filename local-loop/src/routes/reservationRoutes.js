import express from "express";
import * as resCon from "../controllers/reservationController.js";
import authorise from "../middlewares/authentication.js";

const router = express.Router();

// Create new reservation
router.post('/listings/:listingID/reserve', authorise(["user"]), resCon.createReservation);
// Get specific reservation
router.get('/reservations/:id', authorise(["user", "organisation"]), resCon.getReservation);
// Confirm reservation
router.patch('/reservations/:id/confirm', authorise(["organisation"]), resCon.confirmReservation);
// Close reservation (Mark as successful)
router.patch('/reservations/:id/close', authorise(["organisation"]), resCon.closeReservation);
// Delete reservation
router.delete('/reservations/:id', authorise(["user"]), resCon.deleteReservation);

export default router;
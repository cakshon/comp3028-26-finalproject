import express from 'express';
import cookieParser from 'cookie-parser';
import listingsRouter from './routes/listings.js';
import reservationRouter from './routes/reservationRoutes.js';
import userRouter from './routes/userRoutes.js';
import organisationRouter from './routes/organisationRoutes.js';
import authRouter from './routes/authRoutes.js';
import { errorHandler } from './middlewares/errorHandler.js';

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use('/api/listings', listingsRouter);
app.use('/api', reservationRouter);
app.use('/api', userRouter);
app.use('/api', organisationRouter);
app.use('/api/auth', authRouter);

app.get('/', (req, res) => {
    res.send('Server is running.');
});

app.get('/health', (req, res) => {
    res.status(200).json({ status: 'ok' });
});

app.use(errorHandler);

export default app;
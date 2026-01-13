import express, { Application, Request, Response } from 'express';
import cors from 'cors';
import connectDB from './config/db';
import eventRoutes from './routes/eventRoutes';
import bookingRoutes from './routes/bookingRoutes';

const app: Application = express();

app.use(cors());
app.use(express.json());

app.get('/', (req: Request, res: Response) => {
  res.json({ message: 'Onlybees Ticket Booking API' });
});

console.log('Setting up routes...');

app.get('/test', (req: Request, res: Response) => {
  res.json({ message: 'Test route works!' });
});

app.use('/events', eventRoutes);
app.use('/booking', bookingRoutes);
console.log('Routes configured successfully');

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  connectDB();
});

export default app;

import { Router } from 'express';
import { createEvent, getAllEvents, getEvent } from '../controllers/eventController';

const router = Router();

router.post('/create', createEvent);
router.get('/', getAllEvents);
router.get('/:id', getEvent);

export default router;

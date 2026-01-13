import { Request, Response } from 'express';
import Event from '../models/Event';
import { CreateEventInput } from '../types';

export const createEvent = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, sections }: CreateEventInput = req.body;

    if (!name || !sections || sections.length === 0) {
      res.status(400).json({ error: 'Event name and sections are required' });
      return;
    }

    const eventSections = sections.map((section) => ({
      name: section.name,
      price: section.price,
      capacity: section.capacity,
      remaining: section.capacity
    }));

    const event = await Event.create({
      name,
      sections: eventSections
    });

    res.status(201).json({
      message: 'Event created successfully',
      event
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const getAllEvents = async (req: Request, res: Response): Promise<void> => {
  try {
    const events = await Event.find().sort({ _id: -1 });

    res.status(200).json({
      count: events.length,
      events
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const getEvent = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const event = await Event.findById(id);

    if (!event) {
      res.status(404).json({ error: 'Event not found' });
      return;
    }

    res.status(200).json({ event });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

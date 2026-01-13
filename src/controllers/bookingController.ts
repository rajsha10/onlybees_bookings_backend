import { Request, Response } from 'express';
import Event from '../models/Event';
import Booking from '../models/Booking';

export const createBooking = async (req: Request, res: Response) => {
  const { eventId, sectionId, qty }: { eventId: string; sectionId: string; qty: number } = req.body;

  try {
    const updatedEvent = await Event.findOneAndUpdate(
      { 
        _id: eventId, 
        "sections._id": sectionId,
        "sections.remaining": { $gte: qty } 
      },
      { 
        $inc: { "sections.$.remaining": -qty } 
      },
      { new: true }
    );

    if (!updatedEvent) {
      return res.status(400).json({ 
        error: "Overselling prevented: Not enough seats available." 
      });
    }

    const booking = await Booking.create({ eventId, sectionId, qty });
    res.status(201).json({ message: "Booking successful!", booking });
    
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const listBookings = async (req: Request, res: Response): Promise<void> => {
  try {
    const bookings = await Booking.find()
      .populate('eventId', 'name sections')
      .sort({ createdAt: -1 });

    const bookingsWithSectionInfo = bookings.map((booking: any) => {
      const event = booking.eventId;
      const section = event?.sections?.find(
        (sec: any) => sec._id.toString() === booking.sectionId.toString()
      );

      return {
        _id: booking._id,
        eventId: booking.eventId._id,
        eventName: event?.name,
        sectionId: booking.sectionId,
        sectionName: section?.name,
        sectionPrice: section?.price,
        qty: booking.qty,
        createdAt: booking.createdAt,
        updatedAt: booking.updatedAt
      };
    });

    res.status(200).json({
      count: bookingsWithSectionInfo.length,
      bookings: bookingsWithSectionInfo
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const deleteBooking = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const booking = await Booking.findById(id);

    if (!booking) {
      res.status(404).json({ error: 'Booking not found' });
      return;
    }

    const updatedEvent = await Event.findOneAndUpdate(
      {
        _id: booking.eventId,
        "sections._id": booking.sectionId
      },
      {
        $inc: { "sections.$.remaining": booking.qty }
      },
      { new: true }
    );

    if (!updatedEvent) {
      res.status(400).json({ error: 'Failed to restore seats to event' });
      return;
    }

    await Booking.findByIdAndDelete(id);

    res.status(200).json({
      message: 'Booking deleted successfully',
      restoredSeats: booking.qty
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};
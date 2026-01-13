import mongoose, { Schema, Document } from 'mongoose';

export interface IBooking extends Document {
  eventId: mongoose.Types.ObjectId;  
  sectionId: mongoose.Types.ObjectId;
  qty: number;
  createdAt: Date;
}

const BookingSchema: Schema = new Schema(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },
    sectionId: {
      type: Schema.Types.ObjectId,
      required: true,
    },
    qty: {
      type: Number,
      required: true,
      min: [1, 'Quantity must be at least 1'],
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true, 
  }
);

export default mongoose.model<IBooking>('Booking', BookingSchema);
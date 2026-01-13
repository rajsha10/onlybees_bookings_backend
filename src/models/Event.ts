import mongoose, { Schema, Document } from 'mongoose';

interface ISection {
  name: string;
  price: number;
  capacity: number;
  remaining: number;
}

export interface IEvent extends Document {
  name: string;
  sections: mongoose.Types.DocumentArray<ISection & mongoose.Types.Subdocument>;
}

const SectionSchema = new Schema<ISection>({
  name: { type: String, required: true },
  price: { type: Number, required: true },
  capacity: { type: Number, required: true },
  remaining: { type: Number, required: true }
});

const EventSchema = new Schema<IEvent>({
  name: { type: String, required: true },
  sections: [SectionSchema]
});

export default mongoose.model<IEvent>('Event', EventSchema);
export interface SectionInput {
  name: string;
  price: number;
  capacity: number;
}

export interface CreateEventInput {
  name: string;
  sections: SectionInput[];
}

export interface CreateBookingInput {
  eventId: string;
  sectionId: string;
  qty: number;
}

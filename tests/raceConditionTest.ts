import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Event from '../src/models/Event';
import Booking from '../src/models/Booking';

dotenv.config();

const PORT = process.env.PORT || 3000;
const API_URL = `http://localhost:${PORT}/booking`;

const testRaceCondition = async () => {
  try {
    console.log('🧪 Starting REAL-WORLD Race Condition Test...\n');

    const mongoURI = process.env.MONGO_URI;
    if (!mongoURI) throw new Error('MONGO_URI is not defined');

    await mongoose.connect(mongoURI);
    console.log('Connected to MongoDB for setup\n');

    await Booking.deleteMany({});
    await Event.deleteMany({});
    
    const event = await Event.create({
      name: 'Concurrency Test Concert',
      sections: [
        {
          name: 'VIP',
          price: 500,
          capacity: 5,
          remaining: 5 
        }
      ]
    });

    const eventId = event._id.toString();
    const sectionId = (event.sections[0] as any)._id.toString();

    console.log(` Created Event: ${event.name}`);
    console.log(` Section: VIP | Capacity: 5 | Remaining: 5\n`);
    console.log(` Simulating 10 users hitting the API simultaneously for 1 seat each...\n`);

    const bookingAttempts = Array.from({ length: 10 }, (_, i) =>
      fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventId, sectionId, qty: 1 })
      }).then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed');
        return data;
      })
    );

    const results = await Promise.allSettled(bookingAttempts);

    console.log(' API Response Summary:');
    console.log('─────────────────────────────────────────');

    const successful = results.filter(r => r.status === 'fulfilled').length;
    const failed = results.filter(r => r.status === 'rejected').length;

    results.forEach((res, i) => {
      if (res.status === 'fulfilled') {
        console.log(`    Request ${i + 1}: Success`);
      } else {
        console.log(`Request ${i + 1}: ${res.reason.message}`);
      }
    });

    console.log(`\n Total Success: ${successful}`);
    console.log(`Total Denied: ${failed}`);

    const updatedEvent = await Event.findById(eventId);
    const finalRemaining = updatedEvent?.sections[0].remaining;
    const totalBookings = await Booking.countDocuments({ eventId });

    console.log('\n Database Verification:');
    console.log(`   - Final Seats in DB: ${finalRemaining}`);
    console.log(`   - Total Bookings in DB: ${totalBookings}`);

    if (finalRemaining === 0 && totalBookings === 5) {
      console.log('\n TEST PASSED: Exactly 5 seats were sold. Zero overselling detected!');
      console.log('   The atomic findOneAndUpdate mechanism successfully blocked 5 concurrent requests.');
    } else {
      console.log('\n TEST FAILED: Data inconsistency detected.');
    }

    await mongoose.connection.close();
    process.exit(0);

  } catch (error: any) {
    console.error(' Test Error:', error.message);
    process.exit(1);
  }
};

testRaceCondition();
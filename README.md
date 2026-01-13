# Onlybees Ticket Booking API

A ticket booking system built with Node.js, TypeScript, Express, and MongoDB.

## Table of Contents
- [The Overselling Problem](#the-overselling-problem)
- [Solution: Atomic Locking Mechanism](#solution-atomic-locking-mechanism)
- [Project Structure](#project-structure)
- [Tech Stack](#tech-stack)
- [Installation](#installation)
- [API Endpoints](#api-endpoints)
- [Running the Concurrency Test](#running-the-concurrency-test)
- [Why This Approach is Safe](#why-this-approach-is-safe)

---

## The Overselling Problem

### What is Overselling?

In a ticket booking system, **overselling** occurs when the system sells more tickets than the available capacity. This happens due to **race conditions** in concurrent environments.

### How Does a Race Condition Cause Overselling?

Consider this scenario with a section having **5 available seats**:

1. **Request A** reads: "5 seats available"
2. **Request B** reads: "5 seats available" (before Request A updates)
3. **Request A** books 3 seats → Updates remaining to 2
4. **Request B** books 3 seats → Updates remaining to -1

**Result:** 6 tickets sold for 5 seats = **Overselling**

### Why Traditional Read-Then-Write Fails

```typescript
const event = await Event.findById(eventId);
const section = event.sections.id(sectionId);

if (section.remaining >= qty) {
  section.remaining -= qty;
  await event.save();
}
```

**Problem:** Between the `if` check and the `save()`, another request can change the data. This creates a **time-of-check to time-of-use (TOCTOU)** vulnerability.

---

## Solution: Atomic Locking Mechanism

### Our Implementation

We use MongoDB's **atomic `findOneAndUpdate`** with conditional updates:

```typescript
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
    error: "Not enough seats available"
  });
}
```

### Why This is Safe

1. **Atomicity**: MongoDB executes the query, condition check, and update as a **single atomic operation**
2. **Optimistic Locking**: Only updates if the condition (`remaining >= qty`) is still true at the moment of execution
3. **No Race Window**: No gap between checking availability and updating the count
4. **Database-Level Guarantee**: MongoDB's write concern ensures the operation is isolated

### Visual Comparison

**Without Atomic Operations:**
```
Request A: Read (5 seats) → Check → Sleep → Update (2 seats)
Request B:      Read (5 seats) → Check → Update (-1 seats) 
```

**With Atomic Operations:**
```
Request A: Atomic(Check + Update → 2 seats) 
Request B: Atomic(Check fails → No update) 
```

---

## Project Structure

```
onlybees_tickets_backend/
├── src/
│   ├── config/
│   │   └── db.ts              # Database connection logic
│   ├── controllers/
│   │   ├── eventController.ts  # Logic for Create Event & Get Event
│   │   └── bookingController.ts # Logic for Concurrency-Safe Booking
│   ├── models/
│   │   ├── Event.ts           # Mongoose Event & Section schema
│   │   └── Booking.ts         # Mongoose Booking schema
│   ├── routes/
│   │   ├── eventRoutes.ts     # Routes for /events/...
│   │   └── bookingRoutes.ts   # Routes for /book
│   ├── types/
│   │   └── index.ts           # Shared TypeScript interfaces
│   └── index.ts               # Main entry point (Express app)
├── tests/
│   └── raceConditionTest.ts   # Parallel request simulation script
├── .env                       # Environment variables
├── package.json               # Dependencies & scripts
├── tsconfig.json              # TypeScript configuration
└── README.md                  # This file
```

---

## Tech Stack

- **Language:** TypeScript
- **Runtime:** Node.js
- **Framework:** Express
- **Database:** MongoDB with Mongoose ODM
- **Concurrency Control:** Atomic MongoDB operations

---

## Installation

### Prerequisites

- Node.js (v16+)
- MongoDB (local or Atlas)

### Steps

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd onlybees_tickets_backend
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Create `.env` file**
   ```env
   MONGO_URI=mongodb://localhost:27017/onlybees_tickets
   PORT=3000
   ```

4. **Run the server**
   ```bash
   npm run dev
   ```

   Server will start at `http://localhost:3000`

---

## API Endpoints

### 1. Create Event
**POST** `/events/create`

Creates a new event with multiple sections.

**Request Body:**
```json
{
  "name": "Rock Concert 2026",
  "sections": [
    {
      "name": "VIP",
      "price": 150,
      "capacity": 100
    },
    {
      "name": "General",
      "price": 50,
      "capacity": 500
    }
  ]
}
```

**Response:**
```json
{
  "message": "Event created successfully",
  "event": {
    "_id": "507f1f77bcf86cd799439011",
    "name": "Rock Concert 2026",
    "sections": [...]
  }
}
```

---

### 2. Get Event by ID
**GET** `/events/:id`

Returns event details with remaining seats per section.

**Response:**
```json
{
  "event": {
    "_id": "507f1f77bcf86cd799439011",
    "name": "Rock Concert 2026",
    "sections": [
      {
        "_id": "507f191e810c19729de860ea",
        "name": "VIP",
        "price": 150,
        "capacity": 100,
        "remaining": 100
      }
    ]
  }
}
```

---

### 3. Create Booking
**POST** `/book`

Books tickets atomically (prevents overselling).

**Request Body:**
```json
{
  "eventId": "507f1f77bcf86cd799439011",
  "sectionId": "507f191e810c19729de860ea",
  "qty": 2
}
```

**Success Response:**
```json
{
  "message": "Booking successful!",
  "booking": {
    "_id": "507f1f77bcf86cd799439012",
    "eventId": "507f1f77bcf86cd799439011",
    "sectionId": "507f191e810c19729de860ea",
    "qty": 2,
    "createdAt": "2026-01-13T10:30:00.000Z"
  }
}
```

**Error Response (Overselling Prevented):**
```json
{
  "error": "Overselling prevented: Not enough seats available."
}
```

---

### 4. List All Bookings
**GET** `/book`

Returns all bookings with event information.

**Response:**
```json
{
  "count": 5,
  "bookings": [
    {
      "_id": "507f1f77bcf86cd799439012",
      "eventId": {
        "_id": "507f1f77bcf86cd799439011",
        "name": "Rock Concert 2026"
      },
      "sectionId": "507f191e810c19729de860ea",
      "qty": 2,
      "createdAt": "2026-01-13T10:30:00.000Z"
    }
  ]
}
```

---

## Running the Concurrency Test

The test simulates **10 concurrent booking requests** for a section with only **5 seats**.

### Run the Test

```bash
npm test
```

### Expected Output

```
Starting Race Condition Test...

Connected to MongoDB

Cleaned up existing data

Created event: Test Concert
  Section: VIP
   Capacity: 5
   Initial Remaining: 5

 Simulating 10 concurrent booking requests for 1 seat each...

    Request 1: Booking successful
    Request 2: Booking successful
    Request 3: Booking successful
    Request 4: Booking successful
    Request 5: Booking successful
    Request 6: Not enough seats available
    Request 7: Not enough seats available
    Request 8: Not enough seats available
    Request 9: Not enough seats available
    Request 10: Not enough seats available

 Results Summary:
─────────────────────────────────────────
 Successful bookings: 5
 Failed bookings: 5

 Final remaining seats: 0
   Expected: 0

   TEST PASSED: No overselling occurred!
   The atomic locking mechanism works correctly.

 Total bookings in database: 5

Disconnected from MongoDB
```

### What This Proves

1. **Exactly 5 bookings** succeeded (matching capacity)
2. **Remaining seats = 0** (no negative values)
3. **5 requests failed** gracefully (no overselling)
4. **Database consistency**: Booking count matches successful requests

---

## Why This Approach is Safe

### 1. Single Atomic Operation
MongoDB guarantees that `findOneAndUpdate` is **atomic at the document level**. The check and update happen in a single, indivisible operation.

### 2. Optimistic Concurrency Control
The query condition acts as a version check:
```javascript
"sections.remaining": { $gte: qty }
```

If 1000 requests arrive simultaneously, MongoDB will:
- Serialize them internally
- Only allow updates that satisfy the condition at execution time
- Return `null` for failed updates (seat availability changed)

### 3. No Lost Updates
Traditional approaches can have "lost updates":
```typescript
const event = await Event.findById(id);
event.sections[0].remaining -= 1;  
await event.save(); 
```

Our approach uses `$inc`, which MongoDB handles atomically:
```typescript
$inc: { "sections.$.remaining": -qty }
```

### 4. Prevents TOCTOU Vulnerabilities
**Time-of-Check to Time-of-Use (TOCTOU)** bugs are eliminated because there's no time gap between checking and using the data.

### 5. Database-Level Isolation
MongoDB's write concern and isolation levels ensure that even in a distributed/replica set environment, writes are properly isolated.

---

## Key Takeaways

1. **Never use read-then-write** for critical updates in concurrent systems
2. **Use atomic operations** (`findOneAndUpdate` with conditional queries)
3. **Test concurrency** explicitly with tools like `Promise.all()`
4. **Database-level atomicity** is more reliable than application-level locks
5. **Handle failures gracefully** - not all requests will succeed under high load

---

## Future Enhancements

- Add distributed locking with Redis for multi-instance deployments
- Implement optimistic locking with version fields (`__v`)
- Add rate limiting to prevent abuse
- Implement queue-based booking for high-traffic events
- Add transaction support for complex multi-document operations

---

## License

ISC

---

## Contact

For questions about the concurrency implementation, refer to:
- [src/controllers/bookingController.ts](src/controllers/bookingController.ts) - Atomic booking logic
- [tests/raceConditionTest.ts](tests/raceConditionTest.ts) - Concurrency test proof

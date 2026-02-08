# LocalLease (MVP)

A hyper-local equipment rental marketplace. Neighbors can rent out tools, appliances, or party gear to each other.

## Features
- **Listing API:** Add items (Drills, Pressure Washers, etc.) with photos and prices.
- **Rental Logic:** Handles availability tracking (Available -> Rented -> Returned).
- **Stripe Integration:** Secure payments via Stripe Checkout.
- **No Database:** Uses a simple JSON file for storage (easy to deploy/demo).

## Setup

1. **Prerequisites:**
   - Node.js installed.
   - A [Stripe Account](https://stripe.com/) (Test Mode).

2. **Installation:**
   ```bash
   git clone https://github.com/YOUR_USERNAME/local-lease.git
   cd local-lease
   npm install
   ```

3. **Configuration:**
   - Copy `.env.example` to `.env`:
     ```bash
     cp .env.example .env
     ```
   - Add your Stripe Secret Key (`sk_test_...`).

4. **Running Locally:**
   ```bash
   node server.js
   ```

## Usage

### 1. List Items (GET /api/items)
See all available tools in the neighborhood.

### 2. Add Item (POST /api/items)
```json
{
  "title": "Dewalt Drill",
  "description": "Powerful 20V drill, includes bits.",
  "pricePerDay": 15.00,
  "ownerId": "user_123",
  "imageUrl": "https://example.com/drill.jpg"
}
```

### 3. Rent Item (POST /api/rent)
Generates a Stripe Checkout URL for payment.
```json
{
  "itemId": "item_uuid",
  "renterId": "renter_456",
  "days": 2
}
```

### 4. Return Item (POST /api/rentals/:id/return)
Marks the rental as complete and makes the item available again.

## License
MIT

require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const Stripe = require('stripe');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data.json');
const stripe = Stripe(process.env.STRIPE_SECRET_KEY);

app.use(cors());
app.use(bodyParser.json());
app.use(express.static('public'));

// --- Helper Functions ---
function readData() {
    try {
        if (!fs.existsSync(DATA_FILE)) {
            const initialData = { users: [], items: [], rentals: [] };
            fs.writeFileSync(DATA_FILE, JSON.stringify(initialData));
            return initialData;
        }
        return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    } catch (err) {
        return { users: [], items: [], rentals: [] };
    }
}

function writeData(data) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

// --- Routes ---

// 1. List Items (Marketplace Feed)
app.get('/api/items', (req, res) => {
    const data = readData();
    // Filter out items that are currently rented out? (Optional complexity)
    res.json(data.items);
});

// 2. Add an Item (Lender)
app.post('/api/items', (req, res) => {
    const { title, description, pricePerDay, ownerId, imageUrl, location } = req.body;
    
    if (!title || !pricePerDay || !ownerId) {
        return res.status(400).json({ error: "Missing required fields" });
    }

    const data = readData();
    const newItem = {
        id: uuidv4(),
        title,
        description,
        pricePerDay: parseFloat(pricePerDay),
        ownerId,
        imageUrl: imageUrl || 'https://via.placeholder.com/150',
        location: location || 'Neighborhood',
        available: true,
        createdAt: new Date().toISOString()
    };

    data.items.push(newItem);
    writeData(data);
    res.status(201).json(newItem);
});

// 3. Create Rental Session (Renter -> Stripe Checkout)
app.post('/api/rent', async (req, res) => {
    const { itemId, renterId, days } = req.body;
    const data = readData();
    
    const item = data.items.find(i => i.id === itemId);
    if (!item) return res.status(404).json({ error: "Item not found" });
    if (!item.available) return res.status(400).json({ error: "Item is currently unavailable" });

    const totalAmount = item.pricePerDay * days; // dollars
    const amountInCents = Math.round(totalAmount * 100);

    try {
        // Create a Stripe Checkout Session
        const session = await stripe.checkout.sessions.create({
            payment_method_types: ['card'],
            line_items: [{
                price_data: {
                    currency: 'usd',
                    product_data: {
                        name: `Rental: ${item.title} (${days} days)`,
                        images: [item.imageUrl],
                    },
                    unit_amount: amountInCents,
                },
                quantity: 1,
            }],
            mode: 'payment',
            success_url: `${process.env.FRONTEND_URL}/success.html?session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${process.env.FRONTEND_URL}/cancel.html`,
            metadata: {
                itemId,
                renterId,
                days,
                ownerId: item.ownerId
            }
        });

        res.json({ url: session.url });
    } catch (error) {
        console.error("Stripe Error:", error);
        res.status(500).json({ error: error.message });
    }
});

// 4. Webhook (Handle Successful Payment)
// In a real app, use `express.raw({type: 'application/json'})` for signature verification
app.post('/api/webhook', async (req, res) => {
    const event = req.body;

    if (event.type === 'checkout.session.completed') {
        const session = event.data.object;
        const { itemId, renterId, days } = session.metadata;

        const data = readData();
        
        // Create Rental Record
        const rental = {
            id: uuidv4(),
            itemId,
            renterId,
            days: parseInt(days),
            startDate: new Date().toISOString(),
            status: 'active',
            paymentId: session.id,
            amountTotal: session.amount_total / 100
        };
        
        // Mark item as unavailable
        const itemIndex = data.items.findIndex(i => i.id === itemId);
        if (itemIndex !== -1) {
            data.items[itemIndex].available = false;
        }

        data.rentals.push(rental);
        writeData(data);
        console.log(`Rental confirmed for Item ${itemId}`);
    }

    res.json({ received: true });
});

// 5. Return Item (Mark as Available)
app.post('/api/rentals/:id/return', (req, res) => {
    const { id } = req.params;
    const data = readData();
    
    const rental = data.rentals.find(r => r.id === id);
    if (!rental) return res.status(404).json({ error: "Rental not found" });

    rental.status = 'completed';
    rental.returnedAt = new Date().toISOString();

    const itemIndex = data.items.findIndex(i => i.id === rental.itemId);
    if (itemIndex !== -1) {
        data.items[itemIndex].available = true;
    }

    writeData(data);
    res.json(rental);
});

app.listen(PORT, () => {
    console.log(`LocalLease running on http://localhost:${PORT}`);
});

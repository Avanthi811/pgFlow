import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import * as db from './db.js';
import { askAI } from './ai.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || '';

// Middlewares
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Initialize Database & Seed
await db.initDB(MONGODB_URI);
await db.seedDBIfEmpty();

// --- API ROUTES ---

// 1. PGs
app.get('/api/pgs', async (req, res) => {
  try {
    const pgs = await db.getPGs();
    res.json(pgs);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/pgs', async (req, res) => {
  try {
    const newPg = await db.addPG(req.body);
    res.status(201).json(newPg);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// 2. Rooms
app.get('/api/rooms', async (req, res) => {
  try {
    const rooms = await db.getRooms();
    res.json(rooms);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/rooms', async (req, res) => {
  try {
    const newRoom = await db.addRoom(req.body);
    res.status(201).json(newRoom);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// 3. Tenants
app.get('/api/tenants', async (req, res) => {
  try {
    const tenants = await db.getTenants();
    res.json(tenants);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/tenants', async (req, res) => {
  try {
    const newTenant = await db.addTenant(req.body);
    
    // Automatically generate standard payments for this tenant for April, May, June, July
    const months = ['April 2026', 'May 2026', 'June 2026', 'July 2026'];
    for (let i = 0; i < months.length; i++) {
      const isJuly = months[i] === 'July 2026';
      await db.addPayment({
        tenantId: newTenant.id || newTenant._id.toString(),
        month: months[i],
        amount: newTenant.rentAmount,
        paymentDate: isJuly ? null : '2026-06-05', // mark past ones as paid for clean mock demo
        status: isJuly ? 'Pending' : 'Paid'
      });
    }

    res.status(201).json(newTenant);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.delete('/api/tenants/:id', async (req, res) => {
  try {
    const deleted = await db.deleteTenant(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Tenant not found' });
    res.json({ message: 'Tenant and associated payments deleted successfully', tenant: deleted });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 4. Payments
app.get('/api/payments', async (req, res) => {
  try {
    const payments = await db.getPayments();
    res.json(payments);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/payments/:id/status', async (req, res) => {
  try {
    const { status, paymentDate, screenshotUrl } = req.body;
    const updated = await db.updatePaymentStatus(req.params.id, status, paymentDate, screenshotUrl);
    if (!updated) return res.status(404).json({ error: 'Payment record not found' });
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/payments/:id/upload-screenshot', async (req, res) => {
  try {
    const { screenshot } = req.body;
    if (!screenshot) return res.status(400).json({ error: 'Screenshot data is required' });
    const updated = await db.uploadPaymentScreenshot(req.params.id, screenshot);
    if (!updated) return res.status(404).json({ error: 'Payment record not found' });
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/payments/:id/remind', async (req, res) => {
  try {
    const { reminderTimestamp } = req.body;
    if (!reminderTimestamp) return res.status(400).json({ error: 'reminderTimestamp is required' });
    const updated = await db.updatePaymentReminder(req.params.id, reminderTimestamp);
    if (!updated) return res.status(404).json({ error: 'Payment record not found' });
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 5. Complaints
app.get('/api/complaints', async (req, res) => {
  try {
    const complaints = await db.getComplaints();
    res.json(complaints);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/complaints', async (req, res) => {
  try {
    const newComplaint = await db.addComplaint(req.body);
    res.status(201).json(newComplaint);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.put('/api/complaints/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    const updated = await db.updateComplaintStatus(req.params.id, status);
    if (!updated) return res.status(404).json({ error: 'Complaint not found' });
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 6. AI Assistant Route
app.post('/api/ai/chat', async (req, res) => {
  try {
    const { message, tenantId } = req.body;
    if (!message) return res.status(400).json({ error: 'Message field is required' });
    const reply = await askAI(message, tenantId);
    res.json({ reply });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 7. Reset DB Route (Utility for Hackathon demo restarts)
app.post('/api/db/reset', async (req, res) => {
  try {
    await db.resetDB();
    res.json({ message: 'Database successfully reset to default seed records' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Start Server
app.listen(PORT, () => {
  console.log(`PGFlow Backend listening on port ${PORT}`);
});

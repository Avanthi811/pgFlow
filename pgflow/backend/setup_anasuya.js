import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '.env') });

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb+srv://avanthikanamarlapudi_db_user:pgfloww@cluster0.lhu36no.mongodb.net/?appName=Cluster0';

const PGSchema = new mongoose.Schema({
  name: { type: String, required: true },
  address: { type: String, required: true }
});

const RoomSchema = new mongoose.Schema({
  pgId: { type: mongoose.Schema.Types.ObjectId, ref: 'PG', required: true },
  roomNumber: { type: String, required: true },
  capacity: { type: Number, required: true },
  occupied: { type: Number, default: 0 },
  rent: { type: Number, required: true }
});

const TenantSchema = new mongoose.Schema({
  name: { type: String, required: true },
  phone: { type: String, required: true },
  aadhaar: { type: String },
  joiningDate: { type: String, required: true },
  pgId: { type: mongoose.Schema.Types.ObjectId, ref: 'PG', required: true },
  roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true },
  rentAmount: { type: Number, required: true },
  deposit: { type: Number, required: true },
  dueDate: { type: String, required: true }
});

const PaymentSchema = new mongoose.Schema({
  tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true },
  month: { type: String, required: true },
  amount: { type: Number, required: true },
  paymentDate: { type: String },
  status: { type: String, enum: ['Paid', 'Pending', 'Overdue', 'Under Review'], default: 'Pending' },
  screenshotUrl: { type: String },
  reminderTimestamp: { type: String }
});

async function run() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(MONGODB_URI);
    console.log('Connected!');

    const PGModel = mongoose.model('PG', PGSchema);
    const RoomModel = mongoose.model('Room', RoomSchema);
    const TenantModel = mongoose.model('Tenant', TenantSchema);
    const PaymentModel = mongoose.model('Payment', PaymentSchema);

    // Find Green Nest PG
    const pg = await PGModel.findOne({ name: 'Green Nest PG' });
    if (!pg) {
      console.log('Green Nest PG not found! Seed script probably has not populated it yet.');
      process.exit(1);
    }

    // Find Room 102
    const room = await RoomModel.findOne({ pgId: pg._id, roomNumber: '102' });
    if (!room) {
      console.log('Room 102 not found!');
      process.exit(1);
    }

    // Check if anasuya exists
    let tenant = await TenantModel.findOne({ name: 'anasuya' });
    if (!tenant) {
      console.log('Creating tenant anasuya...');
      tenant = await TenantModel.create({
        name: 'anasuya',
        phone: '9876549876',
        aadhaar: '000111222333',
        joiningDate: '2026-07-06',
        pgId: pg._id,
        roomId: room._id,
        rentAmount: 8000,
        deposit: 3000,
        dueDate: '5'
      });
      console.log('Tenant anasuya created with ID:', tenant._id);
    } else {
      console.log('Tenant anasuya already exists. Updating details...');
      tenant.phone = '9876549876';
      tenant.aadhaar = '000111222333';
      tenant.joiningDate = '2026-07-06';
      tenant.rentAmount = 8000;
      tenant.deposit = 3000;
      tenant.dueDate = '5';
      await tenant.save();
    }

    // Upsert payments
    const months = [
      { name: 'April 2026', status: 'Paid', date: '2026-06-05' },
      { name: 'May 2026', status: 'Paid', date: '2026-06-05' },
      { name: 'June 2026', status: 'Overdue', date: null },
      { name: 'July 2026', status: 'Pending', date: null }
    ];

    for (const m of months) {
      let p = await PaymentModel.findOne({ tenantId: tenant._id, month: m.name });
      if (!p) {
        console.log(`Creating payment for ${m.name}...`);
        await PaymentModel.create({
          tenantId: tenant._id,
          month: m.name,
          amount: tenant.rentAmount,
          paymentDate: m.date,
          status: m.status,
          screenshotUrl: null,
          reminderTimestamp: null
        });
      } else {
        console.log(`Updating payment for ${m.name}...`);
        p.status = m.status;
        p.paymentDate = m.date;
        p.screenshotUrl = null;
        p.reminderTimestamp = null;
        await p.save();
      }
    }

    console.log('Data setup completed successfully!');
  } catch (error) {
    console.error('Error occurred:', error);
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected.');
  }
}

run();

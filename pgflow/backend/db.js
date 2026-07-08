import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, 'data');
const JSON_DB_PATH = path.join(DATA_DIR, 'database.json');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

let isMongoDBConnected = false;
let useLocalJSON = false;
let localData = {
  pgs: [],
  rooms: [],
  tenants: [],
  payments: [],
  complaints: []
};

// MongoDB Schema Definitions
const PGSchema = new mongoose.Schema({
  name: { type: String, required: true },
  address: { type: String, required: true }
});

const RoomSchema = new mongoose.Schema({
  pgId: { type: mongoose.Schema.Types.ObjectId, ref: 'PG', required: true },
  roomNumber: { type: String, required: true },
  capacity: { type: Number, required: true },
  occupied: { type: Number, default: 0 },
  rent: { type: Number, required: true } // Rent per bed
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
  month: { type: String, required: true }, // e.g. "July 2026"
  amount: { type: Number, required: true },
  paymentDate: { type: String },
  status: { type: String, enum: ['Paid', 'Pending', 'Overdue', 'Under Review'], default: 'Pending' },
  screenshotUrl: { type: String },
  reminderTimestamp: { type: String }
});


const ComplaintSchema = new mongoose.Schema({
  tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true },
  title: { type: String, required: true },
  description: { type: String, required: true },
  status: { type: String, enum: ['Open', 'In Progress', 'Resolved'], default: 'Open' },
  createdAt: { type: String, required: true }
});

let PGModel, RoomModel, TenantModel, PaymentModel, ComplaintModel;

// Helper to save JSON database to disk
const saveLocalData = () => {
  try {
    fs.writeFileSync(JSON_DB_PATH, JSON.stringify(localData, null, 2), 'utf-8');
  } catch (error) {
    console.error('Failed to write to local JSON database:', error);
  }
};

// Helper to load JSON database from disk
const loadLocalData = () => {
  try {
    if (fs.existsSync(JSON_DB_PATH)) {
      const dataStr = fs.readFileSync(JSON_DB_PATH, 'utf-8');
      localData = JSON.parse(dataStr);
    } else {
      localData = { pgs: [], rooms: [], tenants: [], payments: [], complaints: [] };
      saveLocalData();
    }
  } catch (error) {
    console.error('Failed to read local JSON database:', error);
    localData = { pgs: [], rooms: [], tenants: [], payments: [], complaints: [] };
  }
};

// Initialize DB Connection
export const initDB = async (mongoURI) => {
  if (mongoURI) {
    try {
      console.log('Attempting to connect to MongoDB...');
      await mongoose.connect(mongoURI, { serverSelectionTimeoutMS: 3000 });
      isMongoDBConnected = true;
      console.log('MongoDB Connected successfully!');
      
      // Initialize Models
      PGModel = mongoose.model('PG', PGSchema);
      RoomModel = mongoose.model('Room', RoomSchema);
      TenantModel = mongoose.model('Tenant', TenantSchema);
      PaymentModel = mongoose.model('Payment', PaymentSchema);
      ComplaintModel = mongoose.model('Complaint', ComplaintSchema);
    } catch (err) {
      console.warn('MongoDB connection failed. Falling back to local JSON database storage.');
      useLocalJSON = true;
      loadLocalData();
    }
  } else {
    console.log('No MongoDB URI provided. Using local JSON database storage.');
    useLocalJSON = true;
    loadLocalData();
  }
};

// Seeding Script
export const seedDBIfEmpty = async () => {
  const pgsCount = useLocalJSON ? localData.pgs.length : await PGModel.countDocuments();
  if (pgsCount > 0) {
    console.log('Database already contains data. Skipping seeding.');
    return;
  }

  console.log('Seeding initial mock data for demo...');
  
  const mockPGs = [
    { name: 'Green Nest PG', address: '12, Sector 45, Gurugram, HR' },
    { name: 'Sai Residency PG', address: '245, HSR Layout Sector 3, Bengaluru, KA' },
    { name: 'Comfort Stay PG', address: '45A, Phase 2, Hinjewadi, Pune, MH' }
  ];

  if (useLocalJSON) {
    localData.pgs = mockPGs.map((pg, index) => ({ id: `pg_${index + 1}`, ...pg }));
    
    // Rooms
    const mockRooms = [
      // Green Nest PG (pg_1)
      { id: 'room_101', pgId: 'pg_1', roomNumber: '101', capacity: 2, occupied: 2, rent: 8000 },
      { id: 'room_102', pgId: 'pg_1', roomNumber: '102', capacity: 3, occupied: 2, rent: 7000 },
      { id: 'room_201', pgId: 'pg_1', roomNumber: '201', capacity: 2, occupied: 1, rent: 8500 },
      { id: 'room_202', pgId: 'pg_1', roomNumber: '202', capacity: 1, occupied: 1, rent: 12000 },
      
      // Sai Residency PG (pg_2)
      { id: 'room_301', pgId: 'pg_2', roomNumber: '301', capacity: 2, occupied: 2, rent: 9000 },
      { id: 'room_302', pgId: 'pg_2', roomNumber: '302', capacity: 4, occupied: 3, rent: 6000 },
      { id: 'room_401', pgId: 'pg_2', roomNumber: '401', capacity: 2, occupied: 2, rent: 9500 },
      { id: 'room_402', pgId: 'pg_2', roomNumber: '402', capacity: 1, occupied: 0, rent: 14000 },

      // Comfort Stay PG (pg_3)
      { id: 'room_501', pgId: 'pg_3', roomNumber: '101', capacity: 2, occupied: 1, rent: 7500 },
      { id: 'room_502', pgId: 'pg_3', roomNumber: '102', capacity: 3, occupied: 2, rent: 6500 },
      { id: 'room_503', pgId: 'pg_3', roomNumber: '201', capacity: 2, occupied: 2, rent: 8000 }
    ];
    localData.rooms = mockRooms;

    // Tenants
    const mockTenants = [
      { id: 't_1', name: 'Rahul Sharma', phone: '9876543210', aadhaar: '1234-5678-9012', joiningDate: '2025-08-15', pgId: 'pg_1', roomId: 'room_101', rentAmount: 8000, deposit: 16000, dueDate: '5' },
      { id: 't_2', name: 'Aryan Goel', phone: '9812345678', aadhaar: '2345-6789-0123', joiningDate: '2025-09-01', pgId: 'pg_1', roomId: 'room_101', rentAmount: 8000, deposit: 16000, dueDate: '5' },
      { id: 't_3', name: 'Priya Patel', phone: '9988776655', aadhaar: '3456-7890-1234', joiningDate: '2026-01-10', pgId: 'pg_1', roomId: 'room_102', rentAmount: 7000, deposit: 14000, dueDate: '5' },
      { id: 't_4', name: 'Aman Verma', phone: '9765432109', aadhaar: '4567-8901-2345', joiningDate: '2026-02-05', pgId: 'pg_1', roomId: 'room_102', rentAmount: 7000, deposit: 14000, dueDate: '5' },
      { id: 't_5', name: 'Neha Gupta', phone: '9543210987', aadhaar: '5678-9012-3456', joiningDate: '2026-03-20', pgId: 'pg_1', roomId: 'room_201', rentAmount: 8500, deposit: 17000, dueDate: '10' },
      { id: 't_6', name: 'Kabir Mehta', phone: '9432109876', aadhaar: '6789-0123-4567', joiningDate: '2025-10-15', pgId: 'pg_1', roomId: 'room_202', rentAmount: 12000, deposit: 24000, dueDate: '5' },

      { id: 't_7', name: 'Vikram Singh', phone: '9321098765', aadhaar: '7890-1234-5678', joiningDate: '2025-05-01', pgId: 'pg_2', roomId: 'room_301', rentAmount: 9000, deposit: 18000, dueDate: '5' },
      { id: 't_8', name: 'Rohan Joshi', phone: '9210987654', aadhaar: '8901-2345-6789', joiningDate: '2025-06-15', pgId: 'pg_2', roomId: 'room_301', rentAmount: 9000, deposit: 18000, dueDate: '5' },
      { id: 't_9', name: 'Sneha Rao', phone: '9109876543', aadhaar: '9012-3456-7890', joiningDate: '2025-11-20', pgId: 'pg_2', roomId: 'room_302', rentAmount: 6000, deposit: 12000, dueDate: '5' },
      { id: 't_10', name: 'Ananya Nair', phone: '9098765432', aadhaar: '0123-4567-8901', joiningDate: '2026-04-01', pgId: 'pg_2', roomId: 'room_302', rentAmount: 6000, deposit: 12000, dueDate: '5' },
      { id: 't_11', name: 'Tanmay Bhatt', phone: '9988998899', aadhaar: '1234-1234-1234', joiningDate: '2026-05-10', pgId: 'pg_2', roomId: 'room_302', rentAmount: 6000, deposit: 12000, dueDate: '15' },
      { id: 't_12', name: 'Ishaan Sen', phone: '9876987698', aadhaar: '2345-2345-2345', joiningDate: '2025-07-01', pgId: 'pg_2', roomId: 'room_401', rentAmount: 9500, deposit: 19000, dueDate: '5' },
      { id: 't_13', name: 'Divya Das', phone: '9765976597', aadhaar: '3456-3456-3456', joiningDate: '2025-07-15', pgId: 'pg_2', roomId: 'room_401', rentAmount: 9500, deposit: 19000, dueDate: '5' },

      { id: 't_14', name: 'Abhishek Roy', phone: '9654965496', aadhaar: '4567-4567-4567', joiningDate: '2026-02-10', pgId: 'pg_3', roomId: 'room_501', rentAmount: 7500, deposit: 15000, dueDate: '5' },
      { id: 't_15', name: 'Ritu Phogat', phone: '9543954395', aadhaar: '5678-5678-5678', joiningDate: '2026-03-01', pgId: 'pg_3', roomId: 'room_502', rentAmount: 6500, deposit: 13000, dueDate: '5' },
      { id: 't_16', name: 'Aditya Raj', phone: '9432943294', aadhaar: '6789-6789-6789', joiningDate: '2026-03-15', pgId: 'pg_3', roomId: 'room_502', rentAmount: 6500, deposit: 13000, dueDate: '5' },
      { id: 't_17', name: 'Siddharth Sen', phone: '9321932193', aadhaar: '7890-7890-7890', joiningDate: '2025-12-01', pgId: 'pg_3', roomId: 'room_503', rentAmount: 8000, deposit: 16000, dueDate: '5' },
      { id: 't_18', name: 'Karan Malhotra', phone: '9210921092', aadhaar: '8901-8901-8901', joiningDate: '2025-12-05', pgId: 'pg_3', roomId: 'room_503', rentAmount: 8000, deposit: 16000, dueDate: '5' }
    ];
    localData.tenants = mockTenants;

    // Payments
    const mockPayments = [];
    const months = ['April 2026', 'May 2026', 'June 2026', 'July 2026'];
    
    // Generate payments for tenants
    localData.tenants.forEach(tenant => {
      // April
      mockPayments.push({
        id: `pay_${tenant.id}_apr`,
        tenantId: tenant.id,
        month: 'April 2026',
        amount: tenant.rentAmount,
        paymentDate: '2026-04-04',
        status: 'Paid'
      });
      // May
      mockPayments.push({
        id: `pay_${tenant.id}_may`,
        tenantId: tenant.id,
        month: 'May 2026',
        amount: tenant.rentAmount,
        paymentDate: '2026-05-03',
        status: 'Paid'
      });
      // June
      // Mostly paid, 2 pending
      const isJunePaid = tenant.id !== 't_4' && tenant.id !== 't_11';
      mockPayments.push({
        id: `pay_${tenant.id}_jun`,
        tenantId: tenant.id,
        month: 'June 2026',
        amount: tenant.rentAmount,
        paymentDate: isJunePaid ? '2026-06-05' : null,
        status: isJunePaid ? 'Paid' : 'Overdue'
      });
      // July
      // A few paid, some pending, some overdue
      let status = 'Pending';
      let payDate = null;
      if (['t_1', 't_6', 't_7', 't_12', 't_17'].includes(tenant.id)) {
        status = 'Paid';
        payDate = '2026-07-03';
      } else if (['t_3', 't_8', 't_14', 't_15'].includes(tenant.id)) {
        status = 'Overdue'; // July 5 has passed (Today is July 6)
      }
      mockPayments.push({
        id: `pay_${tenant.id}_jul`,
        tenantId: tenant.id,
        month: 'July 2026',
        amount: tenant.rentAmount,
        paymentDate: payDate,
        status: status
      });
    });
    localData.payments = mockPayments;

    // Complaints
    const mockComplaints = [
      { id: 'comp_1', tenantId: 't_3', title: 'WiFi Issue', description: 'WiFi in Room 102 is extremely slow and disconnects frequently.', status: 'In Progress', createdAt: '2026-07-02' },
      { id: 'comp_2', tenantId: 't_9', title: 'Water Issue', description: 'No hot water in the morning in the 3rd floor bathrooms.', status: 'Open', createdAt: '2026-07-05' },
      { id: 'comp_3', tenantId: 't_15', title: 'Cleaning Issue', description: 'Room cleaning was skipped this week.', status: 'Resolved', createdAt: '2026-06-28' },
      { id: 'comp_4', tenantId: 't_5', title: 'Electricity Issue', description: 'AC power socket is sparking.', status: 'Open', createdAt: '2026-07-06' }
    ];
    localData.complaints = mockComplaints;
    
    saveLocalData();
  } else {
    // MongoDB Seeding
    const savedPGs = await PGModel.insertMany(mockPGs);
    
    const mockRooms = [
      { pgId: savedPGs[0]._id, roomNumber: '101', capacity: 2, occupied: 2, rent: 8000 },
      { pgId: savedPGs[0]._id, roomNumber: '102', capacity: 3, occupied: 2, rent: 7000 },
      { pgId: savedPGs[0]._id, roomNumber: '201', capacity: 2, occupied: 1, rent: 8500 },
      { pgId: savedPGs[0]._id, roomNumber: '202', capacity: 1, occupied: 1, rent: 12000 },
      
      { pgId: savedPGs[1]._id, roomNumber: '301', capacity: 2, occupied: 2, rent: 9000 },
      { pgId: savedPGs[1]._id, roomNumber: '302', capacity: 4, occupied: 3, rent: 6000 },
      { pgId: savedPGs[1]._id, roomNumber: '401', capacity: 2, occupied: 2, rent: 9500 },
      { pgId: savedPGs[1]._id, roomNumber: '402', capacity: 1, occupied: 0, rent: 14000 },

      { pgId: savedPGs[2]._id, roomNumber: '101', capacity: 2, occupied: 1, rent: 7500 },
      { pgId: savedPGs[2]._id, roomNumber: '102', capacity: 3, occupied: 2, rent: 6500 },
      { pgId: savedPGs[2]._id, roomNumber: '201', capacity: 2, occupied: 2, rent: 8000 }
    ];
    const savedRooms = await RoomModel.insertMany(mockRooms);

    const mockTenants = [
      { name: 'Rahul Sharma', phone: '9876543210', aadhaar: '1234-5678-9012', joiningDate: '2025-08-15', pgId: savedPGs[0]._id, roomId: savedRooms[0]._id, rentAmount: 8000, deposit: 16000, dueDate: '5' },
      { name: 'Aryan Goel', phone: '9812345678', aadhaar: '2345-6789-0123', joiningDate: '2025-09-01', pgId: savedPGs[0]._id, roomId: savedRooms[0]._id, rentAmount: 8000, deposit: 16000, dueDate: '5' },
      { name: 'Priya Patel', phone: '9988776655', aadhaar: '3456-7890-1234', joiningDate: '2026-01-10', pgId: savedPGs[0]._id, roomId: savedRooms[1]._id, rentAmount: 7000, deposit: 14000, dueDate: '5' },
      { name: 'Aman Verma', phone: '9765432109', aadhaar: '4567-8901-2345', joiningDate: '2026-02-05', pgId: savedPGs[0]._id, roomId: savedRooms[1]._id, rentAmount: 7000, deposit: 14000, dueDate: '5' },
      { name: 'Neha Gupta', phone: '9543210987', aadhaar: '5678-9012-3456', joiningDate: '2026-03-20', pgId: savedPGs[0]._id, roomId: savedRooms[2]._id, rentAmount: 8500, deposit: 17000, dueDate: '10' },
      { name: 'Kabir Mehta', phone: '9432109876', aadhaar: '6789-0123-4567', joiningDate: '2025-10-15', pgId: savedPGs[0]._id, roomId: savedRooms[3]._id, rentAmount: 12000, deposit: 24000, dueDate: '5' },

      { name: 'Vikram Singh', phone: '9321098765', aadhaar: '7890-1234-5678', joiningDate: '2025-05-01', pgId: savedPGs[1]._id, roomId: savedRooms[4]._id, rentAmount: 9000, deposit: 18000, dueDate: '5' },
      { name: 'Rohan Joshi', phone: '9210987654', aadhaar: '8901-2345-6789', joiningDate: '2025-06-15', pgId: savedPGs[1]._id, roomId: savedRooms[4]._id, rentAmount: 9000, deposit: 18000, dueDate: '5' },
      { name: 'Sneha Rao', phone: '9109876543', aadhaar: '9012-3456-7890', joiningDate: '2025-11-20', pgId: savedPGs[1]._id, roomId: savedRooms[5]._id, rentAmount: 6000, deposit: 12000, dueDate: '5' },
      { name: 'Ananya Nair', phone: '9098765432', aadhaar: '0123-4567-8901', joiningDate: '2026-04-01', pgId: savedPGs[1]._id, roomId: savedRooms[5]._id, rentAmount: 6000, deposit: 12000, dueDate: '5' },
      { name: 'Tanmay Bhatt', phone: '9988998899', aadhaar: '1234-1234-1234', joiningDate: '2026-05-10', pgId: savedPGs[1]._id, roomId: savedRooms[5]._id, rentAmount: 6000, deposit: 12000, dueDate: '15' },
      { name: 'Ishaan Sen', phone: '9876987698', aadhaar: '2345-2345-2345', joiningDate: '2025-07-01', pgId: savedPGs[1]._id, roomId: savedRooms[6]._id, rentAmount: 9500, deposit: 19000, dueDate: '5' },
      { name: 'Divya Das', phone: '9765976597', aadhaar: '3456-3456-3456', joiningDate: '2025-07-15', pgId: savedPGs[1]._id, roomId: savedRooms[6]._id, rentAmount: 9500, deposit: 19000, dueDate: '5' },

      { name: 'Abhishek Roy', phone: '9654965496', aadhaar: '4567-4567-4567', joiningDate: '2026-02-10', pgId: savedPGs[2]._id, roomId: savedRooms[8]._id, rentAmount: 7500, deposit: 15000, dueDate: '5' },
      { name: 'Ritu Phogat', phone: '9543954395', aadhaar: '5678-5678-5678', joiningDate: '2026-03-01', pgId: savedPGs[2]._id, roomId: savedRooms[9]._id, rentAmount: 6500, deposit: 13000, dueDate: '5' },
      { name: 'Aditya Raj', phone: '9432943294', aadhaar: '6789-6789-6789', joiningDate: '2026-03-15', pgId: savedPGs[2]._id, roomId: savedRooms[9]._id, rentAmount: 6500, deposit: 13000, dueDate: '5' },
      { name: 'Siddharth Sen', phone: '9321932193', aadhaar: '7890-7890-7890', joiningDate: '2025-12-01', pgId: savedPGs[2]._id, roomId: savedRooms[10]._id, rentAmount: 8000, deposit: 16000, dueDate: '5' },
      { name: 'Karan Malhotra', phone: '9210921092', aadhaar: '8901-8901-8901', joiningDate: '2025-12-05', pgId: savedPGs[2]._id, roomId: savedRooms[10]._id, rentAmount: 8000, deposit: 16000, dueDate: '5' }
    ];
    const savedTenants = await TenantModel.insertMany(mockTenants);

    // Payments & Complaints seeding mapped properly with real ObjectIds
    const savedPayments = [];
    const mapping = {
      'Rahul Sharma': savedTenants[0], 'Aryan Goel': savedTenants[1], 'Priya Patel': savedTenants[2],
      'Aman Verma': savedTenants[3], 'Neha Gupta': savedTenants[4], 'Kabir Mehta': savedTenants[5],
      'Vikram Singh': savedTenants[6], 'Rohan Joshi': savedTenants[7], 'Sneha Rao': savedTenants[8],
      'Ananya Nair': savedTenants[9], 'Tanmay Bhatt': savedTenants[10], 'Ishaan Sen': savedTenants[11],
      'Divya Das': savedTenants[12], 'Abhishek Roy': savedTenants[13], 'Ritu Phogat': savedTenants[14],
      'Aditya Raj': savedTenants[15], 'Siddharth Sen': savedTenants[16], 'Karan Malhotra': savedTenants[17]
    };

    for (const [name, tenantObj] of Object.entries(mapping)) {
      // Apr, May
      savedPayments.push({ tenantId: tenantObj._id, month: 'April 2026', amount: tenantObj.rentAmount, paymentDate: '2026-04-04', status: 'Paid' });
      savedPayments.push({ tenantId: tenantObj._id, month: 'May 2026', amount: tenantObj.rentAmount, paymentDate: '2026-05-03', status: 'Paid' });
      
      // Jun
      const isJunePaid = tenantObj.name !== 'Aman Verma' && tenantObj.name !== 'Tanmay Bhatt';
      savedPayments.push({
        tenantId: tenantObj._id,
        month: 'June 2026',
        amount: tenantObj.rentAmount,
        paymentDate: isJunePaid ? '2026-06-05' : null,
        status: isJunePaid ? 'Paid' : 'Overdue'
      });
      
      // Jul
      let status = 'Pending';
      let payDate = null;
      if (['Rahul Sharma', 'Kabir Mehta', 'Vikram Singh', 'Ishaan Sen', 'Siddharth Sen'].includes(tenantObj.name)) {
        status = 'Paid';
        payDate = '2026-07-03';
      } else if (['Priya Patel', 'Rohan Joshi', 'Abhishek Roy', 'Ritu Phogat'].includes(tenantObj.name)) {
        status = 'Overdue';
      }
      savedPayments.push({ tenantId: tenantObj._id, month: 'July 2026', amount: tenantObj.rentAmount, paymentDate: payDate, status: status });
    }
    await PaymentModel.insertMany(savedPayments);

    const mockComplaints = [
      { tenantId: mapping['Priya Patel']._id, title: 'WiFi Issue', description: 'WiFi in Room 102 is extremely slow and disconnects frequently.', status: 'In Progress', createdAt: '2026-07-02' },
      { tenantId: mapping['Sneha Rao']._id, title: 'Water Issue', description: 'No hot water in the morning in the 3rd floor bathrooms.', status: 'Open', createdAt: '2026-07-05' },
      { tenantId: mapping['Ritu Phogat']._id, title: 'Cleaning Issue', description: 'Room cleaning was skipped this week.', status: 'Resolved', createdAt: '2026-06-28' },
      { tenantId: mapping['Neha Gupta']._id, title: 'Electricity Issue', description: 'AC power socket is sparking.', status: 'Open', createdAt: '2026-07-06' }
    ];
    await ComplaintModel.insertMany(mockComplaints);
  }
  console.log('Mock data seeded successfully!');
};

// Reset database utility
export const resetDB = async () => {
  if (useLocalJSON) {
    localData = { pgs: [], rooms: [], tenants: [], payments: [], complaints: [] };
    saveLocalData();
    await seedDBIfEmpty();
  } else {
    await PGModel.deleteMany({});
    await RoomModel.deleteMany({});
    await TenantModel.deleteMany({});
    await PaymentModel.deleteMany({});
    await ComplaintModel.deleteMany({});
    await seedDBIfEmpty();
  }
};

// CRUD Exporters
export const getPGs = async () => useLocalJSON ? localData.pgs : await PGModel.find({});
export const addPG = async (pg) => {
  if (useLocalJSON) {
    const newPg = { id: `pg_${Date.now()}`, ...pg };
    localData.pgs.push(newPg);
    saveLocalData();
    return newPg;
  }
  return await new PGModel(pg).save();
};

export const getRooms = async () => useLocalJSON ? localData.rooms : await RoomModel.find({});
export const addRoom = async (room) => {
  if (useLocalJSON) {
    const newRoom = { id: `room_${Date.now()}`, ...room, occupied: Number(room.occupied || 0) };
    localData.rooms.push(newRoom);
    saveLocalData();
    return newRoom;
  }
  return await new RoomModel(room).save();
};
export const updateRoomOccupied = async (roomId, change) => {
  if (useLocalJSON) {
    const room = localData.rooms.find(r => r.id === roomId);
    if (room) {
      room.occupied = Math.max(0, Math.min(room.capacity, Number(room.occupied || 0) + change));
      saveLocalData();
      return room;
    }
    return null;
  }
  const room = await RoomModel.findById(roomId);
  if (room) {
    room.occupied = Math.max(0, Math.min(room.capacity, room.occupied + change));
    await room.save();
  }
  return room;
};

export const getTenants = async () => useLocalJSON ? localData.tenants : await TenantModel.find({});
export const addTenant = async (tenant) => {
  if (useLocalJSON) {
    const newTenant = { id: `t_${Date.now()}`, ...tenant };
    localData.tenants.push(newTenant);
    saveLocalData();
    // Update occupied beds in room
    await updateRoomOccupied(tenant.roomId, 1);
    return newTenant;
  }
  const result = await new TenantModel(tenant).save();
  await updateRoomOccupied(tenant.roomId, 1);
  return result;
};

export const deleteTenant = async (tenantId) => {
  if (useLocalJSON) {
    const idx = localData.tenants.findIndex(t => t.id === tenantId);
    if (idx !== -1) {
      const tenant = localData.tenants[idx];
      localData.tenants.splice(idx, 1);
      // Clean up tenant payments & complaints
      localData.payments = localData.payments.filter(p => p.tenantId !== tenantId);
      localData.complaints = localData.complaints.filter(c => c.tenantId !== tenantId);
      saveLocalData();
      await updateRoomOccupied(tenant.roomId, -1);
      return tenant;
    }
    return null;
  }
  const tenant = await TenantModel.findById(tenantId);
  if (tenant) {
    await TenantModel.findByIdAndDelete(tenantId);
    await PaymentModel.deleteMany({ tenantId });
    await ComplaintModel.deleteMany({ tenantId });
    await updateRoomOccupied(tenant.roomId, -1);
    return tenant;
  }
  return null;
};

export const getPayments = async () => useLocalJSON ? localData.payments : await PaymentModel.find({});
export const updatePaymentStatus = async (paymentId, status, date, screenshotUrl = undefined) => {
  if (useLocalJSON) {
    const payment = localData.payments.find(p => p.id === paymentId);
    if (payment) {
      payment.status = status;
      payment.paymentDate = status === 'Paid' ? (date || new Date().toISOString().split('T')[0]) : null;
      if (status === 'Paid') {
        payment.reminderTimestamp = null;
      }
      if (screenshotUrl !== undefined) {
        payment.screenshotUrl = screenshotUrl;
      } else if (status !== 'Paid' && status !== 'Under Review') {
        payment.screenshotUrl = null; // Clear if rejected/reset
      }
      saveLocalData();
      return payment;
    }
    return null;
  }
  const updateFields = {
    status,
    paymentDate: status === 'Paid' ? (date || new Date().toISOString().split('T')[0]) : null
  };
  if (status === 'Paid') {
    updateFields.reminderTimestamp = null;
  }
  if (screenshotUrl !== undefined) {
    updateFields.screenshotUrl = screenshotUrl;
  } else if (status !== 'Paid' && status !== 'Under Review') {
    updateFields.screenshotUrl = null;
  }
  return await PaymentModel.findByIdAndUpdate(paymentId, updateFields, { new: true });
};

export const updatePaymentReminder = async (paymentId, reminderTimestamp) => {
  if (useLocalJSON) {
    const payment = localData.payments.find(p => p.id === paymentId);
    if (payment) {
      payment.reminderTimestamp = reminderTimestamp;
      saveLocalData();
      return payment;
    }
    return null;
  }
  return await PaymentModel.findByIdAndUpdate(paymentId, { reminderTimestamp }, { new: true });
};

export const uploadPaymentScreenshot = async (paymentId, base64Data) => {
  return await updatePaymentStatus(paymentId, 'Under Review', null, base64Data);
};

export const addPayment = async (payment) => {
  if (useLocalJSON) {
    const newPayment = { id: `pay_${Date.now()}`, ...payment };
    localData.payments.push(newPayment);
    saveLocalData();
    return newPayment;
  }
  return await new PaymentModel(payment).save();
};

export const getComplaints = async () => useLocalJSON ? localData.complaints : await ComplaintModel.find({});
export const addComplaint = async (complaint) => {
  if (useLocalJSON) {
    const newComplaint = { 
      id: `comp_${Date.now()}`, 
      status: 'Open', 
      createdAt: new Date().toISOString().split('T')[0], 
      ...complaint 
    };
    localData.complaints.push(newComplaint);
    saveLocalData();
    return newComplaint;
  }
  return await new ComplaintModel({
    status: 'Open',
    createdAt: new Date().toISOString().split('T')[0],
    ...complaint
  }).save();
};

export const updateComplaintStatus = async (complaintId, status) => {
  if (useLocalJSON) {
    const complaint = localData.complaints.find(c => c.id === complaintId);
    if (complaint) {
      complaint.status = status;
      saveLocalData();
      return complaint;
    }
    return null;
  }
  return await ComplaintModel.findByIdAndUpdate(complaintId, { status }, { new: true });
};

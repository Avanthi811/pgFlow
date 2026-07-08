import { GoogleGenerativeAI } from '@google/generative-ai';
import * as db from './db.js';

// Initialize Gemini API client if API key is provided
let genAI = null;
if (process.env.GEMINI_API_KEY) {
  genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  console.log('Gemini AI Service initialized with API Key.');
} else {
  console.log('No GEMINI_API_KEY environment variable found. AI running in Simulated Mock Mode.');
}

// Function to compile database state into text for Gemini context
const getDatabaseStateText = async (tenantId = null) => {
  const pgs = await db.getPGs();
  const rooms = await db.getRooms();
  const tenants = await db.getTenants();
  const payments = await db.getPayments();
  const complaints = await db.getComplaints();

  const pgMap = new Map(pgs.map(p => [p.id || p._id.toString(), p.name]));
  const roomMap = new Map(rooms.map(r => [r.id || r._id.toString(), r]));
  const tenantMap = new Map(tenants.map(t => [t.id || t._id.toString(), t]));

  // If a tenant is logged in, filter the context strictly to their personal records
  if (tenantId) {
    const t = tenants.find(t => (t.id || t._id).toString() === tenantId.toString());
    if (!t) return "No tenant data found.";
    const pgName = pgMap.get(t.pgId.toString()) || 'Unknown PG';
    const r = roomMap.get(t.roomId.toString());
    const rNum = r ? r.roomNumber : 'N/A';
    const tPayments = payments.filter(p => p.tenantId.toString() === tenantId.toString());
    const tComplaints = complaints.filter(c => c.tenantId.toString() === tenantId.toString());

    return `TENANT PROFILE CONTEXT (The user is this tenant):
- Name: ${t.name}
- Phone: ${t.phone}
- Property PG: ${pgName}
- Room Number: Room ${rNum}
- Rent per Bed: ₹${t.rentAmount}
- Security Deposit: ₹${t.deposit} (Status: Paid)
- Due Date: ${t.dueDate}th of each month
- Joining Date: ${t.joiningDate}

PAYMENT HISTORY:
${tPayments.map(p => `- Month: ${p.month}, Amount: ₹${p.amount}, Status: ${p.status}, Paid Date: ${p.paymentDate || 'Not Paid'}`).join('\n')}

COMPLAINTS SUBMITTED:
${tComplaints.map(c => `- Title: ${c.title}, Description: ${c.description}, Status: ${c.status}, Filed Date: ${c.createdAt}`).join('\n')}
`;
  }

  let text = `CURRENT PG DATABASE STATE (As of July 6, 2026):
  
1. PROPERTIES (PGs):
${pgs.map(p => `- ID: ${p.id || p._id}, Name: ${p.name}, Address: ${p.address}`).join('\n')}

2. ROOMS:
${rooms.map(r => {
  const pgName = pgMap.get(r.pgId.toString()) || 'Unknown PG';
  return `- Room ${r.roomNumber} at ${pgName}: Capacity ${r.capacity} beds, Occupied ${r.occupied} beds, Available ${r.capacity - r.occupied} beds, Rent per bed: ₹${r.rent}`;
}).join('\n')}

3. TENANTS:
${tenants.map(t => {
  const pgName = pgMap.get(t.pgId.toString()) || 'Unknown PG';
  const r = roomMap.get(t.roomId.toString());
  const rNum = r ? r.roomNumber : 'N/A';
  return `- ${t.name} (Phone: ${t.phone}): Lives at ${pgName}, Room ${rNum}, Rent: ₹${t.rentAmount}, Security Deposit: ₹${t.deposit}, Rent Due Day: ${t.dueDate}th of each month. Joined on: ${t.joiningDate}`;
}).join('\n')}

4. PAYMENTS (July 2026 and historical):
${payments.map(p => {
  const tenant = tenantMap.get(p.tenantId.toString());
  const tName = tenant ? tenant.name : 'Unknown';
  const pgName = tenant ? pgMap.get(tenant.pgId.toString()) : 'Unknown PG';
  return `- Tenant: ${tName} (${pgName}), Month: ${p.month}, Amount: ₹${p.amount}, Status: ${p.status}, Paid Date: ${p.paymentDate || 'Not Paid'}, Receipt Uploaded: ${p.screenshotUrl ? 'Yes' : 'No'}`;
}).join('\n')}

5. COMPLAINTS:
${complaints.map(c => {
  const tenant = tenantMap.get(c.tenantId.toString());
  const tName = tenant ? tenant.name : 'Unknown';
  return `- Complaint ID: ${c.id || c._id}, Submitted by: ${tName}, Title: ${c.title}, Description: ${c.description}, Status: ${c.status}, Created At: ${c.createdAt}`;
}).join('\n')}
`;

  return text;
};

// Local Rule-Based Mock Assistant (Fallback if no Gemini key)
const askMockAI = async (query, dbStateText, tenantId = null) => {
  const q = query.toLowerCase();
  
  const pgs = await db.getPGs();
  const rooms = await db.getRooms();
  const tenants = await db.getTenants();
  const payments = await db.getPayments();
  const complaints = await db.getComplaints();

  const pgMap = new Map(pgs.map(p => [p.id || p._id.toString(), p.name]));
  const tenantMap = new Map(tenants.map(t => [t.id || t._id.toString(), t]));

  // If a tenant is logged in, use specialized tenant queries
  if (tenantId) {
    const t = tenants.find(t => (t.id || t._id).toString() === tenantId.toString());
    if (!t) return "No tenant profile loaded.";
    const tPayments = payments.filter(p => p.tenantId.toString() === tenantId.toString());
    const tComplaints = complaints.filter(c => c.tenantId.toString() === tenantId.toString());
    const pgName = pgMap.get(t.pgId.toString()) || 'Unknown PG';

    if (q.includes('due') || q.includes('pay') || q.includes('status') || q.includes('rent') || q.includes('money')) {
      const july = tPayments.find(p => p.month === 'July 2026') || { status: 'Pending', amount: t.rentAmount };
      let answer = `### 💳 Your July 2026 Rent Status\n\n`;
      answer += `Your rent for **July 2026** is **₹${july.amount}** and the status is currently **${july.status}**.\n\n`;
      
      if (july.status === 'Paid') {
        answer += `✅ Thank you! Your payment was approved by the owner and cleared on **${july.paymentDate || 'July 3, 2026'}**.\n`;
      } else if (july.status === 'Under Review') {
        answer += `⏳ Your payment receipt screenshot has been uploaded and is **Under Review** by the PG owner. Please wait for approval.\n`;
      } else {
        answer += `⚠️ Your payment is due by **July ${t.dueDate}**. You can view the UPI QR code on your dashboard to pay and upload your receipt screenshot!\n`;
      }
      return answer;
    }

    if (q.includes('complaint') || q.includes('issue') || q.includes('wifi') || q.includes('water')) {
      let answer = `### 🔧 Your Active Complaints (${tComplaints.length})\n\n`;
      if (tComplaints.length === 0) {
        answer += `You have no registered complaints. You can log one anytime in the "Complaints" tab!`;
      } else {
        tComplaints.forEach(c => {
          const statusBullet = c.status === 'Resolved' ? '🟢' : c.status === 'In Progress' ? '🟡' : '🔴';
          answer += `- ${statusBullet} **${c.title}** (Filed: ${c.createdAt}) - Status: **${c.status}**\n  *Description: "${c.description}"*\n\n`;
        });
      }
      return answer;
    }

    if (q.includes('profile') || q.includes('room') || q.includes('details') || q.includes('deposit')) {
      const r = rooms.find(r => (r.id || r._id).toString() === t.roomId.toString());
      let answer = `### 👤 Your PG Profile Details\n\n`;
      answer += `- **Name**: ${t.name}\n`;
      answer += `- **Property / PG**: ${pgName}\n`;
      answer += `- **Assigned Room**: Room ${r ? r.roomNumber : 'N/A'}\n`;
      answer += `- **Monthly Rent Bed Fee**: ₹${t.rentAmount}\n`;
      answer += `- **Caution Security Deposit**: ₹${t.deposit} (Cleared)\n`;
      answer += `- **Joining Date**: ${t.joiningDate}\n`;
      return answer;
    }

    return `### PGFlow Tenant AI Copilot
Hi **${t.name}**, how can I help you today?

You can ask me questions about your tenant ledger:
- **"What is my rent status?"**
- **"Show my profile details / security deposit"**
- **"Check my complaints status"**`;
  }

  // Owner mock logic
  // 1. Pending payments / Who hasn't paid?
  if (q.includes('pay') || q.includes('paid') || q.includes('pending') || q.includes('overdue') || q.includes('outstanding') || q.includes('review')) {
    const pendingJuly = payments.filter(p => p.month === 'July 2026' && p.status === 'Pending');
    const overdueJune = payments.filter(p => p.month === 'June 2026' && p.status === 'Overdue');
    const underReviewJuly = payments.filter(p => p.month === 'July 2026' && p.status === 'Under Review');
    
    let totalPendingAmount = pendingJuly.reduce((sum, p) => sum + p.amount, 0) + overdueJune.reduce((sum, p) => sum + p.amount, 0) + underReviewJuly.reduce((sum, p) => sum + p.amount, 0);
    
    let answer = `### 📋 Outstanding Payments Summary (July 2026)\n\n`;
    answer += `Total outstanding rent is **₹${totalPendingAmount.toLocaleString('en-IN')}**.\n\n`;
    
    if (underReviewJuly.length > 0) {
      answer += `#### ⏳ Dues Awaiting Review (${underReviewJuly.length}):\n`;
      underReviewJuly.forEach(p => {
        const tenant = tenantMap.get(p.tenantId.toString());
        if (tenant) {
          answer += `- **${tenant.name}** - ₹${p.amount} (Screenshot uploaded, awaiting approval)\n`;
        }
      });
      answer += `\n`;
    }

    if (overdueJune.length > 0) {
      answer += `#### 🚨 Overdue Rent from June 2026:\n`;
      overdueJune.forEach(p => {
        const tenant = tenantMap.get(p.tenantId.toString());
        if (tenant) {
          const pgName = pgMap.get(tenant.pgId.toString());
          answer += `- **${tenant.name}** (${pgName}) - Rent: ₹${p.amount} (Overdue since June 5)\n`;
        }
      });
      answer += `\n`;
    }

    answer += `#### ⏳ Pending Rent for July 2026:\n`;
    pendingJuly.forEach(p => {
      const tenant = tenantMap.get(p.tenantId.toString());
      if (tenant) {
        const pgName = pgMap.get(tenant.pgId.toString());
        answer += `- **${tenant.name}** (${pgName}) - Rent: ₹${p.amount} (Due date: July ${tenant.dueDate})\n`;
      }
    });

    return answer;
  }

  // 2. Occupancy / Highest occupancy?
  if (q.includes('occupancy') || q.includes('vacant') || q.includes('full') || q.includes('empty')) {
    const pgStats = pgs.map(pg => {
      const pgIdStr = (pg.id || pg._id).toString();
      const pgRooms = rooms.filter(r => r.pgId.toString() === pgIdStr);
      const totalBeds = pgRooms.reduce((sum, r) => sum + r.capacity, 0);
      const occupiedBeds = pgRooms.reduce((sum, r) => sum + r.occupied, 0);
      const rate = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;
      return { name: pg.name, total: totalBeds, occupied: occupiedBeds, rate };
    });

    pgStats.sort((a, b) => b.rate - a.rate);

    let answer = `### 🏢 Property Occupancy Rates\n\n`;
    pgStats.forEach(stat => {
      answer += `- **${stat.name}**: **${stat.rate}%** (${stat.occupied}/${stat.total} beds filled)\n`;
    });

    answer += `\n🏆 **${pgStats[0].name}** has the highest occupancy rate at **${pgStats[0].rate}%**.`;
    return answer;
  }

  // 3. Generate reminder message
  if (q.includes('reminder') || q.includes('message') || q.includes('whatsapp') || q.includes('template')) {
    let answer = `### 💬 Rent Payment Reminder Templates\n\n`;
    answer += `Here is a reminder template you can send to tenants with pending payments:\n\n`;
    answer += `\`\`\`text\n`;
    answer += `Hello [Tenant Name]! 👋\n`;
    answer += `\n`;
    answer += `This is a friendly reminder from PGFlow that your rent for [Month] (₹[Amount]) is due on [Due Date].\n`;
    answer += `\n`;
    answer += `Kindly complete the payment by UPI to [Owner's VPA] or transfer to bank. Ignore if already paid.\n`;
    answer += `\n`;
    answer += `Thank you,\n`;
    answer += `[PG Name] Management\n`;
    answer += `\`\`\`\n\n`;
    answer += `💡 *Tip: In the Rent Tracker tab, you can click the "WhatsApp Reminder" button on any pending tenant to automatically generate a personalized pre-filled reminder message!*`;
    return answer;
  }

  // 4. Summarize revenue / financial report
  if (q.includes('revenue') || q.includes('summarize') || q.includes('report') || q.includes('income') || q.includes('financial')) {
    const julyPayments = payments.filter(p => p.month === 'July 2026');
    const paidJuly = julyPayments.filter(p => p.status === 'Paid');
    const pendingJuly = julyPayments.filter(p => p.status !== 'Paid');

    const totalRevenue = paidJuly.reduce((sum, p) => sum + p.amount, 0);
    const pendingRevenue = pendingJuly.reduce((sum, p) => sum + p.amount, 0);
    
    const totalBeds = rooms.reduce((sum, r) => sum + r.capacity, 0);
    const occupiedBeds = rooms.reduce((sum, r) => sum + r.occupied, 0);
    const occupancyRate = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;

    let answer = `### 📊 Monthly Revenue Summary (July 2026)\n\n`;
    answer += `Here is the financial summary for the current month:\n\n`;
    answer += `| Metric | Value |\n`;
    answer += `| :--- | :--- |\n`;
    answer += `| **Collected Revenue** | ₹${totalRevenue.toLocaleString('en-IN')} |\n`;
    answer += `| **Pending Rent** | ₹${pendingRevenue.toLocaleString('en-IN')} |\n`;
    answer += `| **Occupancy Rate** | ${occupancyRate}% (${occupiedBeds}/${totalBeds} Beds) |\n`;
    answer += `| **Active Tenants** | ${tenants.length} |\n\n`;
    
    // PG Wise revenue
    answer += `#### Revenue Collected by Property:\n`;
    pgs.forEach(pg => {
      const pgIdStr = (pg.id || pg._id).toString();
      const pgTenants = tenants.filter(t => t.pgId.toString() === pgIdStr).map(t => t.id || t._id.toString());
      const pgPaidAmt = payments
        .filter(p => p.month === 'July 2026' && p.status === 'Paid' && pgTenants.includes(p.tenantId.toString()))
        .reduce((sum, p) => sum + p.amount, 0);
      answer += `- **${pg.name}**: ₹${pgPaidAmt.toLocaleString('en-IN')}\n`;
    });

    return answer;
  }

  // Generic fallback response
  return `### PGFlow AI Assistant (Offline Simulation)
I received your question: *"${query}"*

I can help you analyze your PG database. Please ask about:
- **Rent payments** (e.g., "Who hasn't paid rent this month?", "Who owes money?")
- **Occupancy** (e.g., "Which PG has the highest occupancy?", "Show bed availability")
- **Revenue** (e.g., "Summarize this month's revenue", "How much money collected?")
- **Reminders** (e.g., "Generate a reminder message for tenants")

*Note: You are currently running in Offline Simulation Mode. Add a GEMINI_API_KEY in the backend .env file to enable full conversational AI powered by Google Gemini.*`;
};

// Core assistant query call
export const askAI = async (query, tenantId = null) => {
  try {
    const dbStateText = await getDatabaseStateText(tenantId);

    if (!genAI) {
      // Use local rule-based simulation
      return await askMockAI(query, dbStateText, tenantId);
    }

    // Call real Gemini API
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
    
    let prompt = '';
    if (tenantId) {
      prompt = `You are "PGFlow Tenant Assistant", a friendly, highly intelligent AI copilot integrated into PGFlow (a smart PG property management dashboard).
The user is a tenant. Your goal is to answer their personal questions about their room, PG rent payments, or complaints status.
CRITICAL: Do NOT disclose information about other tenants, other rooms, or general business revenue metrics. Keep it strictly focused on this tenant's details.

Here is the current tenant's real-time record context:
---------------------------------------------
${dbStateText}
---------------------------------------------

Using ONLY the real-time record context above, answer the tenant's request. 
Rules:
1. Always be polite, professional, and clear.
2. Structure your answer using markdown.
3. If they ask about dues or payments, report their July rent status.
4. If they ask about complaints, show the progress of their filed issues.
5. If the request cannot be answered by the data, state that clearly rather than hallucinating facts.

Tenant's Request: "${query}"

Answer:`;
    } else {
      prompt = `You are "PGFlow Assistant", a friendly, highly intelligent AI copilot integrated into PGFlow (a smart PG property management dashboard for owners).
Your goal is to help PG owners analyze their property records, rooms, tenants, payments, and complaints.

Here is the current real-time state of the PG management database:
---------------------------------------------
${dbStateText}
---------------------------------------------

Using ONLY the real-time database state above, answer the owner's request. 
Rules:
1. Always be polite, professional, and clear.
2. Structure your answer using markdown (bullet points, tables, headers, bold text).
3. If asked about outstanding payments, list the specific tenants, room numbers, PG names, and amounts.
4. If asked to generate a payment reminder, write a ready-to-copy polite notification template.
5. If the request cannot be answered by the data, state that clearly rather than hallucinating.

Owner's Request: "${query}"

Answer:`;
    }

    const result = await model.generateContent(prompt);
    const response = await result.response;
    return response.text();

  } catch (error) {
    console.error('Error invoking Gemini AI API:', error);
    // Fall back to mock engine if API fails
    const fallbackText = await getDatabaseStateText(tenantId);
    return await askMockAI(query, fallbackText, tenantId) + `\n\n*(Note: Fallback simulator triggered due to an API error)*`;
  }
};

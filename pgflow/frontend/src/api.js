const API_BASE = import.meta.env.VITE_API_URL || (['localhost', '127.0.0.1'].includes(window.location.hostname) ? '/api' : 'https://pgflow-backend.onrender.com');

const handleResponse = async (response) => {
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
  }
  return response.json();
};

export const api = {
  // PGs
  getPGs: async () => {
    const response = await fetch(`${API_BASE}/pgs`);
    return handleResponse(response);
  },
  addPG: async (pg) => {
    const response = await fetch(`${API_BASE}/pgs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(pg)
    });
    return handleResponse(response);
  },

  // Rooms
  getRooms: async () => {
    const response = await fetch(`${API_BASE}/rooms`);
    return handleResponse(response);
  },
  addRoom: async (room) => {
    const response = await fetch(`${API_BASE}/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(room)
    });
    return handleResponse(response);
  },

  // Tenants
  getTenants: async () => {
    const response = await fetch(`${API_BASE}/tenants`);
    return handleResponse(response);
  },
  addTenant: async (tenant) => {
    const response = await fetch(`${API_BASE}/tenants`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(tenant)
    });
    return handleResponse(response);
  },
  deleteTenant: async (id) => {
    const response = await fetch(`${API_BASE}/tenants/${id}`, {
      method: 'DELETE'
    });
    return handleResponse(response);
  },

  // Payments
  getPayments: async () => {
    const response = await fetch(`${API_BASE}/payments`);
    return handleResponse(response);
  },
  updatePaymentStatus: async (id, status, paymentDate = null, screenshotUrl = null) => {
    const response = await fetch(`${API_BASE}/payments/${id}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, paymentDate, screenshotUrl })
    });
    return handleResponse(response);
  },
  uploadScreenshot: async (id, screenshot) => {
    const response = await fetch(`${API_BASE}/payments/${id}/upload-screenshot`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ screenshot })
    });
    return handleResponse(response);
  },
  remindPayment: async (id, reminderTimestamp) => {
    const response = await fetch(`${API_BASE}/payments/${id}/remind`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reminderTimestamp })
    });
    return handleResponse(response);
  },

  // Complaints
  getComplaints: async () => {
    const response = await fetch(`${API_BASE}/complaints`);
    return handleResponse(response);
  },
  addComplaint: async (complaint) => {
    const response = await fetch(`${API_BASE}/complaints`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(complaint)
    });
    return handleResponse(response);
  },
  updateComplaintStatus: async (id, status) => {
    const response = await fetch(`${API_BASE}/complaints/${id}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    });
    return handleResponse(response);
  },

  // AI Assistant
  askAI: async (message, tenantId = null) => {
    const response = await fetch(`${API_BASE}/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, tenantId })
    });
    return handleResponse(response);
  },

  // Reset database to default seed data
  resetDatabase: async () => {
    const response = await fetch(`${API_BASE}/db/reset`, {
      method: 'POST'
    });
    return handleResponse(response);
  }
};

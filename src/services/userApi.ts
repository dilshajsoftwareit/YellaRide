import axios from 'axios';
import { USER_API_URL } from '../config/api';

const api = axios.create({
  baseURL: USER_API_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

export const registerPassenger = (d: {
  fullName: string;
  email?: string;
  phoneNumber: string;
  password: string;
}) => api.post('/register', d).then((r) => r.data);

export const updateUser = (id: string, d: { fullName: string; email?: string }) =>
  api.put(`/${id}`, d).then((r) => r.data);

export const updatePassengerProfile = (
  id: string,
  d: { dateOfBirth?: string; gender?: string },
) => api.put(`/${id}/passenger-profile`, d).then((r) => r.data);

export function parseApiError(err: any) {
  if (!err?.response) return { message: 'Cannot reach server', fields: {} };
  const d = err.response.data || {};
  return { message: d.message || 'Something went wrong', fields: d.validationErrors || {} };
}
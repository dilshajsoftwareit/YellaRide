const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const EMAIL_RE = /^\S+@\S+\.\S+$/;

// Mock. Later: POST /rides/{id}/receipt, and the server emails the invoice.
export async function sendReceipt(_rideId: string, email: string): Promise<void> {
  if (!EMAIL_RE.test(email.trim())) {
    throw new Error('Enter a valid email address.');
  }
  await delay(900);
}
import api from "../api";

// ── Optional payment DURING candidate registration ──
//
// The candidate has no account yet, so these endpoints are anonymous. Each order /
// capture call is bound to the registration credential the candidate already holds:
//   - OTP registration  -> { otpToken }          (returned by verify-otp)
//   - Google / LinkedIn -> { socialAccessToken } (returned by the verify step)
//
// After paying, the proof is sent in the register request's `payment` object
// (see registerCandidate / registerWithGoogle / registerWithLinkedIn).
const BASE = "/api/candidate/registration/payment";

// Gateway / plan / price for this visitor (decided from the IP on the server).
export const getRegistrationPaymentStatus = () => api.get(`${BASE}/status`);

// Razorpay (India)
export const createRegistrationRazorpayOrder = (payload) =>
  api.post(`${BASE}/create-order`, payload);

// PayPal (outside India)
export const createRegistrationPayPalOrder = (payload) =>
  api.post(`${BASE}/paypal/create-order`, payload);

export const captureRegistrationPayPal = (payload) =>
  api.post(`${BASE}/paypal/capture`, payload);
import api from "../api";

// ── Candidate Membership (one-time registration fee, collected on first Apply) ──

export const getCandidateMembershipStatus = () =>
  api.get("/api/candidate/membership/status");

// Razorpay (India)
export const createCandidateMembershipOrder = (payload = {}) =>
  api.post("/api/candidate/membership/create-order", payload);

// PayPal (outside India)
export const createCandidateMembershipPayPalOrder = (payload = {}) =>
  api.post("/api/candidate/membership/paypal/create-order", payload);

export const captureCandidateMembershipPayPal = (payload) =>
  api.post("/api/candidate/membership/paypal/capture", payload);

// Server-side verification + membership activation (Razorpay or PayPal)
export const activateCandidateMembership = (payload) =>
  api.post("/api/candidate/membership/activate", payload);

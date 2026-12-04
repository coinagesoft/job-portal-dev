// services/candidate/locationService.js
//
// Syncs the candidate's browser/device geolocation to the backend so it
// stays auto-updated once permission is granted. See useLocationSync hook
// for how/when this gets called.

import api from "../api";

export const getCandidateLocation = () => {
  return api.get("/api/candidate/profile/location");
};

export const updateCandidateLocation = ({ latitude, longitude, permissionGranted = true }) => {
  return api.put("/api/candidate/profile/location", {
    latitude,
    longitude,
    permissionGranted,
  });
};
// src/services/candidate/documentService.js

import api from "../api";
import { getCandidateId } from "@/utils/authHelper";

// All candidate documents (resume + education + passport + aadhaar, old tables)
export const getDocuments = async () => {
  const candidateId = getCandidateId();
  return api.get(`/api/candidate/profile/documents?candidateId=${candidateId}`);
};

// Unified upload: one endpoint for any document. The type is auto-detected by
// the OCR parser; the file is only stored if the parsed name matches the
// candidate's profile name.
export const uploadDocument = async (file) => {
  const candidateId = getCandidateId();

  const formData = new FormData();
  formData.append("Document", file);

  return api.post(
    `/api/candidate/profile/documents?candidateId=${candidateId}`,
    formData,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
};

// List the stored, OCR-verified documents (the new candidate_documents table).
export const getUploadedDocuments = async () => {
  const candidateId = getCandidateId();
  return api.get(
    `/api/candidate/profile/documents/uploaded?candidateId=${candidateId}`,
  );
};

// Delete a stored document by id.
export const deleteDocument = async (documentId) => {
  const candidateId = getCandidateId();
  return api.delete(
    `/api/candidate/profile/documents/${documentId}?candidateId=${candidateId}`,
  );
};

// View one of the candidate's own documents. The file is fetched with the
// login token and shown as an in-page blob — the storage URL is never exposed
// and nothing opens in a new tab. The caller must revoke `url` when done.
export const viewDocument = async (documentId) => {
  try {
    const response = await api.get(
      `/api/candidate/profile/documents/${documentId}/view`,
      { responseType: "blob" },
    );

    const contentType = response.headers?.["content-type"] || "";
    if (contentType.includes("application/json")) {
      const parsed = JSON.parse(await response.data.text());
      return { success: false, message: parsed.message || "Unable to open document." };
    }

    const blob = new Blob([response.data], { type: contentType });
    return {
      success: true,
      url: window.URL.createObjectURL(blob),
      isPdf: contentType.includes("pdf"),
    };
  } catch (error) {
    let message = "Unable to open document.";
    try {
      const text = await error?.response?.data?.text?.();
      if (text) message = JSON.parse(text).message || message;
    } catch (_) {}
    return { success: false, message };
  }
};
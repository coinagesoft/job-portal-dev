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
// Phone photos are often 4-10 MB. Shrinking them in the browser makes the upload,
// the OCR call and the storage write all much faster. Images are scaled so the
// longest side is at most MAX_SIDE px and re-encoded as JPEG (still very readable
// for IDs and certificates). PDFs and anything that fails to convert are sent as-is.
const MAX_SIDE = 1800;
const JPEG_QUALITY = 0.82;
const SKIP_BELOW_BYTES = 400 * 1024; // already small — don't touch

const compressImage = (file) =>
  new Promise((resolve) => {
    if (
      typeof window === "undefined" ||
      !file?.type?.startsWith("image/") ||
      file.type === "image/gif" ||
      file.size <= SKIP_BELOW_BYTES
    ) {
      return resolve(file);
    }

    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      try {
        const scale = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);

        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff"; // PNG transparency -> white, not black
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob || blob.size >= file.size) return resolve(file);
            const baseName = file.name.replace(/\.[^.]+$/, "") || "document";
            resolve(
              new File([blob], `${baseName}.jpg`, {
                type: "image/jpeg",
                lastModified: Date.now(),
              }),
            );
          },
          "image/jpeg",
          JPEG_QUALITY,
        );
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });

export const uploadDocument = async (file) => {
  const candidateId = getCandidateId();

  const formData = new FormData();
  formData.append("Document", await compressImage(file));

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
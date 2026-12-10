import api from "@/services/api";
import jwtDecode from "jwt-decode";

const getEmployerId = () => {
  const token = localStorage.getItem("token");
  const decoded = jwtDecode(token);
  return decoded.EmployerId;
};

export const getVerification = async () => {
  const employerId = getEmployerId();

  const { data } = await api.get(
    `/api/recruiter/verification/${employerId}`,
    {
      params: { _: Date.now() },
      headers: { "Cache-Control": "no-cache" },
    }
  );

  return data;
};

export const getDocumentTypes = async () => {
  // employerId lets the backend hide documents that do not apply to this
  // recruiter (RPSL is offshore-only, POE is onshore-outside-India-only).
  const employerId = getEmployerId();

  const { data } = await api.get(
    `/api/recruiter/verification/document-types`,
    employerId ? { params: { employerId } } : undefined
  );

  return data;
};


export const uploadDocument = async (
    documentTypeId,
    customDocumentName,
    file,
    requestId = null
) => {
    const employerId = getEmployerId();

    const formData = new FormData();

    const isGuid = (v) =>
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(v));

    if (documentTypeId && documentTypeId !== "OTHER") {
        // Backend expects a Guid; never send a code like "GST" / "PAN".
        if (!isGuid(documentTypeId)) {
            throw new Error(
                `Invalid document type "${documentTypeId}". Document types have not loaded - please refresh and try again.`
            );
        }
        formData.append("DocumentTypeId", documentTypeId);
    }
    
    if (customDocumentName) {
        formData.append("CustomDocumentName", customDocumentName);
    }

    if (requestId) {
        formData.append("RequestId", requestId);
    }

    formData.append("File", file);

    return api.post(
        `/api/recruiter/verification/${employerId}/document`,
        formData,
        {
            headers: {
                "Content-Type": "multipart/form-data"
            }
        }
    );
};

/**
 * Replace the file of an already-uploaded verification document.
 * The document goes back to "Pending" for admin review.
 */
export const reuploadDocument = async (documentId, file) => {
    const employerId = getEmployerId();

    const formData = new FormData();
    formData.append("File", file);

    return api.put(
        `/api/recruiter/verification/${employerId}/document/${documentId}/reupload`,
        formData,
        {
            headers: {
                "Content-Type": "multipart/form-data"
            }
        }
    );
};
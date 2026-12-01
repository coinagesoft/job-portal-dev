"use client";

import React, { useEffect, useState } from "react";
import api from "@/services/api";

/**
 * In-portal document preview (PDF / image).
 *
 * The file is downloaded through the API client and shown from a temporary
 * blob: URL, so:
 *   - no new browser tab is opened, and
 *   - the raw storage / server URL (S3 or the server IP) is never shown to the user.
 *
 * Props:
 *   fileUrl  - the document URL returned by the backend (absolute or relative)
 *   title    - heading shown in the popup
 *   onClose  - called when the popup is closed
 */

// Keep only the "/uploads/..." path so the file is always requested from our
// own API host (https), not from whatever host/IP the stored URL contains.
const toApiPath = (url) => {
  if (!url) return "";
  try {
    const u = new URL(url, "http://placeholder.local");
    return u.pathname + u.search;
  } catch {
    return url;
  }
};

export default function DocumentPreviewModal({ fileUrl, title, onClose }) {
  const [state, setState] = useState({ loading: true, error: "", blobUrl: "", type: "" });

  useEffect(() => {
    if (!fileUrl) return;
    let objectUrl = "";
    let cancelled = false;

    (async () => {
      try {
        const res = await api.get(toApiPath(fileUrl), { responseType: "blob" });
        if (cancelled) return;
        const type = res.data?.type || res.headers?.["content-type"] || "";
        objectUrl = URL.createObjectURL(res.data);
        setState({ loading: false, error: "", blobUrl: objectUrl, type });
      } catch (e) {
        console.error("Document preview failed:", e);
        if (!cancelled)
          setState({ loading: false, error: "Unable to load this document.", blobUrl: "", type: "" });
      }
    })();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [fileUrl]);

  // Close on Esc + lock page scroll while open
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose?.();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const isImage = state.type.startsWith("image/");

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed", inset: 0, zIndex: 9999,
        background: "rgba(18,35,89,0.55)",
        display: "flex", alignItems: "center", justifyContent: "center", padding: 16,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "#fff", borderRadius: 16, width: "100%", maxWidth: 960,
          height: "90vh", display: "flex", flexDirection: "column", overflow: "hidden",
          boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
        }}
      >
        <div
          style={{
            display: "flex", alignItems: "center", justifyContent: "space-between",
            padding: "14px 20px", borderBottom: "1px solid #F0F2F6",
          }}
        >
          <h4 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#122359" }}>
            {title || "Document Preview"}
          </h4>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            style={{
              border: "none", background: "#F4F5F7", width: 34, height: 34,
              borderRadius: 999, cursor: "pointer", fontSize: 18, lineHeight: 1, color: "#122359",
            }}
          >
            ×
          </button>
        </div>

        <div style={{ flex: 1, background: "#F4F5F7", position: "relative", overflow: "auto" }}>
          {state.loading && (
            <p style={{ textAlign: "center", marginTop: 40, color: "#66789c", fontWeight: 600 }}>
              Loading document…
            </p>
          )}
          {state.error && (
            <p style={{ textAlign: "center", marginTop: 40, color: "#b91c1c", fontWeight: 600 }}>
              {state.error}
            </p>
          )}
          {state.blobUrl && isImage && (
            <div style={{ padding: 16, textAlign: "center" }}>
              <img
                src={state.blobUrl}
                alt={title || "Document"}
                style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }}
              />
            </div>
          )}
          {state.blobUrl && !isImage && (
            <iframe
              src={state.blobUrl}
              title={title || "Document preview"}
              style={{ width: "100%", height: "100%", border: "none" }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
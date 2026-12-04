"use client";

import { useRef, useState } from "react";

/**
 * Reusable drag-and-drop + click-to-browse file upload field.
 */
export default function DocumentDropzone({
  fileName = "",
  onFileSelect,
  accept = ".pdf,.jpg,.jpeg,.png,.webp,.gif,.bmp,.tif,.tiff,.heic,.heif,application/pdf,image/*",
  placeholder = "Drag & drop file here, or click to browse",
  hint = "PDF or image files",
  disabled = false,
  onRemove,
  removeAriaLabel = "Remove document",
}) {
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (files) => {
    if (disabled) return;
    const picked = files?.[0];
    if (picked) {
      onFileSelect?.(picked);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled && !isDragging) {
      setIsDragging(true);
    }
  };

  const handleDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (disabled) return;
    handleFiles(e.dataTransfer?.files);
  };

  return (
    <div style={{ position: "relative", maxWidth: "100%" }}>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        disabled={disabled}
        style={{ display: "none" }}
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = "";
        }}
      />

      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={(e) => {
          if (!disabled && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          padding: "12px 14px",
          paddingRight: onRemove ? 38 : 14,
          borderRadius: 10,
          border: `1.5px dashed ${
            isDragging
              ? "#ff9900"
              : fileName
                ? "#3B6D11"
                : "rgba(255, 163, 0, 0.45)"
          }`,
          background: isDragging
            ? "#fff7ea"
            : fileName
              ? "#f4f9f1"
              : "#fffdf9",
          cursor: disabled ? "not-allowed" : "pointer",
          transition: "all 0.2s ease",
          maxWidth: "100%",
          boxSizing: "border-box",
          minWidth: 0,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            minWidth: 0,
            flex: 1,
          }}
        >
          <span
            style={{
              width: 34,
              height: 34,
              borderRadius: 8,
              background: fileName ? "#e7f9ed" : "#fff4df",
              color: fileName ? "#3B6D11" : "#ff9900",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 16,
              flexShrink: 0,
            }}
          >
            <i className={fileName ? "fi fi-rr-check" : "fi fi-rr-cloud-upload"} />
          </span>

          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              style={{
                fontSize: "13px",
                fontWeight: 600,
                color: fileName ? "#2b4e0c" : "#122359",
                wordBreak: "break-all",
                overflowWrap: "anywhere",
              }}
            >
              {isDragging
                ? "Drop file here to upload"
                : fileName || placeholder}
            </div>
            {!fileName && hint && (
              <div style={{ fontSize: "11px", color: "#66789c", marginTop: 2 }}>
                {hint}
              </div>
            )}
          </div>
        </div>

        <span
          style={{
            fontSize: "12px",
            fontWeight: 600,
            color: "#c57600",
            background: "#fff4df",
            border: "1px solid rgba(255, 163, 0, 0.3)",
            borderRadius: 6,
            padding: "4px 10px",
            whiteSpace: "nowrap",
            flexShrink: 0,
          }}
        >
          {fileName ? "Change" : "Browse"}
        </span>
      </div>

      {onRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          aria-label={removeAriaLabel}
          style={{
            position: "absolute",
            right: 8,
            top: "50%",
            transform: "translateY(-50%)",
            zIndex: 10,
            width: 24,
            height: 24,
            border: "none",
            background: "transparent",
            color: "#888",
            fontSize: 16,
            fontWeight: 700,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          ×
        </button>
      )}
    </div>
  );
}

"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { X, Upload, File as FileIcon, Loader2, CheckCircle2, AlertCircle, Trash2 } from "lucide-react";
import { clsx } from "clsx";
import type { ForwardRefExoticComponent, RefAttributes } from "react";
import { api } from "@/lib/auth/auth";

interface QueuedFile {
  id: string;
  file: File;
  preview: string | null;
  progress: number;
  status: "pending" | "uploading" | "success" | "error";
  error?: string;
}

interface UploadDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onUploadComplete: () => void;
}

const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/jpg"];
const MAX_SIZE = 10 * 1024 * 1024; // 10 MB

export const UploadDrawer = ({ isOpen, onClose, onUploadComplete }: UploadDrawerProps) => {
  const [files, setFiles] = useState<QueuedFile[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [patientRef, setPatientRef] = useState("");
  const [patientAge, setPatientAge] = useState("");
  const [patientSex, setPatientSex] = useState<"M" | "F" | "">("");
  const [clinicalNote, setClinicalNote] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragActiveRef = useRef(false);

  const validateFile = useCallback((file: File): string | null => {
    if (!ALLOWED_TYPES.includes(file.type)) {
      return `Unsupported file type: ${file.type}. Only PNG and JPEG are allowed.`;
    }
    if (file.size > MAX_SIZE) {
      return `File size exceeds 10 MB limit.`;
    }
    return null;
  }, []);

  const addFiles = useCallback(
    (newFiles: FileList | File[]) => {
      const validFiles: QueuedFile[] = [];
      Array.from(newFiles).forEach((file) => {
        const error = validateFile(file);
        if (error) {
          validFiles.push({
            id: `${file.name}-${Date.now()}-${Math.random()}`,
            file,
            preview: null,
            progress: 0,
            status: "error",
            error,
          });
        } else {
          const id = `${file.name}-${Date.now()}-${Math.random()}`;
          validFiles.push({
            id,
            file,
            preview: URL.createObjectURL(file),
            progress: 0,
            status: "pending",
          });
        }
      });
      setFiles((prev) => [...prev, ...validFiles]);
    },
    [validateFile]
  );

  const removeFile = useCallback((id: string) => {
    setFiles((prev) => {
      const file = prev.find((f) => f.id === id);
      if (file?.preview) URL.revokeObjectURL(file.preview);
      return prev.filter((f) => f.id !== id);
    });
  }, []);

  const clearFiles = useCallback(() => {
    files.forEach((f) => {
      if (f.preview) URL.revokeObjectURL(f.preview);
    });
    setFiles([]);
  }, [files]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragActiveRef.current = true;
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragActiveRef.current = false;
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      dragActiveRef.current = false;
      if (e.dataTransfer.files.length > 0) {
        addFiles(e.dataTransfer.files);
      }
    },
    [addFiles]
  );

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files.length > 0) {
        addFiles(e.target.files);
        e.target.value = "";
      }
    },
    [addFiles]
  );

  const uploadFiles = useCallback(async () => {
    const pendingFiles = files.filter((f) => f.status === "pending" || f.status === "error");
    if (pendingFiles.length === 0) return;

    setIsUploading(true);

    for (const file of pendingFiles) {
      setFiles((prev) =>
        prev.map((f) =>
          f.id === file.id ? { ...f, status: "uploading" as const, progress: 0 } : f
        )
      );

      try {
        const formData = new FormData();
        formData.append("image", file.file);
        if (patientRef) formData.append("patient_ref", patientRef);
        if (patientAge) formData.append("patient_age", patientAge);
        if (patientSex) formData.append("patient_sex", patientSex);
        if (clinicalNote) formData.append("clinical_note", clinicalNote);

        // Simulate progress
        const progressInterval = setInterval(() => {
          setFiles((prev) =>
            prev.map((f) =>
              f.id === file.id && f.progress < 90
                ? { ...f, progress: f.progress + 10 }
                : f
            )
          );
        }, 200);

        await api.studies.upload(formData);

        clearInterval(progressInterval);
        setFiles((prev) =>
          prev.map((f) =>
            f.id === file.id ? { ...f, status: "success" as const, progress: 100 } : f
          )
        );
      } catch (error) {
        setFiles((prev) =>
          prev.map((f) =>
            f.id === file.id
              ? {
                  ...f,
                  status: "error" as const,
                  error: error instanceof Error ? error.message : "Upload failed",
                }
              : f
          )
        );
      }
    }

    setIsUploading(false);
    onUploadComplete();

    // Close after a brief delay to show success
    setTimeout(() => {
      clearFiles();
      onClose();
    }, 1500);
  }, [files, patientRef, patientAge, patientSex, clinicalNote, api, onUploadComplete, onClose, clearFiles]);

  const canUpload =
    files.some((f) => f.status === "pending" || f.status === "error") && !isUploading;

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      files.forEach((f) => {
        if (f.preview) URL.revokeObjectURL(f.preview);
      });
    };
  }, []);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-labelledby="upload-drawer-title">
      <div
        className="fixed inset-0 bg-black/50 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative w-full max-w-2xl h-full bg-surface flex flex-col shadow-xl animate-slide-in-right">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h2 id="upload-drawer-title" className="text-18 font-semibold text-text">
            Upload Studies
          </h2>
          <button
            onClick={onClose}
            className="p-2 rounded-control hover:bg-surface-2 transition-colors text-text-muted hover:text-text"
            aria-label="Close upload drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Drop zone / File list */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Drop zone */}
          {files.length === 0 && (
            <div
              className={clsx(
                "relative border-2 border-dashed rounded-card p-12 text-center transition-colors",
                dragActiveRef.current
                  ? "border-primary bg-primary-soft"
                  : "border-border hover:border-primary/50"
              )}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg"
                multiple
                onChange={handleFileSelect}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                id="file-upload"
                aria-label="Select X-ray images"
              />
              <label htmlFor="file-upload" className="cursor-pointer">
                <Upload className="h-12 w-12 mx-auto text-text-muted mb-4" />
                <p className="text-text mb-1">Drag & drop X-ray images here</p>
                <p className="text-13 text-text-muted">or click to browse</p>
                <p className="text-11 text-text-muted mt-2">PNG/JPEG • Max 10 MB each</p>
              </label>
            </div>
          )}

          {/* File queue */}
          {files.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-14 font-medium text-text flex items-center gap-2">
                <FileIcon className="h-5 w-5" />
                Queued Files ({files.length})
              </h3>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {files.map((f) => (
                  <div
                    key={f.id}
                    className={clsx(
                      "flex items-center gap-3 p-3 rounded-control border transition-colors",
                      f.status === "error" ? "border-status-removed-border bg-status-removed-bg/30" : "border-border bg-surface-2"
                    )}
                  >
                    {f.preview && (
                      <img
                        src={f.preview}
                        alt={f.file.name}
                        className="w-14 h-14 rounded-control object-cover flex-shrink-0"
                      />
                    )}
                    {!f.preview && (
                      <div className="w-14 h-14 rounded-control bg-surface flex items-center justify-center flex-shrink-0">
                        <FileIcon className="h-6 w-6 text-text-muted" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-text truncate">{f.file.name}</p>
                      <p className="text-12 text-text-muted font-mono">
                        {f.file.type} • {(f.file.size / 1024 / 1024).toFixed(2)} MB
                      </p>
                      {f.status === "uploading" && (
                        <div className="mt-1 h-1.5 bg-surface rounded-full overflow-hidden">
                          <div
                            className="h-full bg-primary transition-all duration-200"
                            style={{ width: `${f.progress}%` }}
                          />
                        </div>
                      )}
                      {f.status === "success" && (
                        <div className="flex items-center gap-1 text-status-supported-fg text-12 mt-1">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Uploaded
                        </div>
                      )}
                      {f.status === "error" && (
                        <div className="flex items-center gap-1 text-status-removed-fg text-12 mt-1">
                          <AlertCircle className="h-3.5 w-3.5" />
                          {f.error}
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() => removeFile(f.id)}
                      disabled={f.status === "uploading"}
                      className="p-1.5 rounded-control hover:bg-surface/50 text-text-muted hover:text-text transition-colors disabled:opacity-50"
                      aria-label={`Remove ${f.file.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Metadata form */}
          <div className="border-t border-border pt-6">
            <h3 className="text-14 font-medium text-text mb-4">Study Metadata</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label htmlFor="patient-ref" className="block text-13 font-medium text-text mb-1">
                  Patient Reference <span className="text-text-muted font-normal">(no names)</span>
                </label>
                <input
                  id="patient-ref"
                  type="text"
                  value={patientRef}
                  onChange={(e) => setPatientRef(e.target.value)}
                  placeholder="e.g., P-0042"
                  className="w-full px-3 py-2 rounded-control bg-surface border border-border text-text text-13 focus:outline-none focus:ring-2 focus:ring-focus-ring"
                />
              </div>
              <div>
                <label htmlFor="patient-age" className="block text-13 font-medium text-text mb-1">
                  Age
                </label>
                <input
                  id="patient-age"
                  type="number"
                  value={patientAge}
                  onChange={(e) => setPatientAge(e.target.value)}
                  placeholder="65"
                  min="0"
                  max="150"
                  className="w-full px-3 py-2 rounded-control bg-surface border border-border text-text text-13 focus:outline-none focus:ring-2 focus:ring-focus-ring"
                />
              </div>
              <div>
                <label htmlFor="patient-sex" className="block text-13 font-medium text-text mb-1">
                  Sex
                </label>
                <select
                  id="patient-sex"
                  value={patientSex}
                  onChange={(e) => setPatientSex(e.target.value as "M" | "F" | "")}
                  className="w-full px-3 py-2 rounded-control bg-surface border border-border text-text text-13 focus:outline-none focus:ring-2 focus:ring-focus-ring"
                >
                  <option value="">Select</option>
                  <option value="M">Male</option>
                  <option value="F">Female</option>
                </select>
              </div>
            </div>
            <div className="mt-4">
              <label htmlFor="clinical-note" className="block text-13 font-medium text-text mb-1">
                Clinical Note
              </label>
              <textarea
                id="clinical-note"
                value={clinicalNote}
                onChange={(e) => setClinicalNote(e.target.value)}
                placeholder="e.g., Cough, fever 3 days"
                rows={3}
                className="w-full px-3 py-2 rounded-control bg-surface border border-border text-text text-13 focus:outline-none focus:ring-2 focus:ring-focus-ring resize-y"
              />
            </div>
          </div>
        </div>

        {/* Footer actions */}
        <div className="px-6 py-4 border-t border-border flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            disabled={isUploading}
            className="px-4 py-2 rounded-control text-text border border-border hover:bg-surface-2 transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={clearFiles}
            disabled={isUploading || files.length === 0}
            className="px-4 py-2 rounded-control text-text border border-border hover:bg-surface-2 transition-colors disabled:opacity-50"
          >
            Clear All
          </button>
          <button
            onClick={uploadFiles}
            disabled={!canUpload || isUploading}
            className="px-4 py-2 rounded-control bg-primary text-white font-medium hover:bg-primary-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {isUploading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Uploading...
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" />
                Upload and Process
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

UploadDrawer.displayName = "UploadDrawer";
export const UploadDrawerForwardRef = UploadDrawer as ForwardRefExoticComponent<
  UploadDrawerProps & RefAttributes<HTMLDivElement>
>;
"use client";

import Image from "next/image";
import { useRef, useState } from "react";

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3002"
).replace(/\/$/, "");
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export default function ItemImageUpload({
  value,
  onChange,
  onUploadingChange,
  disabled = false,
}: {
  value: string;
  onChange: (imageUrl: string) => void;
  onUploadingChange?: (uploading: boolean) => void;
  disabled?: boolean;
}) {
  const galleryInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function uploadSelectedFile(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError("Pilih gambar JPG, PNG, atau WebP.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError("Ukuran gambar maksimal 2 MB.");
      return;
    }

    setError("");
    setUploading(true);
    onUploadingChange?.(true);
    const body = new FormData();
    body.append("image", file);

    try {
      const response = await fetch(`${API_URL}/catalog/items/upload-image`, {
        method: "POST",
        credentials: "include",
        body,
      });
      const result = (await response.json().catch(() => null)) as {
        imageUrl?: string;
        message?: string | string[];
      } | null;

      if (!response.ok || !result?.imageUrl) {
        const message = Array.isArray(result?.message)
          ? result.message.join(", ")
          : result?.message;
        throw new Error(message || "Gambar gagal diupload.");
      }

      onChange(result.imageUrl);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Gambar gagal diupload.",
      );
    } finally {
      setUploading(false);
      onUploadingChange?.(false);
    }
  }

  const previewUrl = value.startsWith("/uploads/")
    ? `${API_URL}${value}`
    : value;

  return (
    <div>
      <p className="mb-1 block text-sm font-medium text-gray-800">
        Gambar item
      </p>
      <p className="mb-3 text-xs text-gray-500">
        JPG, PNG, atau WebP. Maksimal 2 MB.
      </p>

      <input
        ref={galleryInput}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={uploadSelectedFile}
        className="hidden"
      />
      <input
        ref={cameraInput}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        onChange={uploadSelectedFile}
        className="hidden"
      />

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={disabled || uploading}
          onClick={() => galleryInput.current?.click()}
          className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          Pilih dari galeri
        </button>
        <button
          type="button"
          disabled={disabled || uploading}
          onClick={() => cameraInput.current?.click()}
          className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          Buka kamera
        </button>
        {value && (
          <button
            type="button"
            disabled={disabled || uploading}
            onClick={() => onChange("")}
            className="rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
          >
            Hapus gambar
          </button>
        )}
      </div>

      {uploading && (
        <p role="status" className="mt-3 text-sm text-gray-600">
          Mengupload gambar...
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {previewUrl && (
        <div className="mt-4">
          <p className="mb-2 text-xs text-gray-500">Pratinjau</p>
          <Image
            src={previewUrl}
            alt="Pratinjau gambar item"
            width={160}
            height={160}
            unoptimized
            className="h-40 w-40 rounded-lg border border-gray-200 object-cover"
          />
        </div>
      )}
    </div>
  );
}

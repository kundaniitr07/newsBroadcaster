"use client";

import { useState, useRef } from "react";

interface Props {
  name: string;
  defaultValue?: string;
  required?: boolean;
}

export function ImageUploadField({ name, defaultValue, required }: Props) {
  const [url, setUrl] = useState(defaultValue ?? "");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setError(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", f);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(j.error ?? `Upload failed (${res.status})`);
      }
      const j = (await res.json()) as { url: string };
      setUrl(j.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="space-y-2">
      <input
        type="text"
        name={name}
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        placeholder="https://… or upload below"
        required={required}
        className="w-full px-3 py-2 border border-[var(--color-border)] rounded bg-white focus:outline-none focus:border-[var(--color-accent)]"
      />
      <div className="flex items-center gap-3">
        <label className="inline-flex items-center px-3 py-1.5 bg-white border border-[var(--color-border)] rounded text-sm cursor-pointer hover:bg-[var(--color-surface)]">
          {uploading ? "Uploading…" : "Upload from device"}
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={handleFileChange}
            disabled={uploading}
            className="hidden"
          />
        </label>
        {error && <span className="text-xs text-red-600">{error}</span>}
      </div>
      {url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt="preview"
          className="mt-2 max-h-40 rounded border border-[var(--color-border)]"
        />
      )}
    </div>
  );
}

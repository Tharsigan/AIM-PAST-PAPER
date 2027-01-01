"use client";

import { useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function QuestionMediaUploader() {
  const [storagePath, setStoragePath] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function upload(file?: File) {
    setMessage("");
    setStoragePath("");
    if (!file) return;
    if (
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > 10 * 1024 * 1024
    ) {
      setMessage("Choose a PNG, JPEG, or WebP image smaller than 10 MB.");
      return;
    }

    const extension = file.name.split(".").pop()?.toLowerCase();
    if (!extension || !["png", "jpg", "jpeg", "webp"].includes(extension)) {
      setMessage("The image must use a supported file extension.");
      return;
    }
    const path = `admin/${crypto.randomUUID()}-${file.name.replace(/[^A-Za-z0-9._-]/g, "-")}`;
    setBusy(true);
    try {
      const { error } = await createSupabaseBrowserClient()
        .storage.from("question-media")
        .upload(path, file, {
          cacheControl: "3600",
          contentType: file.type,
          upsert: false,
        });
      if (error) {
        setMessage("Image upload failed. Verify editor access and retry.");
        return;
      }
      setStoragePath(path);
      setMessage(
        "Image uploaded. Copy its storage path into an image content block.",
      );
    } catch {
      setMessage("Image upload failed. Check your connection and retry.");
    } finally {
      setBusy(false);
    }
  }

  async function copyPath() {
    try {
      await navigator.clipboard.writeText(storagePath);
      setMessage("Storage path copied.");
    } catch {
      setMessage("Copy failed. Select and copy the storage path below.");
    }
  }

  return (
    <div className="border-border bg-background space-y-2 rounded-xl border p-4">
      <label className="block space-y-2 text-sm font-semibold">
        Upload question diagram
        <input
          accept="image/png,image/jpeg,image/webp"
          className="block min-h-10 w-full text-sm"
          disabled={busy}
          onChange={(event) => void upload(event.currentTarget.files?.[0])}
          type="file"
        />
      </label>
      <p className="text-muted text-xs leading-5">
        PNG, JPEG, or WebP; maximum 10 MB. The uploaded file is stored in the
        question-media bucket.
      </p>
      {storagePath && (
        <div className="flex flex-wrap items-center gap-2">
          <code className="bg-surface-raised rounded px-2 py-1 text-xs break-all">
            {storagePath}
          </code>
          <button
            className="text-accent text-xs font-semibold underline"
            onClick={() => void copyPath()}
            type="button"
          >
            Copy path
          </button>
        </div>
      )}
      {message && (
        <p className="text-muted text-xs" role="status">
          {message}
        </p>
      )}
    </div>
  );
}

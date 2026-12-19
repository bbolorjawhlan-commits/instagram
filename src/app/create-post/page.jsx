"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseClient } from "@/lib/supabase/client";


const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_CAPTION_LENGTH = 2200;

export default function CreatePost() {
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [caption, setCaption] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef(null);
  const router = useRouter();
  const supabase = useMemo(() => supabaseClient(), []);

  useEffect(() => {
    if (!file) {
      setPreviewUrl("");
      return;
    }

    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const selectFile = (selectedFile) => {
    setError("");

    if (!selectedFile) return;
    if (!selectedFile.type.startsWith("image/")) {
      setError("Choose an image file.");
      return;
    }
    if (selectedFile.size > MAX_FILE_SIZE) {
      setError("Images must be 10 MB or smaller.");
      return;
    }

    setFile(selectedFile);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!file || submitting) return;

    setSubmitting(true);
    setError("");

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
    let uploadedImage = false;
    let imagePath = "";

    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error("Please sign in to create a post.");

      imagePath = `${user.id}/${Date.now()}-${safeName}`;
      const { error: uploadError } = await supabase.storage
        .from("posts")
        .upload(imagePath, file, { contentType: file.type });

      if (uploadError) throw uploadError;
      uploadedImage = true;

      const {
        data: { publicUrl },
      } = supabase.storage.from("posts").getPublicUrl(imagePath);

      const { error: insertError } = await supabase.from("posts").insert({
        caption: caption.trim(),
        image_url: publicUrl,
      });

      if (insertError) throw insertError;

      uploadedImage = false;
      router.push("/");
    } catch (caughtError) {
      console.error("Could not create post:", caughtError);
      setError(caughtError?.message || "Could not create your post. Try again.");

      if (uploadedImage) {
        try {
          const { error: cleanupError } = await supabase.storage
            .from("posts")
            .remove([imagePath]);
          if (cleanupError) {
            console.error("Could not remove the unused uploaded image:", cleanupError);
          }
        } catch (cleanupError) {
          console.error("Could not remove the unused uploaded image:", cleanupError);
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-neutral-100 p-4 dark:bg-neutral-950">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-xl dark:border-neutral-800 dark:bg-neutral-900"
      >
        
        <header className="flex items-center justify-between border-b border-neutral-200 px-4 py-3 dark:border-neutral-800">
          <button
            type="button"
            onClick={() => router.back()}
            className="text-sm font-medium text-neutral-700 hover:text-neutral-950 dark:text-neutral-300"
          >
            Cancel
          </button>
          <h1 className="text-base font-semibold">Create new post</h1>
          <button
            type="submit"
            disabled={!file || submitting}
            className="text-sm font-semibold text-[#0095f6] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {submitting ? "Sharing..." : "Share"}
          </button>
        </header>

        <div className="space-y-4 p-5">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt="Selected post preview"
              className="max-h-[55vh] w-full rounded-lg bg-neutral-100 object-contain dark:bg-neutral-950"
            />
          ) : (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="flex aspect-square w-full flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-neutral-300 text-neutral-600 transition hover:border-[#0095f6] hover:text-[#0095f6] dark:border-neutral-700"
            >
              <span className="text-4xl" aria-hidden="true">＋</span>
              <span>Select an image to share</span>
            </button>
          )}

          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            onChange={(event) => selectFile(event.target.files?.[0])}
            className="sr-only"
          />

          {file && (
            <button
              type="button"
              onClick={() => {
                setFile(null);
                if (inputRef.current) inputRef.current.value = "";
              }}
              className="text-sm font-medium text-neutral-600 underline dark:text-neutral-300"
            >
              Choose a different image
            </button>
          )}

          <label className="block">
            <span className="sr-only">Caption</span>
            <textarea
              value={caption}
              onChange={(event) => setCaption(event.target.value)}
              maxLength={MAX_CAPTION_LENGTH}
              placeholder="Write a caption..."
              rows={4}
              className="w-full resize-y rounded-lg border border-neutral-300 bg-transparent p-3 text-sm outline-none focus:border-[#0095f6] dark:border-neutral-700"
            />
          </label>

          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}
        </div>
      </form>
    </main>
  );
}

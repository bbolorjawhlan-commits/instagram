"use client";

import { supabaseClient } from "@/lib/supabase/client";
import { useState, useEffect } from "react";


export default function ProfilePage() {
  const supabase = supabaseClient;
  const [user, setUser] = useState(null);
  const [name, setName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    async function loadProfile() {
      const {
  data: { user },
} = await supabase.auth.getUser();

      if (user) {
        setUser(user);
        setName(user.user_metadata?.name || "");
        setAvatarUrl(user.user_metadata?.avatar_url || null);
      }
    }

    loadProfile();
  }, [supabase]);

  const handleUpload = async (event) => {
    try {
      setErrorMsg("");
      setUploading(true);

      const file = event.target.files?.[0];
      if (!file || !user) return;

      const fileExt = file.name.split(".").pop();
      const filePath = `${user.id}/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const {
        data: { publicUrl },
      } = supabaseClient.storage.from("avatars").getPublicUrl(filePath);

      const { error: updateError } = await supabase.auth.updateUser({
        data: { avatar_url: publicUrl },
      });

      if (updateError) throw updateError;

      setAvatarUrl(publicUrl);
    } catch (err) {
      setErrorMsg(err.message || "Failed to upload photo.");
    } finally {
      setUploading(false);
    }
  };

  const handleSaveChanges = async (e) => {
    e.preventDefault();
    try {
      setErrorMsg("");
      setSaving(true);

      const { error } = await supabase.auth.updateUser({
        data: { name },
      });

      if (error) throw error;
    } catch (err) {
      setErrorMsg(err.message || "Failed to save changes.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-100">
      <form
        onSubmit={handleSaveChanges}
        className="w-80 rounded-2xl bg-white p-8 text-center shadow-md"
      >
        <h2 className="mb-6 text-xl font-bold">Profile</h2>

        <div className="mb-4 flex flex-col items-center gap-2">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt="Profile avatar"
              className="h-20 w-20 rounded-full border object-cover"
            />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-600 text-2xl font-bold text-white">
              {(name?.[0] || user?.email?.[0] || "G").toUpperCase()}
            </div>
          )}

          <label className="cursor-pointer rounded-md border px-3 py-1 text-xs font-medium hover:bg-gray-50">
            {uploading ? "Uploading..." : "Change photo"}
            <input
              type="file"
              accept="image/*"
              onChange={handleUpload}
              disabled={uploading}
              className="hidden"
            />
          </label>
        </div>

        <p className="mb-5 text-sm text-gray-500">{user?.email}</p>

        <div className="mb-4 text-left">
          <label className="mb-1 block text-xs font-medium text-gray-600">
            Name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border px-3 py-2 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="mb-3 w-full rounded-lg bg-zinc-900 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-60"
        >
          {saving ? "Saving..." : "Save changes"}
        </button>

        <button
          type="button"
          onClick={() => supabase.auth.signOut()}
          className="mb-3 w-full text-sm text-gray-600 hover:text-gray-900"
        >
          Log out
        </button>

        {errorMsg && <p className="text-xs text-red-600">{errorMsg}</p>}
      </form>
    </div>
  );
}
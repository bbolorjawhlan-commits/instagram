"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Grid3X3, LogOut } from "lucide-react";
import { supabaseClient } from "@/lib/supabase/client";

export default function ProfilePage() {
  const router = useRouter();
  const supabase = useMemo(() => supabaseClient(), []);
  const [requestedProfileId, setRequestedProfileId] = useState(null);
  const fileInputRef = useRef(null);

  const [currentUser, setCurrentUser] = useState(null);
  const [profileId, setProfileId] = useState(requestedProfileId);
  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [followers, setFollowers] = useState(0);
  const [following, setFollowing] = useState(0);
  const [amIFollowing, setAmIFollowing] = useState(false);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [avatarUrl, setAvatarUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [followingInProgress, setFollowingInProgress] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setRequestedProfileId(new URLSearchParams(window.location.search).get("userId"));
  }, []);

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      setLoading(true);
      setError("");

      try {
        const { data: userResult, error: userError } = await supabase.auth.getUser();
        if (userError) throw userError;

        const signedInUser = userResult.user ?? null;
        if (!active) return;
        setCurrentUser(signedInUser);

        const targetId = requestedProfileId || signedInUser?.id;
        setProfileId(targetId);
        if (!targetId) {
          setError("Sign in to view your profile.");
          setLoading(false);
          return;
        }

        let profileResult = await supabase
          .from("profiles")
          .select("*")
          .eq("id", targetId)
          .maybeSingle();

        if (profileResult.error) {
          profileResult = await supabase
            .from("profile")
            .select("*")
            .eq("id", targetId)
            .maybeSingle();
        }

        if (profileResult.error) throw profileResult.error;

        const foundProfile = profileResult.data || (signedInUser?.id === targetId
          ? {
              id: signedInUser.id,
              name: signedInUser.user_metadata?.name || "",
              username: signedInUser.user_metadata?.username || signedInUser.email?.split("@")[0] || "user",
              avatar_url: signedInUser.user_metadata?.avatar_url || null,
            }
          : null);

        if (active) {
          setProfile(foundProfile);
          setName(foundProfile?.name || foundProfile?.full_name || signedInUser?.user_metadata?.name || "");
          setUsername(foundProfile?.username || signedInUser?.user_metadata?.username || "");
          setAvatarUrl(foundProfile?.avatar_url || foundProfile?.profileImage || signedInUser?.user_metadata?.avatar_url || null);
        }

        const [postsResult, followersResult, followingResult] = await Promise.all([
          supabase.from("posts").select("*").order("created_at", { ascending: false }),
          supabase.from("follow").select("followingUserId, followedUserId").or(`followingUserId.eq.${targetId},followedUserId.eq.${targetId}`),
          supabase.from("follow").select("followingUserId").eq("followingUserId", targetId),
        ]);

        if (!active) return;
        if (postsResult.error) throw postsResult.error;

        const allPosts = postsResult.data ?? [];
        const profilePosts = allPosts.filter((post) => {
          const ownerId = post.user_id || post.userId || post.profile_id || post.profileId;
          return ownerId ? String(ownerId) === String(targetId) : signedInUser?.id === targetId;
        });
        setPosts(profilePosts);

        const followRows = followersResult.data ?? [];
        setFollowers(followRows.filter((row) => row.followedUserId === targetId).length);

        const followingRows = followingResult.data ?? [];
        setFollowing(followingRows.length);

        if (signedInUser?.id && signedInUser.id !== targetId) {
          const { data: currentFollow, error: currentFollowError } = await supabase
            .from("follow")
            .select("followedUserId")
            .eq("followingUserId", signedInUser.id)
            .eq("followedUserId", targetId)
            .maybeSingle();
          if (currentFollowError) throw currentFollowError;
          setAmIFollowing(Boolean(currentFollow));
        } else {
          setAmIFollowing(false);
        }
      } catch (loadError) {
        console.error("Could not load profile:", loadError);
        if (active) setError(loadError?.message || "Could not load this profile.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadProfile();
    return () => { active = false; };
  }, [requestedProfileId, supabase]);

  const isMe = Boolean(currentUser?.id && profileId === currentUser.id);

  const handleAvatarUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file || !currentUser) return;

    setUploading(true);
    setError("");
    try {
      const extension = file.name.split(".").pop() || "jpg";
      const filePath = `${currentUser.id}/${Date.now()}.${extension}`;
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, file, { upsert: true });
      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from("avatars").getPublicUrl(filePath);
      const publicUrl = data.publicUrl;
      const { error: updateError } = await supabase.auth.updateUser({
        data: { ...currentUser.user_metadata, avatar_url: publicUrl },
      });
      if (updateError) throw updateError;

      setAvatarUrl(publicUrl);
      setCurrentUser((user) => user ? { ...user, user_metadata: { ...user.user_metadata, avatar_url: publicUrl } } : user);
    } catch (uploadError) {
      console.error("Could not upload avatar:", uploadError);
      setError(uploadError?.message || "Could not upload the profile photo.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  const handleSaveChanges = async (event) => {
    event.preventDefault();
    if (!currentUser || saving) return;

    setSaving(true);
    setError("");
    try {
      const metadata = { ...currentUser.user_metadata, name: name.trim(), username: username.trim() };
      const { error: authError } = await supabase.auth.updateUser({ data: metadata });
      if (authError) throw authError;

      const row = { id: currentUser.id, name: name.trim(), username: username.trim(), avatar_url: avatarUrl };
      const profileTable = await supabase.from("profiles").upsert(row);
      if (profileTable.error) {
        await supabase.from("profile").upsert(row);
      }

      setCurrentUser((user) => user ? { ...user, user_metadata: metadata } : user);
      setProfile((existing) => ({ ...(existing || {}), ...row }));
    } catch (saveError) {
      console.error("Could not save profile:", saveError);
      setError(saveError?.message || "Could not save profile changes.");
    } finally {
      setSaving(false);
    }
  };

  const toggleFollow = async () => {
    if (!currentUser?.id) {
      router.push("/login");
      return;
    }
    if (!profileId || followingInProgress) return;

    setFollowingInProgress(true);
    setError("");
    try {
      if (amIFollowing) {
        const { error: deleteError } = await supabase
          .from("follow")
          .delete()
          .eq("followingUserId", currentUser.id)
          .eq("followedUserId", profileId);
        if (deleteError) throw deleteError;
        setAmIFollowing(false);
        setFollowers((count) => Math.max(0, count - 1));
      } else {
        const { error: insertError } = await supabase.from("follow").insert({
          followingUserId: currentUser.id,
          followedUserId: profileId,
        });
        if (insertError) throw insertError;
        setAmIFollowing(true);
        setFollowers((count) => count + 1);
      }
    } catch (followError) {
      console.error("Could not update follow:", followError);
      setError(followError?.message || "Could not update follow status.");
    } finally {
      setFollowingInProgress(false);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push("/login");
  };

  const displayName = profile?.name || profile?.full_name || name || username || "User";
  const displayUsername = profile?.username || username || "user";

  return (
    <main className="min-h-screen bg-black text-white">
      <header className="sticky top-0 z-20 border-b border-[#262626] bg-black px-4 py-3 md:hidden">
        <div className="flex items-center gap-3">
          <button type="button" aria-label="Go back" onClick={() => router.push("/")} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-[#1a1a1a]">
            <ArrowLeft className="h-6 w-6" />
          </button>
          <span className="font-semibold">{displayUsername}</span>
        </div>
      </header>

      <section className="mx-auto w-full max-w-[935px] px-4 py-6 sm:px-8 md:py-10">
        {loading ? (
          <p className="py-20 text-center text-gray-400">Loading profile...</p>
        ) : !currentUser && !profileId ? (
          <div className="py-20 text-center">
            <p className="text-lg font-semibold">Sign in to view your profile</p>
            <button type="button" onClick={() => router.push("/login")} className="mt-4 rounded-lg bg-[#0095f6] px-5 py-2 text-sm font-semibold">
              Sign in
            </button>
          </div>
        ) : (
          <>
            <header className="flex items-start gap-5 sm:gap-16">
              <div className="shrink-0 rounded-full bg-gradient-to-tr from-amber-400 via-pink-500 to-purple-600 p-[3px]">
                <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-[3px] border-black bg-[#262626] text-3xl font-semibold sm:h-36 sm:w-36 sm:text-5xl">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt={`${displayName} profile`} className="h-full w-full object-cover" />
                  ) : (
                    displayName.charAt(0).toUpperCase()
                  )}
                </div>
              </div>

              <div className="min-w-0 flex-1 pt-1">
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="text-xl font-light sm:text-xl">{displayUsername}</h1>
                  {isMe ? (
                    <button type="button" onClick={() => fileInputRef.current?.click()} disabled={uploading} className="rounded-lg bg-[#262626] px-4 py-1.5 text-sm font-semibold hover:bg-[#363636] disabled:opacity-60">
                      {uploading ? "Uploading..." : "Edit profile"}
                    </button>
                  ) : (
                    <button type="button" onClick={toggleFollow} disabled={followingInProgress} aria-pressed={amIFollowing} className={`rounded-lg px-5 py-1.5 text-sm font-semibold disabled:opacity-60 ${amIFollowing ? "bg-[#262626] hover:bg-[#363636]" : "bg-[#0095f6] hover:bg-[#1877f2]"}`}>
                      {followingInProgress ? "Saving..." : amIFollowing ? "Unfollow" : "Follow"}
                    </button>
                  )}
                </div>

                <div className="mt-5 flex gap-6 text-sm sm:gap-10 sm:text-base">
                  <span><strong>{posts.length}</strong> posts</span>
                  <span><strong>{followers}</strong> followers</span>
                  <span><strong>{following}</strong> following</span>
                </div>
                <p className="mt-3 text-sm font-semibold">{displayName}</p>
              </div>
            </header>

            {isMe && (
              <form onSubmit={handleSaveChanges} className="mt-8 max-w-md rounded-xl border border-[#262626] p-4">
                <input ref={fileInputRef} type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
                <div className="grid gap-3">
                  <label className="grid gap-1 text-sm">
                    Name
                    <input value={name} onChange={(event) => setName(event.target.value)} className="rounded-lg border border-[#363636] bg-[#121212] px-3 py-2 outline-none focus:border-gray-500" />
                  </label>
                  <label className="grid gap-1 text-sm">
                    Username
                    <input value={username} onChange={(event) => setUsername(event.target.value)} className="rounded-lg border border-[#363636] bg-[#121212] px-3 py-2 outline-none focus:border-gray-500" />
                  </label>
                  <div className="flex items-center justify-between">
                    <button type="button" onClick={handleSignOut} className="flex items-center gap-2 text-sm text-gray-400 hover:text-white">
                      <LogOut className="h-4 w-4" /> Log out
                    </button>
                    <button type="submit" disabled={saving} className="rounded-lg bg-[#0095f6] px-4 py-2 text-sm font-semibold disabled:opacity-60">
                      {saving ? "Saving..." : "Save"}
                    </button>
                  </div>
                </div>
              </form>
            )}

            {error && <p role="alert" className="mt-5 text-sm text-red-400">{error}</p>}

            <div className="mt-8 flex justify-center border-t border-[#262626]">
              <div className="-mt-px flex items-center gap-2 border-t border-white py-4 text-xs font-semibold uppercase tracking-widest">
                <Grid3X3 className="h-4 w-4" /> Posts
              </div>
            </div>

            {posts.length === 0 ? (
              <div className="py-20 text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-2 border-white text-3xl">+</div>
                <p className="mt-4 text-xl font-semibold">No Posts Yet</p>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-1">
                {posts.map((post) => {
                  const imageUrl = post.image_url || post.imageUrl;
                  return (
                    <button key={post.id} type="button" aria-label={post.caption || "View post"} onClick={() => router.push(`/comment?postId=${post.id}`)} className="aspect-square overflow-hidden bg-[#121212]">
                      {imageUrl ? <img src={imageUrl} alt={post.caption || "Post"} className="h-full w-full object-cover" /> : <span className="text-sm text-gray-500">No image</span>}
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}

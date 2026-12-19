"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Search, X } from "lucide-react";
import { supabaseClient } from "@/lib/supabase/client";
import { Input } from "@/components/ui/input";

export default function SearchPage() {
  const router = useRouter();
  const supabase = useMemo(() => supabaseClient(), []);
  const [posts, setPosts] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [query, setQuery] = useState("");
  const [activeTab, setActiveTab] = useState("profiles");
  const [followedIds, setFollowedIds] = useState(() => new Set());
  const [currentUserId, setCurrentUserId] = useState(null);
  const [followingProfileId, setFollowingProfileId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [followError, setFollowError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadData() {
      try {
        const [postsResult, profilesResult, userResult] = await Promise.all([
          supabase
            .from("posts")
            .select("id, image_url, caption, created_at")
            .order("created_at", { ascending: false }),
          supabase.from("profiles").select("*"),
          supabase.auth.getUser(),
        ]);

        if (!active) return;

        if (postsResult.error) {
          setError("Posts could not be loaded. Please try again.");
        } else {
          setPosts(postsResult.data ?? []);
        }

        const foundProfiles = profilesResult.error ? [] : (profilesResult.data ?? []);
        const currentUser = userResult.data?.user;
        if (userResult.error) {
          setFollowError("Your account could not be verified. Please try again.");
        }
        setCurrentUserId(currentUser?.id ?? null);
        if (currentUser) {
          const { data: followRows, error: followLoadError } = await supabase
            .from("follow")
            .select("follower_id, following_id")
            .eq("follower_id", currentUser.id);

          if (!active) return;

          if (followLoadError) {
            setFollowError("Following profiles could not be loaded.");
          } else {
            setFollowedIds(new Set((followRows ?? []).map((row) => row.following_id)));
          }

          foundProfiles.push({
            id: currentUser.id,
            name: currentUser.user_metadata?.name || currentUser.email?.split("@")[0] || "User",
            username: currentUser.user_metadata?.username || currentUser.email?.split("@")[0] || "user",
            avatar_url: currentUser.user_metadata?.avatar_url || null,
          });
        }

        const uniqueProfiles = [...new Map(foundProfiles.map((profile) => [profile.id, profile])).values()];
        setProfiles(uniqueProfiles);
      } catch (loadError) {
        console.error("Could not load search data:", loadError);
        if (active) setError("Search results could not be loaded. Please try again.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadData();
    return () => {
      active = false;
    };
  }, [supabase]);

  const toggleFollow = async (profileId) => {
    if (!currentUserId) {
      router.push("/login");
      return;
    }

    const isFollowing = followedIds.has(profileId);
    setFollowingProfileId(profileId);
    setFollowError("");
    try {
      const { error: followChangeError } = isFollowing
        ? await supabase
            .from("follow")
            .delete()
            .eq("follower_id", currentUserId)
            .eq("following_id", profileId)
        : await supabase.from("follow").insert({
            follower_id: currentUserId,
            following_id: profileId,
          });

      if (followChangeError) throw followChangeError;

      setFollowedIds((currentIds) => {
        const nextIds = new Set(currentIds);
        if (isFollowing) nextIds.delete(profileId);
        else nextIds.add(profileId);
        return nextIds;
      });
    } catch (followChangeError) {
      console.error("Could not update followed profiles:", followChangeError);
      setFollowError("Follow changes could not be saved. Please try again.");
    } finally {
      setFollowingProfileId(null);
    }
  };

  const profileResults = useMemo(() => {
    const search = query.trim().toLowerCase();
    if (!search) return profiles;

    return profiles.filter((profile) => {
      const name = String(profile.name || profile.full_name || "").toLowerCase();
      const username = (profile.username || "").toLowerCase();
      const email = (profile.email || "").toLowerCase();
      return name.includes(search) || username.includes(search) || email.includes(search);
    });
  }, [profiles, query]);

  const postResults = useMemo(() => {
    const search = query.trim().toLowerCase();
    if (!search) return posts;

    return posts.filter((post) =>
      (post.caption || "").toLowerCase().includes(search)
    );
  }, [posts, query]);

  return (
    <main className="min-h-screen bg-black text-white">
      <header className="sticky top-0 z-20 border-b border-[#262626] bg-black px-4 py-3">
        <div className="mx-auto flex max-w-[600px] items-center gap-3">
          <button
            type="button"
            aria-label="Go back"
            onClick={() => router.push("/")}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition hover:bg-[#1a1a1a]"
          >
            <ArrowLeft className="h-6 w-6" />
          </button>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-500" />
            <Input
              autoFocus
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search profiles and posts"
              className="h-11 rounded-lg border-[#262626] bg-[#121212] pl-10 pr-10 text-white placeholder:text-gray-500"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>
      </header>

      <section className="mx-auto w-full max-w-[600px] px-4 py-6">
        {followError && activeTab === "profiles" && (
          <p role="alert" className="mb-4 text-sm text-red-400">
            {followError}
          </p>
        )}
        <div className="mb-5 flex border-b border-[#262626]">
          {[
            ["profiles", "Profiles"],
            ["posts", "Posts"],
          ].map(([tab, label]) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`flex-1 pb-3 text-sm font-semibold ${activeTab === tab ? "border-b-2 border-white text-white" : "text-gray-500"}`}
            >
              {label}
            </button>
          ))}
        </div>
        {loading ? (
          <p className="py-16 text-center text-gray-400">Loading search results...</p>
        ) : activeTab === "profiles" ? (
          profileResults.length === 0 ? (
            <div className="py-20 text-center">
              <p className="text-lg font-semibold">No profiles found</p>
              <p className="mt-2 text-sm text-gray-500">Try searching for a name or username.</p>
            </div>
          ) : (
            <div className="divide-y divide-[#262626]">
              {profileResults.map((profile) => {
                const name = profile.name || profile.full_name || profile.username || "User";
                const username = profile.username || name;
                const isFollowing = followedIds.has(profile.id);
                return (
                  <div
                    key={profile.id}
                    className="flex w-full items-center gap-3 py-3 text-left"
                  >
                    <button
                      type="button"
                      onClick={() => router.push(`/profile?userId=${encodeURIComponent(profile.id)}`)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      {profile.avatar_url ? (
                        <img
                          src={profile.avatar_url}
                          alt={name}
                          className="h-12 w-12 rounded-full object-cover"
                        />
                      ) : (
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-600 text-lg font-bold">
                          {String(name).charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{username}</p>
                        <p className="truncate text-sm text-gray-500">{name}</p>
                      </div>
                    </button>
                    {profile.id !== currentUserId && (
                    <button
                      type="button"
                      aria-label={isFollowing ? `Unfollow ${username}` : `Follow ${username}`}
                      onClick={() => toggleFollow(profile.id)}
                      disabled={followingProfileId !== null}
                      className={`shrink-0 rounded-lg px-4 py-2 text-sm font-semibold ${isFollowing ? "border border-[#262626] text-white" : "bg-[#0095f6] text-white"}`}
                    >
                      {followingProfileId === profile.id
                        ? "Saving..."
                        : isFollowing
                          ? "Following"
                          : "Follow"}
                    </button>
                    )}
                  </div>
                );
              })}
            </div>
          )
        ) : error ? (
          <p role="alert" className="py-16 text-center text-red-400">{error}</p>
        ) : postResults.length === 0 ? (
          <div className="py-20 text-center">
            <p className="text-lg font-semibold">No posts found</p>
            <p className="mt-2 text-sm text-gray-500">Try searching for something else.</p>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-1">
            {postResults.map((post) => (
              <button
                key={post.id}
                type="button"
                aria-label={post.caption || "View post"}
                onClick={() => router.push(`/comment?postId=${post.id}`)}
                className="aspect-square overflow-hidden bg-[#121212]"
              >
                <img
                  src={post.image_url}
                  alt={post.caption || "Instagram post"}
                  className="h-full w-full object-cover transition hover:opacity-80"
                />
              </button>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

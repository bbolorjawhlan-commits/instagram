"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Send } from "lucide-react";
import { supabaseClient } from "@/lib/supabase/client";
import { formatDistanceToNowStrict } from "date-fns";

function CommentsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const postId = searchParams.get("postId");
  const supabase = useMemo(() => supabaseClient(), []);
  const [comment, setComment] = useState("");
  const [comments, setComments] = useState([]);
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!postId) {
      setLoading(false);
      setError("This post could not be found.");
      return;
    }
   

    let active = true;

    async function loadComments() {
      setLoading(true);
      setError("");

      const [commentsResult, postResult] = await Promise.all([
        supabase
          .from("comments")
          .select("*")
          .eq("postId", postId)
          .order("created_at", { ascending: false }),
        supabase
          .from("posts")
          .select("id, image_url, caption, created_at")
          .eq("id", postId)
          .maybeSingle(),
      ]);

      if (!active) return;

   if (commentsResult.error) {
  setError("Comments could not be loaded. Please try again.");
  console.error(commentsResult.error);
} else {
  setComments(commentsResult.data ?? []);
}

      if (!postResult.error) setPost(postResult.data ?? null);
      setLoading(false);
    }

    loadComments();
    return () => {
      active = false;
    };
  }, [postId, supabase]);

  async function addComment(event) {
    event.preventDefault();
    const content = comment.trim();
    if (!postId || !content || submitting) return;

    setSubmitting(true);
    setError("");

    const { error: insertError } = await supabase.from("comments").insert({
      postId,
      content,
    });

    if (insertError) {
      setError(insertError.message || "Could not add your comment.");
      setSubmitting(false);
      return;
    }

    setComment("");
    const { data } = await supabase
      .from("comments")
      .select("*")
      .eq("postId", postId)
      .order("created_at", { ascending: false });
    setComments(data ?? []);
    setSubmitting(false);
  }

  return (
    <main className="min-h-screen bg-black text-white">
      <header className="sticky top-0 z-20 flex h-14 items-center border-b border-[#262626] bg-black px-4">
        <button
          type="button"
          aria-label="Go back"
          onClick={() => router.push("/")}
          className="flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-[#1a1a1a]"
        >
          <ArrowLeft className="h-6 w-6" />
        </button>
        <h1 className="ml-3 text-base font-semibold">Comments</h1>
      </header>

      <div className="mx-auto w-full max-w-[470px] px-4 pb-24">
        {post?.image_url && (
          <div className="flex gap-3 border-b border-[#262626] py-4">
            <div className="h-9 w-9 shrink-0 rounded-full bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-600 p-[2px]">
              <div className="flex h-full w-full items-center justify-center rounded-full bg-black text-xs font-bold">U</div>
            </div>
            <div className="min-w-0 text-sm">
              <p><span className="mr-2 font-semibold">User</span>{post.caption}</p>
            </div>
          </div>
        )}

        {loading ? (
          <p className="py-10 text-center text-sm text-gray-500">Loading comments...</p>
        ) : error ? (
          <p role="alert" className="py-10 text-center text-sm text-red-400">{error}</p>
        ) : comments.length === 0 ? (
          <div className="py-20 text-center">
            <p className="text-lg font-semibold">No comments yet.</p>
            <p className="mt-1 text-sm text-gray-500">Start the conversation.</p>
          </div>
        ) : (
          <div className="divide-y divide-[#262626]">
            {comments.map((item) => (
              <div key={item.id} className="flex items-start gap-3 py-4">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#262626] text-xs font-semibold">U</div>
                <div className="min-w-0 flex-1">
                  <p className="break-words text-sm leading-snug">
                    <span className="mr-2 font-semibold">User</span>
                    {item.content}
                  </p>
                  {item.created_at && (
                    <p className="mt-1 text-xs text-gray-500">
                      {formatDistanceToNowStrict(new Date(item.created_at), { addSuffix: true })}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <form
        onSubmit={addComment}
        className="fixed bottom-0 left-0 z-20 w-full border-t border-[#262626] bg-black px-4 py-3"
      >
        <div className="mx-auto flex max-w-[470px] items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#262626] text-xs font-semibold">U</div>
          <input
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            placeholder="Add a comment..."
            className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-gray-500"
          />
          <button
            type="submit"
            disabled={!comment.trim() || submitting || !postId}
            aria-label="Post comment"
            className="p-1 text-[#0095f6] disabled:text-[#3d4f5b]"
          >
            <Send className="h-5 w-5" />
          </button>
        </div>
      </form>
    </main>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-black" />}>
      <CommentsPage />
    </Suspense>
  );
}
'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabaseClient } from '@/lib/supabase/client'

import { Heart, MessageCircle, Send, Bookmark, Search, X } from 'lucide-react'

export default function Home() {
  const [posts, setPosts] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [likedPostIds, setLikedPostIds] = useState(() => new Set())

  const router = useRouter()
  const supabase = useMemo(() => supabaseClient(), [])
  useEffect(() => {
    try {
      const savedLikes = JSON.parse(localStorage.getItem('instagram-liked-posts') || '[]')
      if (Array.isArray(savedLikes)) setLikedPostIds(new Set(savedLikes))
    } catch (error) {
      console.error('Could not load saved likes:', error)
    }
  }, [])

  const toggleLike = (postId) => {
    setLikedPostIds((current) => {
      const next = new Set(current)
      if (next.has(postId)) next.delete(postId)
      else next.add(postId)

      localStorage.setItem('instagram-liked-posts', JSON.stringify([...next]))
      return next
    })
  }

  const filteredPosts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    if (!query) return posts

    return posts.filter((post) =>
      (post.caption || '').toLowerCase().includes(query)
    )
  }, [posts, searchQuery])
  useEffect(() => {
    let active = true

    const fetchPosts = async () => {
      try {
        const { data, error } = await supabase
          .from('posts')
          .select('*')
          .order('created_at', { ascending: false })

        if (error) throw error
        if (active) setPosts(data ?? [])
      } catch (error) {
        console.error('Could not load posts:', error)
        if (active) setLoadError('Posts could not be loaded. Please try again later.')
      } finally {
        if (active) setLoading(false)
      }
    }

    fetchPosts()

    return () => {
      active = false
    }
  }, [supabase])
  const redicrectCommentPage = (postId) => {
    router.push(`/comment?postId=${postId}`);
  }

  return (
    <main className="min-h-screen bg-black text-white">
      <aside className="fixed left-0 top-0 hidden h-screen w-[245px] flex-col border-r border-[#262626] bg-black px-6 py-8 md:flex">
   
        <div
          onClick={() => router.push('/')}
          className="mb-10 cursor-pointer px-2"
        >
          <div className="flex items-center gap-3">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="white"
              strokeWidth="1.8"
              className="h-8 w-8"
            >
              <rect x="3" y="3" width="18" height="18" rx="5" />
              <circle cx="12" cy="12" r="4" />
              <circle cx="17.5" cy="6.5" r="1" fill="white" />
            </svg>

            <span className="text-2xl font-bold tracking-tight">
              Instagram
            </span>
          </div>
        </div>

        <nav className="flex flex-col gap-3">
          <button
            onClick={() => router.push('/')}
            className="flex items-center gap-4 rounded-lg p-3 text-left font-semibold transition hover:bg-[#1a1a1a]"
          >
            <span className="text-xl">⌂</span>
            Home
          </button>

          <button
            onClick={() => router.push('/search')}
            className="flex items-center gap-4 rounded-lg p-3 text-left transition hover:bg-[#1a1a1a]"
          >
            <Search className="h-5 w-5" />
            Search
          </button>

          <button
            onClick={() => router.push('/create-post')}
            className="flex items-center gap-4 rounded-lg p-3 text-left transition hover:bg-[#1a1a1a]"
          >
            <span className="text-xl">＋</span>
            Create
          </button>

          <button
            onClick={() => router.push('/profile')}
            className="flex items-center gap-4 rounded-lg p-3 text-left transition hover:bg-[#1a1a1a]"
          >
            <span className="text-xl">♙</span>
            Profile
          </button>
        </nav>
      </aside>

      <header className="sticky top-0 z-50 flex items-center justify-between border-b border-[#262626] bg-black px-5 py-4 md:hidden">
        <h1 className="text-2xl font-bold">Instagram</h1>

        <div className="flex items-center gap-4">
          <button
            type="button"
            aria-label="Search posts"
            onClick={() => router.push('/search')}
            className="text-white"
          >
            <Search className="h-6 w-6" />
          </button>
          <button
            onClick={() => router.push('/create-post')}
            className="text-sm font-semibold text-[#0095f6]"
          >
            Create
          </button>
        </div>
      </header>

     
      <section className="flex justify-center px-4 py-8 md:ml-[245px]">
        <div className="w-full max-w-[470px]">
          <div className="mb-6">
            <label htmlFor="post-search" className="sr-only">
              Search posts
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-500" />
              <input
                id="post-search"
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search posts"
                className="h-11 w-full rounded-lg border border-[#262626] bg-[#121212] pl-10 pr-10 text-sm text-white outline-none placeholder:text-gray-500 focus:border-gray-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              )}
            </div>
          </div>

          {loading && (
            <p className="py-10 text-center text-gray-400">Loading posts...</p>
          )}

          {!loading && loadError && (
            <p role="alert" className="py-10 text-center text-red-400">
              {loadError}
            </p>
          )}

          {!loading && !loadError && posts.length === 0 && (
            <div className="py-24 text-center">
              <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full border-2 border-white text-3xl">
                +
              </div>

              <h2 className="text-xl font-semibold">Share your first photo</h2>

              <p className="mt-2 text-sm text-gray-500">
                Your posts will appear here.
              </p>

              <button
                onClick={() => router.push('/create-post')}
                className="mt-5 text-sm font-semibold text-[#0095f6]"
              >
                Create post
              </button>
            </div>
          )}


          {!loading && !loadError && posts.length > 0 && filteredPosts.length === 0 && (
            <div className="py-16 text-center">
              <p className="text-lg font-semibold">No posts found</p>
              <p className="mt-2 text-sm text-gray-500">
                Try searching for something else.
              </p>
            </div>
          )}


          {!loadError && filteredPosts.map((post) => {
            const isLiked = likedPostIds.has(post.id)
            const storedLikeCount = Number(post.likes_count ?? post.like_count ?? 0)
            const likeCount =
              Math.max(0, Number.isFinite(storedLikeCount) ? storedLikeCount : 0) +
              Number(isLiked)

            return (
              <article
                key={post.id}
                className="mb-8 border-b border-[#262626] pb-5"
              >
              <div className="mb-3 flex items-center gap-3 px-1">
                <div className="h-9 w-9 rounded-full bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-600 p-[2px]">
                  <div className="flex h-full w-full items-center justify-center rounded-full bg-black">
                    <span className="text-sm font-bold">U</span>
                  </div>
                </div>
                <span className="text-sm font-semibold">User</span>
              </div>

              <img
                src={post.image_url}
                alt={post.caption || 'Instagram post'}
                className="max-h-[600px] w-full rounded-sm bg-[#121212] object-contain"
              />

              <div className="px-1 pt-3">
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      aria-label={isLiked ? 'Unlike post' : 'Like post'}
                      aria-pressed={isLiked}
                      onClick={() => toggleLike(post.id)}
                      className={`transition ${isLiked ? 'text-red-500' : 'text-white hover:text-gray-400'}`}
                    >
                      <Heart
                        className="h-6 w-6"
                        fill={isLiked ? 'currentColor' : 'none'}
                      />
                    </button>
                    <button
                      aria-label="View comments"
                      onClick={() => redicrectCommentPage(post.id)}
                      className="transition hover:text-gray-400"
                    >
                      <MessageCircle className="h-6 w-6" />
                    </button>
                    <button aria-label="Share post" className="transition hover:text-gray-400">
                      <Send className="h-6 w-6" />
                    </button>
                  </div>
                  <button aria-label="Save post" className="transition hover:text-gray-400">
                    <Bookmark className="h-6 w-6" />
                  </button>
                </div>

                <p className="mb-1 text-sm font-semibold">
                  {likeCount} {likeCount === 1 ? 'like' : 'likes'}
                </p>
                <p className="break-words text-sm">
                  <span className="mr-2 font-semibold">User</span>
                  {post.caption}
                </p>
                <button
                  onClick={() => redicrectCommentPage(post.id)}
                  className="mt-2 text-sm text-gray-500"
                >
                  View comments
                </button>
              </div>
              </article>
            )
          })}
        </div>
      </section>
    </main>
  )
}
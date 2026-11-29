'use client'
 
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { supabaseClient } from '@/lib/supabase/client'




 
const Signup = () => {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
 
  const handleSignup = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
 
    try {
      const supabase = supabaseClient()
      const { error: signupError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
      })

      if (signupError) {
        setError(signupError.message)
        return
      }

      router.push('/login')
    } catch (signupError) {
      console.error('Could not create account:', signupError)
      setError(signupError.message || 'Could not create account. Try again.')
    } finally {
      setLoading(false)
    }
  }
 
  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 p-6">
      <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h1 className="mb-6 text-2xl font-semibold text-zinc-900">Signup</h1>
 
        <form onSubmit={handleSignup} className="space-y-4">
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-900 outline-none transition focus:border-zinc-400 focus:bg-white"
          />
 
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-900 outline-none transition focus:border-zinc-400 focus:bg-white"
          />
 
          {error ? <p className="text-sm text-red-600">{error}</p> : null}
 
          <Button type="submit" disabled={loading} className="w-full">
            {loading ? 'Creating account...' : 'Signup'}
          </Button>
 
          <Button type="button" onClick={() => router.push('/login')} variant="outline" className="w-full">
            Already have an account? Login
          </Button>
        </form>
      </div>
    </div>
  )
}
 
export default Signup
 
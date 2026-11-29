"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabaseClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const supabase = useMemo(() => supabaseClient(), []);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const { error: loginError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (loginError) {
        setError(loginError.message);
        return;
      }

      router.push("/");
    } catch (loginError) {
      console.error("Could not log in:", loginError);
      setError(loginError.message || "Could not log in. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#fafafa] px-4">
      <div className="w-full max-w-[350px]">
        <form
          onSubmit={handleLogin}
          className="border border-gray-200 bg-white px-10 py-10 text-center"
        >
          <h1 className="mb-8 bg-gradient-to-r from-purple-600 via-pink-500 to-orange-400 bg-clip-text text-4xl font-bold tracking-tight text-transparent">
            Instagram
          </h1>

          <div className="space-y-3">
            <Input
              type="email"
              placeholder="Email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              className="h-11 rounded-sm border-gray-300 bg-[#fafafa] text-xs focus-visible:ring-1"
            />
            <Input
              type="password"
              placeholder="Password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              className="h-11 rounded-sm border-gray-300 bg-[#fafafa] text-xs focus-visible:ring-1"
            />
            {error && (
              <p role="alert" className="text-left text-sm text-red-600">
                {error}
              </p>
            )}
            <Button
              type="submit"
              disabled={loading}
              className="mt-2 h-9 w-full rounded-lg bg-[#0095f6] font-semibold text-white hover:bg-[#1877f2]"
            >
              {loading ? "Logging in..." : "Log in"}
            </Button>
          </div>
        </form>

        <div className="mt-3 border border-gray-200 bg-white py-5 text-center">
          <p className="text-sm text-gray-700">
            Don&apos;t have an account?{" "}
            <button
              type="button"
              onClick={() => router.push("/sign-up")}
              className="font-semibold text-[#0095f6]"
            >
              Sign up
            </button>
          </p>
        </div>
      </div>
    </main>
  );
}

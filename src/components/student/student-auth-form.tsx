"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/lib/i18n/config";
import type { getMessages } from "@/lib/i18n/messages";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type Messages = ReturnType<typeof getMessages>;
type AuthMode = "login" | "register" | "recover" | "reset";

export function StudentAuthForm({
  locale,
  messages,
  mode,
  configured,
}: {
  locale: Locale;
  messages: Messages;
  mode: AuthMode;
  configured: boolean;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const studentMessages = messages.student;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setNotice("");
    if (mode === "reset" && password !== confirmPassword) {
      setErrorMessage(studentMessages.passwordMismatch);
      return;
    }

    setIsSubmitting(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const callbackUrl = new URL(
        `/${locale}/auth/callback`,
        window.location.origin,
      );
      callbackUrl.searchParams.set(
        "next",
        `/${locale}/${mode === "recover" ? "reset-password" : "dashboard"}`,
      );

      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          setErrorMessage(studentMessages.authError);
          return;
        }
        router.replace(`/${locale}/dashboard`);
        router.refresh();
        return;
      }

      if (mode === "register") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: fullName.trim(),
              preferred_locale: locale,
            },
            emailRedirectTo: callbackUrl.toString(),
          },
        });
        if (error) {
          setErrorMessage(studentMessages.authError);
          return;
        }
        if (data.session) {
          router.replace(`/${locale}/dashboard`);
          router.refresh();
        } else {
          setNotice(studentMessages.verifyEmail);
        }
        return;
      }

      if (mode === "recover") {
        const { error } = await supabase.auth.resetPasswordForEmail(
          email.trim(),
          { redirectTo: callbackUrl.toString() },
        );
        if (error) {
          setErrorMessage(studentMessages.authError);
          return;
        }
        setNotice(studentMessages.resetSent);
        return;
      }

      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setErrorMessage(studentMessages.authError);
        return;
      }
      setNotice(studentMessages.passwordUpdated);
      router.replace(`/${locale}/dashboard`);
      router.refresh();
    } catch {
      setErrorMessage(studentMessages.authError);
    } finally {
      setIsSubmitting(false);
    }
  }

  if (!configured) {
    return (
      <p className="border-border bg-surface-raised text-muted mt-6 rounded-xl border p-4 text-sm leading-6">
        {studentMessages.supabaseRequired}
      </p>
    );
  }

  return (
    <>
      <form className="mt-6 space-y-4" onSubmit={submit}>
        {mode === "register" ? (
          <label className="block space-y-1.5 text-sm font-semibold">
            {studentMessages.fullName}
            <input
              autoComplete="name"
              className="border-border bg-background text-foreground focus-visible:outline-accent min-h-11 w-full rounded-xl border px-3 outline-offset-2 focus-visible:outline-2"
              maxLength={120}
              onChange={(event) => setFullName(event.target.value)}
              required
              value={fullName}
            />
          </label>
        ) : null}
        {mode !== "reset" ? (
          <label className="block space-y-1.5 text-sm font-semibold">
            {studentMessages.email}
            <input
              autoComplete="email"
              className="border-border bg-background text-foreground focus-visible:outline-accent min-h-11 w-full rounded-xl border px-3 outline-offset-2 focus-visible:outline-2"
              onChange={(event) => setEmail(event.target.value)}
              required
              type="email"
              value={email}
            />
          </label>
        ) : null}
        {mode === "login" || mode === "register" || mode === "reset" ? (
          <label className="block space-y-1.5 text-sm font-semibold">
            {studentMessages.password}
            <input
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              className="border-border bg-background text-foreground focus-visible:outline-accent min-h-11 w-full rounded-xl border px-3 outline-offset-2 focus-visible:outline-2"
              minLength={8}
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
          </label>
        ) : null}
        {mode === "reset" ? (
          <label className="block space-y-1.5 text-sm font-semibold">
            {studentMessages.confirmPassword}
            <input
              autoComplete="new-password"
              className="border-border bg-background text-foreground focus-visible:outline-accent min-h-11 w-full rounded-xl border px-3 outline-offset-2 focus-visible:outline-2"
              minLength={8}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
              type="password"
              value={confirmPassword}
            />
          </label>
        ) : null}
        {errorMessage ? (
          <p className="text-error text-sm" role="alert">
            {errorMessage}
          </p>
        ) : null}
        {notice ? (
          <p className="text-success text-sm" role="status">
            {notice}
          </p>
        ) : null}
        <Button className="w-full" disabled={isSubmitting} type="submit">
          {mode === "login"
            ? studentMessages.signInAction
            : mode === "register"
              ? studentMessages.signUpAction
              : mode === "recover"
                ? studentMessages.sendResetLink
                : studentMessages.updatePassword}
        </Button>
      </form>
      <nav className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {mode === "login" ? (
          <>
            <Link
              className="text-accent underline-offset-4 hover:underline"
              href={`/${locale}/register`}
            >
              {studentMessages.signUp}
            </Link>
            <Link
              className="text-muted underline-offset-4 hover:underline"
              href={`/${locale}/forgot-password`}
            >
              {studentMessages.forgotPassword}
            </Link>
          </>
        ) : mode === "register" ? (
          <Link
            className="text-accent underline-offset-4 hover:underline"
            href={`/${locale}/login`}
          >
            {studentMessages.signIn}
          </Link>
        ) : mode === "recover" ? (
          <Link
            className="text-accent underline-offset-4 hover:underline"
            href={`/${locale}/login`}
          >
            {studentMessages.signIn}
          </Link>
        ) : null}
      </nav>
    </>
  );
}

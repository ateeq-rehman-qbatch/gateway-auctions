"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Mail } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/auth-context";
import { AuthShell } from "@/features/auth/auth-shell";
import { FormField, PasswordField } from "@/features/auth/form-field";
import { ApiError } from "@/lib/api";

const schema = z.object({
  email: z.string().min(1, "Email is required").email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});
type Values = z.infer<typeof schema>;

function LoginForm() {
  const { login } = useAuth();
  const router = useRouter();
  const next = useSearchParams().get("next");
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  async function onSubmit(values: Values) {
    try {
      const user = await login(values.email, values.password);
      toast.success(`Welcome back, ${user.full_name}!`);
      router.push(next && next.startsWith("/") ? next : "/");
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        setError("root", { message: "Incorrect email or password." });
      } else {
        setError("root", { message: "We couldn't reach the server. Please try again." });
      }
    }
  }

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold">Log in</h1>
        <p className="text-muted-foreground">Welcome back. Enter your details to continue.</p>
      </div>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        {errors.root && <Alert variant="error">{errors.root.message}</Alert>}
        <FormField label="Email" type="email" autoComplete="email" leading={<Mail />} error={errors.email} {...register("email")} />
        <PasswordField label="Password" autoComplete="current-password" error={errors.password} {...register("password")} />
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
          Log in
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          New here?{" "}
          <Link href="/register" className="font-semibold text-primary-strong hover:underline">
            Create an account
          </Link>
        </p>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return (
    <AuthShell headline="Welcome back to the saleroom.">
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}

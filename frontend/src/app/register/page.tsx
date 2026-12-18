"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Gavel, Mail, Store } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { RadioCard } from "@/components/ui/radio";
import { useAuth } from "@/features/auth/auth-context";
import { AuthShell } from "@/features/auth/auth-shell";
import { FormField, PasswordField } from "@/features/auth/form-field";
import { ApiError } from "@/lib/api";

const schema = z
  .object({
    role: z.enum(["seller", "buyer"], { error: "Choose how you want to use Gateway" }),
    full_name: z.string().trim().min(1, "Your name is required"),
    email: z.string().min(1, "Email is required").email("Enter a valid email address"),
    password: z.string().min(8, "Use at least 8 characters"),
    company_name: z.string().trim().optional(),
  })
  .refine((v) => v.role !== "seller" || !!v.company_name, {
    path: ["company_name"],
    message: "Company name is required for sellers",
  });
type Values = z.infer<typeof schema>;

const roles = [
  { value: "seller", title: "I want to sell", desc: "List lots and run timed auctions.", Icon: Store },
  { value: "buyer", title: "I want to bid", desc: "Browse lots and bid live.", Icon: Gavel },
] as const;

export default function RegisterPage() {
  const { register: signUp } = useAuth();
  const router = useRouter();
  const {
    register,
    control,
    handleSubmit,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { company_name: "" } });
  const role = watch("role");

  async function onSubmit(values: Values) {
    try {
      const user = await signUp({
        ...values,
        company_name: values.role === "seller" ? values.company_name : "",
      });
      toast.success("Account created. Welcome to Gateway Auctions!");
      router.push(user.role === "seller" ? "/sell/lots" : "/auctions");
    } catch (e) {
      if (e instanceof ApiError && e.status === 400) {
        const fields = e.fieldErrors;
        let matched = false;
        for (const [name, message] of Object.entries(fields)) {
          if (name in schema.shape) {
            setError(name as keyof Values, { message });
            matched = true;
          }
        }
        if (!matched) toast.error("Please check the form and try again.");
      } else {
        toast.error("Something went wrong. Please try again.");
      }
    }
  }

  return (
    <AuthShell headline="Bid on parts. Or sell yours.">
      <div className="space-y-8">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold">Create your account</h1>
          <p className="text-muted-foreground">Pick how you will use Gateway Auctions.</p>
        </div>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
          <Controller
            control={control}
            name="role"
            render={({ field }) => (
              <fieldset className="space-y-2">
                <legend className="sr-only">Account type</legend>
                <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Account type">
                  {roles.map(({ value, title, desc, Icon }) => (
                    <RadioCard
                      key={value}
                      name={field.name}
                      value={value}
                      title={title}
                      description={desc}
                      icon={<Icon />}
                      checked={field.value === value}
                      onChange={() => field.onChange(value)}
                      onBlur={field.onBlur}
                    />
                  ))}
                </div>
                <FieldError message={errors.role?.message} />
              </fieldset>
            )}
          />

          <div className="space-y-5">
            <FormField label="Full name" autoComplete="name" error={errors.full_name} {...register("full_name")} />
            {role === "seller" && (
              <FormField
                label="Company name"
                hint="Shown as the vendor on your lots."
                autoComplete="organization"
                error={errors.company_name}
                {...register("company_name")}
              />
            )}
            <FormField label="Email" type="email" autoComplete="email" leading={<Mail />} error={errors.email} {...register("email")} />
            <PasswordField
              label="Password"
              autoComplete="new-password"
              hint="At least 8 characters, not too common."
              error={errors.password}
              {...register("password")}
            />
          </div>

          <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
            Create account
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            Already registered?{" "}
            <Link href="/login" className="font-semibold text-primary-strong hover:underline">
              Log in
            </Link>
          </p>
        </form>
      </div>
    </AuthShell>
  );
}

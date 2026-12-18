export type Role = "seller" | "buyer";

export type User = {
  id: number;
  email: string;
  full_name: string;
  role: Role;
  phone: string;
  company_name: string;
  created_at: string;
};

export type AuthResponse = { user: User; access: string; refresh: string };

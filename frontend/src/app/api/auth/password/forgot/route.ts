import { forwardFields } from "@/lib/auth/auth-service";

export const POST = forwardFields("/auth/password/forgot", ["email"]);

import { forwardFields } from "@/lib/auth/auth-service";

export const POST = forwardFields("/auth/verify-email/resend", ["email"]);

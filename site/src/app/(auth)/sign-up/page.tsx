import { AuthForm } from "@/components/shell/auth-form";
import { oauthFlags } from "@/server/auth";

export const metadata = {
  title: "Sign up",
};

export default function SignUpPage() {
  return <AuthForm mode="sign-up" oauth={oauthFlags()} />;
}

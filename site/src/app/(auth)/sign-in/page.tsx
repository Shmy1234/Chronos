import { AuthForm } from "@/components/shell/auth-form";
import { oauthFlags } from "@/server/auth";

export const metadata = {
  title: "Sign in",
};

export default function SignInPage() {
  return <AuthForm mode="sign-in" oauth={oauthFlags()} />;
}

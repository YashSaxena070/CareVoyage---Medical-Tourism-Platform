import { Account } from "@/features/account/account";
import { privateTitle } from "@/lib/server/private-page";

export const generateMetadata = privateTitle((d) => d.workspace.account.title);

export default function Page() {
  return <Account />;
}

"use client";

import { ConfirmButton } from "@/components/form/action-form";
import { Button } from "@/components/ui/button";
import { PageHead } from "@/components/workspace/page";
import { Empty, Loaded } from "@/components/workspace/state";
import { PackageCard, PackageDialog } from "@/features/profiles/packages";
import { useApi } from "@/hooks/use-api";
import { api } from "@/lib/api";
import type { PackageView } from "@/types/api";

const PATH = "/hospital/packages";

export function HospitalPackages() {
  const query = useApi<PackageView[]>(PATH);
  return (
    <>
      <PageHead title="Packages" text="Price ranges that patients see when they compare hospitals. A quotation for one patient is written in the case.">
        <PackageDialog path={PATH} trigger={<Button>Add a package</Button>} />
      </PageHead>
      <Loaded query={query}>
        {(packages) =>
          packages.length === 0 ? (
            <Empty title="No packages yet" text="Hospitals with a price range appear in the cost comparison." />
          ) : (
            <div className="space-y-5">
              {packages.map((p) => (
                <PackageCard key={p.id} p={p}>
                  <PackageDialog path={PATH} value={p} trigger={<Button variant="outline">Change</Button>} />
                  <ConfirmButton
                    trigger={<Button variant="ghost">Remove</Button>}
                    title={`Remove ${p.packageName}?`}
                    text="Patients no longer see it. Quotations that were already sent stay valid."
                    confirm="Remove"
                    danger
                    onConfirm={() => api.delete(`${PATH}/${p.id}`)}
                    done="The package was removed"
                  />
                </PackageCard>
              ))}
            </div>
          )
        }
      </Loaded>
    </>
  );
}

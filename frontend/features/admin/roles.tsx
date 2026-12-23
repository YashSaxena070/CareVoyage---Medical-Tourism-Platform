"use client";

import { CheckIcon, MinusIcon } from "lucide-react";
import { FormDialog } from "@/components/form/action-form";
import { ChecksField } from "@/components/form/choices";
import { Button } from "@/components/ui/button";
import { Notice, PageHead } from "@/components/workspace/page";
import { Loaded, PageSkeleton } from "@/components/workspace/state";
import { useApi } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { ROLE_NAMES } from "@/lib/roles";
import type { PermissionView, RoleCode, RoleMatrix, RoleView } from "@/types/api";
import { permissionsSchema } from "@/validations/admin";

const ORDER: RoleCode[] = ["SUPER_ADMIN", "AGENCY_COORDINATOR", "HOSPITAL_ADMIN", "DOCTOR", "TRAVEL_PARTNER", "PATIENT"];
function ChangeDialog({ role, permissions }: { role: RoleView; permissions: PermissionView[] }) {
  return (
    <FormDialog
      wide
      trigger={
        <Button variant="outline" size="sm" aria-label={`Change the permissions of the role ${ROLE_NAMES[role.code]}`}>
          Change
        </Button>
      }
      title={`Permissions: ${ROLE_NAMES[role.code]}`}
      text="The change applies to everybody with this role, from the next click on. Access to a single patient still depends on the case and on the consent."
      schema={permissionsSchema}
      values={{ permissions: role.permissions }}
      onSubmit={(v) => api.put<RoleMatrix>(`/admin/roles/${role.code}/permissions`, v)}
      submit="Save the permissions"
      done="The permissions were saved"
    >
      {({ control }) => (
        <ChecksField
          control={control}
          name="permissions"
          label="People with this role can"
          options={permissions.filter((p) => role.available.includes(p.code)).map((p) => ({ value: p.code, label: p.description }))}
        />
      )}
    </FormDialog>
  );
}

export function Roles() {
  const query = useApi<RoleMatrix>("/admin/roles");
  return (
    <>
      <PageHead title="Permissions" text="What each role can do. The server checks every request against this table." />
      <Loaded query={query} skeleton={<PageSkeleton />}>
        {({ roles, permissions }) => {
          const sorted = ORDER.map((code) => roles.find((r) => r.code === code)).filter((r) => r !== undefined);
          return (
            <>
              <Notice className="mb-6">
                You can switch a permission off and on again. A dash marks one that is off. An empty field is never possible: only doctors do clinical work, and travel partners never see medical records.
              </Notice>
              <div className="relative overflow-x-auto rounded-xl border border-line bg-white">
                <table className="w-full min-w-225 text-sm">
                  <thead>
                    <tr className="border-b border-line bg-mist align-top">
                      <th scope="col" className="px-4 py-4 text-start font-medium text-slate sm:ps-6">
                        Permission
                      </th>
                      {sorted.map((r) => (
                        <th key={r.code} scope="col" className="w-32 px-2 py-4 text-center font-semibold text-navy-950">
                          <span className="block leading-5">{ROLE_NAMES[r.code]}</span>
                          <span className="mt-0.5 mb-2.5 block font-normal text-slate">{r.mfaRequired ? "Second step" : "Password only"}</span>
                          {r.available.length > 1 && <ChangeDialog role={r} permissions={permissions} />}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {permissions.map((p) => (
                      <tr key={p.code}>
                        <th scope="row" className="px-4 py-3 text-start font-normal text-navy-900 sm:ps-6">
                          {p.description}
                        </th>
                        {sorted.map((r) => (
                          <td key={r.code} className="px-2 py-3 text-center">
                            {r.permissions.includes(p.code) ? (
                              <>
                                <CheckIcon className="mx-auto size-4 text-teal-700" aria-hidden="true" />
                                <span className="sr-only">Yes</span>
                              </>
                            ) : r.available.includes(p.code) ? (
                              <>
                                <MinusIcon className="mx-auto size-4 text-slate" aria-hidden="true" />
                                <span className="sr-only">Switched off</span>
                              </>
                            ) : (
                              <span className="sr-only">Not possible</span>
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          );
        }}
      </Loaded>
    </>
  );
}

"use client";

import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAlert } from "@/components/alerts";
import { PlusIcon } from "@/components/icons";
import { Button, Card, ConfirmDialog, KebabMenu, PageHeader, RefreshButton, SearchBox, TABLE } from "@/components/ui";
import { type GroupRow, deleteGroup, listGroups } from "@/features/groups";
import { GroupDialog } from "@/features/groups/components/GroupDialog";
import { GroupFormDialog } from "@/features/groups/components/GroupFormDialog";

/** The realm's Keycloak groups (GET /groups/list). A group holds client roles; its members inherit them. */
export default function GroupsPage() {
  const realm = decodeURIComponent(useParams<{ realm: string }>().realm);
  const alert = useAlert();
  const [search, setSearch] = useState("");
  const [groups, setGroups] = useState<GroupRow[] | null>(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [managing, setManaging] = useState<GroupRow | null>(null);
  const [renaming, setRenaming] = useState<GroupRow | null>(null);
  const [toDelete, setToDelete] = useState<GroupRow | null>(null);

  const load = useCallback(() => {
    listGroups(realm, search.trim() || undefined)
      .then((list) => {
        setGroups(list);
        setError("");
      })
      .catch((e) => setError((e as Error).message));
  }, [realm, search]);

  useEffect(load, [load]);

  async function remove(g: GroupRow) {
    setToDelete(null);
    try {
      await deleteGroup(realm, g.id);
      alert("success", `Group ${g.name} deleted`);
      load();
    } catch (e) {
      alert("error", `Could not delete group: ${(e as Error).message}`);
    }
  }

  return (
    <>
      <PageHeader
        title="Groups"
        subtitle="A group holds the roles of onboarded applications. Everyone in it holds those roles."
        actions={
          <Button onClick={() => setCreating(true)}>
            <PlusIcon /> Create group
          </Button>
        }
      />

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <SearchBox placeholder="Search groups" onSearch={setSearch} />
          <RefreshButton onClick={load} />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse">
            <thead>
              <tr className={TABLE.head}>
                <th className={TABLE.th}>Name</th>
                <th className={TABLE.th}>Path</th>
                <th className={`${TABLE.th} text-right`}>Action</th>
              </tr>
            </thead>
            <tbody>
              {error ? (
                <tr>
                  <td colSpan={3} className="px-4 py-10 text-center text-sm text-danger">
                    {error}
                  </td>
                </tr>
              ) : !groups ? (
                <tr>
                  <td colSpan={3} className="px-4 py-10 text-center text-sm text-muted">
                    Loading…
                  </td>
                </tr>
              ) : groups.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-4 py-10 text-center text-sm text-muted">
                    {search ? "No groups match." : "There are no groups yet."}
                  </td>
                </tr>
              ) : (
                groups.map((g) => (
                  <tr key={g.id} className={TABLE.row}>
                    <td className={TABLE.td} style={{ paddingLeft: `${1 + g.depth * 1.5}rem` }}>
                      <button type="button" className={TABLE.link} onClick={() => setManaging(g)}>
                        {g.name}
                      </button>
                    </td>
                    <td className={`${TABLE.td} break-all text-muted`}>{g.path}</td>
                    <td className="px-4 py-2 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="brandOutline" className="h-8 px-3 text-[13px]" onClick={() => setManaging(g)}>
                          Manage
                        </Button>
                        <KebabMenu
                          items={[
                            { label: "Rename", onClick: () => setRenaming(g) },
                            { label: "Delete", onClick: () => setToDelete(g), danger: true },
                          ]}
                        />
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {creating && (
        <GroupFormDialog
          realm={realm}
          groups={groups ?? []}
          onClose={() => setCreating(false)}
          onSaved={() => {
            setCreating(false);
            load();
          }}
        />
      )}
      {renaming && (
        <GroupFormDialog
          realm={realm}
          group={renaming}
          groups={[]}
          onClose={() => setRenaming(null)}
          onSaved={() => {
            setRenaming(null);
            load();
          }}
        />
      )}
      {managing && <GroupDialog realm={realm} group={managing} onClose={() => setManaging(null)} />}
      {toDelete && (
        <ConfirmDialog
          title={`Delete ${toDelete.name}?`}
          message="Its members lose the roles this group gave them, and its sub-groups are deleted too."
          onConfirm={() => remove(toDelete)}
          onCancel={() => setToDelete(null)}
        />
      )}
    </>
  );
}

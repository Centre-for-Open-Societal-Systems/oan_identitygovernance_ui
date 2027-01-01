"use client";

import { useCallback, useEffect, useState } from "react";
import { useAlert } from "@/components/alerts";
import { Button, SelectChevron, TABLE } from "@/components/ui";
import type { User } from "@/features/users";
import { addGroupMember, listGroups, listUserGroups, removeGroupMember } from "../api";
import type { Group, GroupRow } from "../types";
import { Modal } from "./Modal";

/**
 * The groups a user is in (GET /users/{id}/groups). Putting them in another group gives them that group's roles;
 * taking them out removes what only that group gave them.
 */
export function UserGroupsDialog({ realm, user, onClose, onChanged }: { realm: string; user: User; onClose: () => void; onChanged?: () => void }) {
  const alert = useAlert();
  const [mine, setMine] = useState<Group[] | null>(null);
  const [all, setAll] = useState<GroupRow[]>([]);
  const [error, setError] = useState("");
  const [groupId, setGroupId] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    listUserGroups(realm, user.id)
      .then(setMine)
      .catch((e) => setError((e as Error).message));
  }, [realm, user.id]);

  useEffect(load, [load]);

  useEffect(() => {
    let cancelled = false;
    listGroups(realm)
      .then((list) => !cancelled && setAll(list))
      .catch((e) => !cancelled && alert("error", (e as Error).message));
    return () => {
      cancelled = true;
    };
  }, [realm, alert]);

  const mineIds = new Set((mine ?? []).map((g) => g.id));
  const options = all.filter((g) => !mineIds.has(g.id));

  async function change(fn: () => Promise<void>, done: string) {
    setBusy(true);
    try {
      await fn();
      alert("success", done);
      setGroupId("");
      load();
      onChanged?.();
    } catch (e) {
      alert("error", (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={`Groups of ${user.username}`} onClose={onClose} busy={busy}>
      {error ? (
        <p className="py-6 text-center text-sm text-danger">{error}</p>
      ) : !mine ? (
        <span className="block h-4 w-2/3 animate-pulse rounded bg-slate-200" />
      ) : mine.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted">This user is not in any group.</p>
      ) : (
        <div className="overflow-hidden rounded-lg border border-line">
          <table className="w-full border-collapse">
            <tbody>
              {mine.map((g) => (
                <tr key={g.id} className="border-b border-line-soft last:border-b-0">
                  <td className={`${TABLE.td} break-all font-semibold text-brand-green`}>{g.path}</td>
                  <td className="px-4 py-2 text-right">
                    <Button variant="outline" className="h-8 px-3 text-[13px]" disabled={busy} onClick={() => change(() => removeGroupMember(realm, g.id, user.id), `Removed from ${g.name}`)}>
                      Remove
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="rounded-lg border border-line p-4">
        <p className="mb-3 text-sm font-semibold text-ink">Add to a group</p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <select className="kc-input appearance-none pr-9" value={groupId} disabled={options.length === 0} onChange={(e) => setGroupId(e.target.value)}>
              <option value="">{options.length ? "Select a group" : "No more groups"}</option>
              {options.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.path}
                </option>
              ))}
            </select>
            <SelectChevron />
          </div>
          <Button disabled={busy || !groupId} onClick={() => change(() => addGroupMember(realm, groupId, user.id), "Added. The user now holds the group's roles.")}>
            Add
          </Button>
        </div>
      </div>
    </Modal>
  );
}

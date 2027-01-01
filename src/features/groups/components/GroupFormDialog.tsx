"use client";

import { useState } from "react";
import { useAlert } from "@/components/alerts";
import { Button, FormRow, SelectChevron } from "@/components/ui";
import { createGroup, renameGroup } from "../api";
import type { GroupRow } from "../types";
import { Modal } from "./Modal";

/** Creates a group (POST /groups/create), optionally under another one, or renames one (POST /groups/{id}/update). */
export function GroupFormDialog({
  realm,
  group,
  groups,
  onClose,
  onSaved,
}: {
  realm: string;
  /** The group to rename; leave out to create one. */
  group?: GroupRow;
  /** Groups a new one can be created under. */
  groups: GroupRow[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const alert = useAlert();
  const [name, setName] = useState(group?.name ?? "");
  const [parentId, setParentId] = useState("");
  const [busy, setBusy] = useState(false);
  const trimmed = name.trim();

  async function save() {
    setBusy(true);
    try {
      if (group) await renameGroup(realm, group.id, trimmed);
      else await createGroup(realm, trimmed, parentId || undefined);
      alert("success", group ? "Group renamed" : "Group created");
      onSaved();
    } catch (e) {
      alert("error", `Could not ${group ? "rename" : "create"} group: ${(e as Error).message}`);
      setBusy(false);
    }
  }

  return (
    <Modal
      title={group ? "Rename group" : "Create group"}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={save} disabled={busy || !trimmed || trimmed === group?.name}>
            {busy ? "Saving..." : "Save"}
          </Button>
        </>
      }
    >
      <FormRow label="Name" required>
        <input className="kc-input" value={name} autoFocus onChange={(e) => setName(e.target.value)} />
      </FormRow>
      {!group && (
        <FormRow label="Parent group" help="Leave empty for a top-level group. Members of a sub-group also inherit the roles of its parents.">
          <div className="relative">
            <select className="kc-input appearance-none pr-9" value={parentId} onChange={(e) => setParentId(e.target.value)}>
              <option value="">None (top level)</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.path}
                </option>
              ))}
            </select>
            <SelectChevron />
          </div>
        </FormRow>
      )}
    </Modal>
  );
}

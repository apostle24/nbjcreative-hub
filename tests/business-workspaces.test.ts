import { describe, expect, it } from "vitest";
import {
  chooseActiveBusinessWorkspace,
  type BusinessWorkspaceOption
} from "../lib/business/workspaces";

const workspaces: BusinessWorkspaceOption[] = [
  {
    id: "workspace-owner",
    business_name: "Owned business",
    owner_id: "user-1",
    role: "owner"
  },
  {
    id: "workspace-member",
    business_name: "Joined business",
    owner_id: "user-2",
    role: "manager",
    joined_at: "2026-12-01T10:00:00.000Z"
  }
];

describe("chooseActiveBusinessWorkspace", () => {
  it("returns the requested accessible workspace instead of silently choosing the first", () => {
    expect(chooseActiveBusinessWorkspace(workspaces, "workspace-member")?.id)
      .toBe("workspace-member");
  });

  it("falls back to the first accessible workspace when the saved selection is stale", () => {
    expect(chooseActiveBusinessWorkspace(workspaces, "not-a-member")?.id)
      .toBe("workspace-owner");
  });

  it("returns null when the account has no accessible workspace", () => {
    expect(chooseActiveBusinessWorkspace([])).toBeNull();
  });
});

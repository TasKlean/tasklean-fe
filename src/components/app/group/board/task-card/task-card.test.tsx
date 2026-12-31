// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/(app)/app/groups/[uid]/actions/actions", () => ({
  deleteTaskAction: vi.fn(),
  archiveTaskAction: vi.fn(),
  claimTaskAction: vi.fn(),
}));

import { TaskCard } from "@/components/app/group/board/task-card/task-card";
import type { Task } from "@/lib/tasks/tasks/tasks.types";

const SIGNED = "https://bucket.test/task-photo/p1?X-Amz-Signature=abc";
const NOW = new Date("2026-03-14T09:00:00Z");

function card(task: Task) {
  return render(
    <TaskCard
      task={task}
      category={undefined}
      href="/app/groups/g1?task=t1"
      editHref="/app/groups/g1?task=t1&edit=1"
      groupUid="g1"
      canEdit={false}
      canClaim={false}
      canNudge={false}
      canArchive={false}
      now={NOW}
      timeZone="Europe/Ljubljana"
      groupZone="Europe/Ljubljana"
    />,
  );
}

describe("TaskCard", () => {
  it("reads the picture straight from the bucket where the board signed one", () => {
    const { container } = card({ uid: "t1", name: "Mop", photoUid: "p1", photoSignedUrl: SIGNED });

    expect(container.querySelector("img")).toHaveAttribute("src", SIGNED);
  });

  it("falls back to our own route for a picture the board would not sign", () => {
    const { container } = card({ uid: "t1", name: "Mop", photoUid: "p1" });

    expect(container.querySelector("img")).toHaveAttribute("src", "/api/image/p1");
  });

  it("defers a picture, since a board of twenty cards shows about six", () => {
    const { container } = card({ uid: "t1", name: "Mop", photoUid: "p1", photoSignedUrl: SIGNED });

    expect(container.querySelector("img")).toHaveAttribute("loading", "lazy");
  });

  it("names the picture, so one that will not load says what is missing", () => {
    card({ uid: "t1", name: "Mop", photoUid: "p1", photoSignedUrl: SIGNED });

    expect(screen.getByRole("img", { name: "Photo of Mop" })).toBeDefined();
  });

  it("tries our own route where a signed URL has stopped serving", () => {
    const { container } = card({
      uid: "t1",
      name: "Mop",
      photoUid: "p1",
      photoSignedUrl: SIGNED,
    });

    const shown = container.querySelector("img") as HTMLImageElement;
    fireEvent.error(shown);

    expect(container.querySelector("img")).toHaveAttribute("src", "/api/image/p1");
  });

  it("leaves a picture broken and named where our route will not serve it either", () => {
    const { container } = card({ uid: "t1", name: "Mop", photoUid: "p1" });

    fireEvent.error(container.querySelector("img") as HTMLImageElement);

    expect(container.querySelector("img")).toHaveAttribute("src", "/api/image/p1");
    expect(screen.getByRole("img", { name: "Photo of Mop" })).toBeDefined();
  });

  it("draws no picture at all for a task nobody photographed", () => {
    const { container } = card({ uid: "t1", name: "Mop" });

    expect(container.querySelector("img")).toBeNull();
  });
});

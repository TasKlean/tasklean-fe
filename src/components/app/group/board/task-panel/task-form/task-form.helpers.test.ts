import { describe, expect, it, vi } from "vitest";
import { attachPhoto } from "@/components/app/group/board/task-panel/task-form/task-form.helpers";

describe("attachPhoto", () => {
  it("sends the staged bytes and posts the uid they came back as", async () => {
    const data = new FormData();
    data.set("photoUid", "old-1");

    const sent = await attachPhoto(data, true, async () => "up-9", "old-1");

    expect(sent).toBe(true);
    expect(data.get("photoUid")).toBe("up-9");
  });

  it("stops the save where the upload failed, rather than clearing the picture", async () => {
    const data = new FormData();
    data.set("photoUid", "old-1");

    const sent = await attachPhoto(data, true, async () => null, "old-1");

    expect(sent).toBe(false);
    expect(data.get("photoUid")).toBeNull();
  });

  it("reposts the picture the task already holds", async () => {
    const data = new FormData();
    const send = vi.fn();

    const sent = await attachPhoto(data, false, send, "old-1");

    expect(sent).toBe(true);
    expect(send).not.toHaveBeenCalled();
    expect(data.get("photoUid")).toBe("old-1");
  });

  it("posts no uid at all where the picture was taken away", async () => {
    const data = new FormData();
    data.set("photoUid", "old-1");

    const sent = await attachPhoto(data, false, async () => null, null);

    expect(sent).toBe(true);
    expect(data.get("photoUid")).toBeNull();
  });
});

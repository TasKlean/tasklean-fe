// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ImageCropper } from "@/components/common/image-picker/image-cropper";

const SIDE = 200;

function show() {
  const onUse = vi.fn();
  const onCancel = vi.fn();
  const view = render(
    <ImageCropper
      src="blob:picked"
      label="the group picture"
      shape="square"
      onUse={onUse}
      onCancel={onCancel}
    />,
  );

  return { onUse, onCancel, view };
}

function picture(container: HTMLElement): HTMLImageElement {
  const found = container.querySelector("img");
  if (!found) throw new Error("no picture");
  return found;
}

function window_(container: HTMLElement): HTMLElement {
  const found = picture(container).parentElement;
  if (!found) throw new Error("no window");
  return found;
}

function load(container: HTMLElement, width: number, height: number) {
  const image = picture(container);
  Object.defineProperty(image, "naturalWidth", { value: width, configurable: true });
  Object.defineProperty(image, "naturalHeight", { value: height, configurable: true });
  window_(container).getBoundingClientRect = () => ({ width: SIDE, height: SIDE }) as DOMRect;

  fireEvent.load(image);
}

function slider(): HTMLInputElement {
  return screen.getByRole("slider", { name: /Zoom/ }) as HTMLInputElement;
}

async function use() {
  await userEvent.click(screen.getByRole("button", { name: "Use this part" }));
}

describe("ImageCropper", () => {
  it("hands back the middle square of a picture nobody moved", async () => {
    const { onUse, view } = show();
    load(view.container, 400, 200);

    await use();

    expect(onUse).toHaveBeenCalledWith({ sx: 100, sy: 0, size: 200 });
  });

  it("takes a square further along once the picture is dragged", async () => {
    const { onUse, view } = show();
    load(view.container, 400, 200);

    const box = window_(view.container);
    fireEvent.pointerDown(box, { pointerId: 1, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(box, { pointerId: 1, clientX: 30, clientY: 0 });
    fireEvent.pointerUp(box, { pointerId: 1 });
    await use();

    expect(onUse).toHaveBeenCalledWith({ sx: 70, sy: 0, size: 200 });
  });

  it("stops the picture at its own edge, so the frame shows what will be saved", async () => {
    const { onUse, view } = show();
    load(view.container, 400, 200);

    const box = window_(view.container);
    fireEvent.pointerDown(box, { pointerId: 1, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(box, { pointerId: 1, clientX: 900, clientY: 0 });
    await use();

    expect(picture(view.container).style.left).toBe("0px");
    expect(onUse).toHaveBeenCalledWith({ sx: 0, sy: 0, size: 200 });
  });

  it("moves the picture by the arrow keys as well", async () => {
    const { onUse, view } = show();
    load(view.container, 400, 200);

    fireEvent.keyDown(window_(view.container), { key: "ArrowRight" });
    await use();

    expect(onUse).toHaveBeenCalledWith({ sx: 92, sy: 0, size: 200 });
  });

  it("takes a smaller square as the slider zooms in", async () => {
    const { onUse, view } = show();
    load(view.container, 400, 200);

    fireEvent.change(slider(), { target: { value: "2" } });
    await use();

    expect(onUse).toHaveBeenCalledWith({ sx: 150, sy: 50, size: 100 });
  });

  it("starts its slider at the zoom that covers the window", () => {
    const { view } = show();
    load(view.container, 400, 200);

    expect(slider().value).toBe("1");
  });

  it("reads the zoom back on its own slider", () => {
    const { view } = show();
    load(view.container, 400, 200);

    fireEvent.change(slider(), { target: { value: "2" } });

    expect(slider().value).toBe("2");
  });

  it("moves its slider when the picture is zoomed some other way", () => {
    const { view } = show();
    load(view.container, 400, 200);

    fireEvent.wheel(window_(view.container), { deltaY: -100 });

    expect(slider().value).toBe("1.12");
  });

  it("stops zooming before the picture turns to mush", async () => {
    const { onUse, view } = show();
    load(view.container, 400, 200);

    const box = window_(view.container);
    for (let turn = 0; turn < 30; turn += 1) fireEvent.wheel(box, { deltaY: -100 });
    await use();

    expect(onUse).toHaveBeenCalledWith({ sx: 175, sy: 75, size: 50 });
  });

  it("hands back no square where the picture never loaded", async () => {
    const { onUse } = show();

    await use();

    expect(onUse).toHaveBeenCalledWith(undefined);
  });

  it("reports nothing at all when it is cancelled", async () => {
    const { onUse, onCancel, view } = show();
    load(view.container, 400, 200);

    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onCancel).toHaveBeenCalled();
    expect(onUse).not.toHaveBeenCalled();
  });

  it("offers the square as a press, so a keyboard reaches what it drags", () => {
    const { view } = show();

    expect(window_(view.container).tagName).toBe("BUTTON");
    expect(
      screen.getByRole("button", {
        name: "Move the group picture. Use the arrow keys, or drag it.",
      }),
    ).toBeDefined();
  });

  it("names the square, the zoom and the presses as one group", () => {
    show();

    expect(screen.getByRole("group", { name: "Frame the group picture" })).toBeDefined();
  });
});

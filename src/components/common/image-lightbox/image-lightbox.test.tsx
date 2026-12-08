// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { ImageLightbox } from "@/components/common/image-lightbox/image-lightbox";

const SRC = "/api/image/up-1";
const SIGNED = "https://bucket.test/task-photo/up-1?X-Amz-Signature=abc";

function lightbox(src = SRC, fallback?: string) {
  return render(
    <ImageLightbox src={src} fallback={fallback} label="the photo proof">
      <span>Thumbnail</span>
    </ImageLightbox>,
  );
}

async function press(name: string) {
  await userEvent.click(screen.getByRole("button", { name }));
}

function picture(container: HTMLElement): HTMLImageElement | null {
  return container.querySelector("img");
}

describe("ImageLightbox", () => {
  it("names the press after the picture it opens", () => {
    lightbox();

    expect(screen.getByRole("button", { name: "Open the photo proof" })).toBeDefined();
  });

  it("asks for no bytes until the picture is opened", () => {
    const { container } = lightbox();

    expect(picture(container)).toBeNull();
  });

  it("opens the picture the press names", async () => {
    lightbox();
    await press("Open the photo proof");

    expect(screen.getByRole("img", { name: "the photo proof" })).toHaveAttribute("src", SRC);
  });

  it("shuts on the close press", async () => {
    const { container } = lightbox();
    await press("Open the photo proof");
    await press("Close");

    expect(picture(container)).toBeNull();
  });

  it("shuts on a press beside the picture", async () => {
    const { container } = lightbox();
    await press("Open the photo proof");

    const surround = container.querySelector("dialog > div");
    await userEvent.click(surround as HTMLElement);

    expect(picture(container)).toBeNull();
  });

  it("stays open on a press on the picture itself", async () => {
    lightbox();
    await press("Open the photo proof");
    await userEvent.click(screen.getByRole("img", { name: "the photo proof" }));

    expect(screen.getByRole("img", { name: "the photo proof" })).toBeDefined();
  });

  it("tries our own route where a signed URL would not load", async () => {
    lightbox(SIGNED, SRC);
    await press("Open the photo proof");

    const shown = screen.getByRole("img", { name: "the photo proof" });
    expect(shown).toHaveAttribute("src", SIGNED);

    fireEvent.error(shown);

    expect(screen.getByRole("img", { name: "the photo proof" })).toHaveAttribute("src", SRC);
  });

  it("keeps the picture it was given where there is nowhere else to try", async () => {
    lightbox(SIGNED);
    await press("Open the photo proof");

    fireEvent.error(screen.getByRole("img", { name: "the photo proof" }));

    expect(screen.getByRole("img", { name: "the photo proof" })).toHaveAttribute("src", SIGNED);
  });
});

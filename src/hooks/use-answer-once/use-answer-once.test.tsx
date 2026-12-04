// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { useAnswerOnce } from "@/hooks/use-answer-once/use-answer-once";

type Answer = { done: string | null };

const INITIAL: Answer = { done: null };

function Host({ answer, report }: Readonly<{ answer: Answer; report: (answer: Answer) => void }>) {
  const [typed, setTyped] = useState("");

  useAnswerOnce(answer, INITIAL, report);

  return (
    <button type="button" onClick={() => setTyped(`${typed}x`)}>
      Type {typed}
    </button>
  );
}

describe("useAnswerOnce", () => {
  it("says nothing about the state an action started in", () => {
    const report = vi.fn();

    render(<Host answer={INITIAL} report={report} />);

    expect(report).not.toHaveBeenCalled();
  });

  it("reports an answer once, whatever else re-renders after it", async () => {
    const report = vi.fn();
    const answer: Answer = { done: "Round recorded" };

    render(<Host answer={answer} report={report} />);
    screen.getByRole("button").click();
    screen.getByRole("button").click();

    expect(report).toHaveBeenCalledTimes(1);
    expect(report).toHaveBeenCalledWith(answer);
  });

  it("reports the next answer, the state being new again", () => {
    const report = vi.fn();
    const { rerender } = render(<Host answer={{ done: "First" }} report={report} />);

    rerender(<Host answer={{ done: "Second" }} report={report} />);

    expect(report).toHaveBeenCalledTimes(2);
  });
});

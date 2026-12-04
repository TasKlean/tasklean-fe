import * as z from "zod/mini";
import { describe, expect, it } from "vitest";
import {
  codeRule,
  colorRule,
  emailRule,
  labelNameRule,
  optionalCategoryRule,
  optionalIconRule,
  optionalTwoFactorCodeRule,
  passwordRule,
  firstNameRule,
  lastNameRule,
  twoFactorCodeError,
} from "@/lib/validation/rules/rules";

function check(rule: Parameters<typeof z.safeParse>[0], value: unknown): string | null {
  const result = z.safeParse(rule, value);
  return result.success ? null : (result.error.issues[0]?.message ?? null);
}

describe("emailRule", () => {
  it.each([
    "a@b.test",
    "first.last@example.com",
    "user+tag@example.co.uk",
    "UPPER@Example.COM",
    "  spaced@example.com  ",
  ])("accepts %j", (value) => {
    expect(check(emailRule, value)).toBeNull();
  });

  it.each(["", "   ", undefined, 5])("asks for an address for %j", (value) => {
    expect(check(emailRule, value)).toBe("Enter your email address.");
  });

  it.each([
    "not-an-email",
    "missing@domain",
    "@example.com",
    "user@",
    "two@@example.com",
    "spaces in@example.com",
    "user@example.c",
    "user@example..com",
    "user@.example.com",
  ])("rejects %j", (value) => {
    expect(check(emailRule, value)).toBe("Enter a valid email address.");
  });

  it("rejects an address longer than an address can be", () => {
    const value = `${"a".repeat(250)}@example.com`;

    expect(check(emailRule, value)).toBe("Enter a valid email address.");
  });
});

describe("codeRule", () => {
  it.each(["123456", "000000", "  842910  "])("accepts %j", (value) => {
    expect(check(codeRule, value)).toBeNull();
  });

  it.each(["", "   ", undefined])("asks for the code for %j", (value) => {
    expect(check(codeRule, value)).toBe("Enter the 6-digit code.");
  });

  it.each(["12345", "1234567", "12345a", "abcdef", "-12345"])("rejects %j", (value) => {
    expect(check(codeRule, value)).toBe("Enter all 6 digits.");
  });
});

describe("passwordRule", () => {
  it.each(["Chores12!", "Ab1!cdef", "Correct-Horse-Battery-Staple-2026"])("accepts %j", (value) => {
    expect(check(passwordRule, value)).toBeNull();
  });

  it.each([
    ["", "Choose a password."],
    ["Ab1!cde", "Use at least 8 characters."],
    [`Ab1!${"x".repeat(61)}`, "Use no more than 64 characters."],
    ["tasks12!", "Add an uppercase letter."],
    ["CHORES12!", "Add a lowercase letter."],
    ["TasksAb!", "Add a number."],
    ["Tasks123", "Add a special character."],
    ["Password1!", "This password is too easy to guess. Try something less common."],
  ])("reports %j as %s", (value, message) => {
    expect(check(passwordRule, value)).toBe(message);
  });

  it("reports only the first unmet rule", () => {
    expect(check(passwordRule, "tasksaaa")).toBe("Add an uppercase letter.");
  });

  it("does not trim, so a trailing space counts as a character", () => {
    expect(check(passwordRule, "Tasks1! ")).toBeNull();
  });
});

describe("firstNameRule", () => {
  it("accepts one word and trims it", () => {
    expect(check(firstNameRule("missing"), "  Maja  ")).toBeNull();
  });

  it("rejects an internal space", () => {
    expect(check(firstNameRule("missing"), "Mary Jane")).toBe("Use one word, without spaces.");
  });

  it("uses the given message when absent", () => {
    expect(check(firstNameRule("Enter your first name."), "  ")).toBe("Enter your first name.");
  });

  it("refuses more than the backend's column holds", () => {
    expect(check(firstNameRule("missing"), "a".repeat(101))).toBe("Use 100 characters or fewer.");
  });
});

describe("lastNameRule", () => {
  it("accepts a surname with a space in it", () => {
    expect(check(lastNameRule("missing"), "  van Dijk  ")).toBeNull();
  });

  it("refuses more than the backend's column holds", () => {
    expect(check(lastNameRule("missing"), "a".repeat(101))).toBe("Use 100 characters or fewer.");
  });
});

describe("optionalTwoFactorCodeRule", () => {
  it.each(["123456", "aaaa-1111", "AAAA 1111", "", "   ", undefined])("accepts %j", (value) => {
    expect(check(optionalTwoFactorCodeRule, value)).toBeNull();
  });

  it.each(["12345", "abc", "aaaa-111", "aaaa-11111"])("rejects %j", (value) => {
    expect(check(optionalTwoFactorCodeRule, value)).toBe(
      "Enter the 6 digits from your app, or a recovery code.",
    );
  });

  it("normalises a recovery code the way the backend matches it", () => {
    const result = z.safeParse(optionalTwoFactorCodeRule, " aaaa-1111 ");

    expect(result.success && result.data).toBe("AAAA1111");
  });
});

describe("twoFactorCodeError", () => {
  it.each(["123456", "aaaa-1111"])("passes %j", (value) => {
    expect(twoFactorCodeError(value)).toBeUndefined();
  });

  it("asks for the code the optional rule lets through empty", () => {
    expect(twoFactorCodeError("")).toBe("Enter your code.");
  });

  it("reports the shape a half-typed code does not have", () => {
    expect(twoFactorCodeError("123")).toBe("Enter the 6 digits from your app, or a recovery code.");
  });
});

describe("labelNameRule", () => {
  it("collapses a run of whitespace, the way the backend normalises a name", () => {
    const result = z.safeParse(labelNameRule("missing"), "  Deep   clean  ");

    expect(result.success && result.data).toBe("Deep clean");
  });

  it("leaves the case alone, which is what the household reads back", () => {
    const result = z.safeParse(labelNameRule("missing"), "Deep Clean");

    expect(result.success && result.data).toBe("Deep Clean");
  });

  it.each(["", "   ", undefined])("asks for a name for %j", (value) => {
    expect(check(labelNameRule("Enter a name for the tag."), value)).toBe(
      "Enter a name for the tag.",
    );
  });

  it("caps the name before collapsing it, which is the order the backend runs", () => {
    const raw = `${"a".repeat(50)}  ${"a".repeat(49)}`;

    expect(check(labelNameRule("missing"), raw)).toBe("Use 100 characters or fewer.");
  });
});

describe("colorRule", () => {
  it("lower-cases a colour, so two labels given the same swatch match", () => {
    const result = z.safeParse(colorRule, "  #43AA8B  ");

    expect(result.success && result.data).toBe("#43aa8b");
  });

  it.each(["", "   ", "43aa8b", "#43aa8", "#43aa8bb", "teal", undefined])("refuses %j", (value) => {
    expect(check(colorRule, value)).toBe("Pick a colour.");
  });
});

describe("optionalIconRule", () => {
  it.each(["", "   ", undefined])("treats %j as no icon at all", (value) => {
    const result = z.safeParse(optionalIconRule, value);

    expect(result.success && result.data).toBeUndefined();
  });

  it("refuses more than the backend's column holds", () => {
    expect(check(optionalIconRule, "a".repeat(51))).toBe("Pick an icon from the set.");
  });
});

describe("optionalCategoryRule", () => {
  it("reads nothing at all as no category, which is how one is cleared", () => {
    const result = z.safeParse(optionalCategoryRule, "");

    expect(result.success && result.data).toBeUndefined();
  });

  it("refuses a value too long to be a uid", () => {
    expect(check(optionalCategoryRule, "c".repeat(65))).toBe("Pick a category from the list.");
  });
});

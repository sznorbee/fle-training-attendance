import { describe, expect, it } from "vitest";
import { accountStatus, invitationText, relativeDay, signedUpAt } from "./account-status";

const never = { firstSeenAt: null, unverifiedSeenAt: null };
const at = (iso: string) => new Date(iso);

describe("accountStatus", () => {
  it("is active once the app has seen the person with a confirmed address", () => {
    expect(accountStatus({ ...never, firstSeenAt: at("2026-11-20T10:00:00Z") }, undefined)).toBe("active");
    expect(accountStatus(never, { emailVerified: true, createdAt: null })).toBe("active");
  });

  it("is unconfirmed when an account exists but the address is not confirmed", () => {
    expect(accountStatus(never, { emailVerified: false, createdAt: at("2026-11-29T08:00:00Z") })).toBe("unconfirmed");
    expect(accountStatus({ ...never, unverifiedSeenAt: at("2026-11-29T08:00:00Z") }, undefined)).toBe("unconfirmed");
  });

  it("is not signed up when nothing is known, with or without the sign-in service", () => {
    expect(accountStatus(never, null)).toBe("not_signed_up");
    expect(accountStatus(never, undefined)).toBe("not_signed_up");
  });

  it("prefers the sign-in service for the sign-up date", () => {
    const seen = { firstSeenAt: at("2026-11-23T10:00:00Z"), unverifiedSeenAt: null };
    expect(signedUpAt(seen, { emailVerified: true, createdAt: at("2026-11-22T09:00:00Z") })).toEqual(at("2026-11-22T09:00:00Z"));
    expect(signedUpAt(seen, undefined)).toEqual(at("2026-11-23T10:00:00Z"));
    expect(signedUpAt(never, null)).toBeNull();
  });
});

describe("relativeDay", () => {
  const now = at("2026-12-01T15:00:00Z");
  it("speaks in days for the last month, then gives the date", () => {
    expect(relativeDay(at("2026-12-01T06:00:00Z"), now)).toBe("Today");
    expect(relativeDay(at("2026-11-30T22:00:00Z"), now)).toBe("Yesterday"); // 23:00 in Luxembourg
    expect(relativeDay(at("2026-11-28T12:00:00Z"), now)).toBe("3 days ago");
    expect(relativeDay(at("2026-10-01T12:00:00Z"), now)).toBe("1 Oct 2026");
  });
});

describe("invitationText", () => {
  const person = { name: "Lena Klein", email: "lena@example.com", roleText: "a CEL coach", canDo: "You can record attendance." };
  it("invites someone who has not signed up", () => {
    const text = invitationText(person, "https://app.example", "not_signed_up");
    expect(text).toContain("Hi Lena! I have added you as a CEL coach");
    expect(text).toContain("use this e-mail address: lena@example.com");
    expect(text).toContain("https://app.example");
  });
  it("reminds someone to confirm their address", () => {
    expect(invitationText({ ...person, name: null }, "https://app.example", "unconfirmed")).toContain("Hi! Your account");
  });
});

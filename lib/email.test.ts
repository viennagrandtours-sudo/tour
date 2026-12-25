import { afterEach, describe, expect, it, vi } from "vitest";
import { emailConfigured, sendEmail } from "./email";

const mail = { to: "guest@example.com", subject: "Hi", text: "Body", html: "<p>Body</p>", replyTo: "owner@example.com" };

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function configure() {
  vi.stubEnv("EMAIL_API_KEY", "re_test");
  vi.stubEnv("EMAIL_FROM", "Vienna Grand Tours <bookings@viennagrandtours.com>");
}

describe("sendEmail", () => {
  it("does nothing when Resend is not configured", async () => {
    vi.stubEnv("EMAIL_API_KEY", "");
    vi.stubEnv("EMAIL_FROM", "");
    vi.spyOn(console, "info").mockImplementation(() => {});
    expect(emailConfigured()).toBe(false);
    expect(await sendEmail(mail)).toEqual({ sent: false, reason: "not_configured" });
  });

  it("sends text and HTML through Resend", async () => {
    configure();
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: "r1" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await sendEmail(mail)).toEqual({ sent: true, id: "r1" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(JSON.parse(init.body)).toMatchObject({ to: ["guest@example.com"], html: "<p>Body</p>", reply_to: "owner@example.com" });
  });

  it("reports a failed send instead of throwing", async () => {
    configure();
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    expect(await sendEmail(mail)).toEqual({ sent: false, reason: "network" });
  });
});

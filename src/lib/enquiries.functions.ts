import { createServerFn } from "@tanstack/react-start";

import { enquirySchema } from "./enquiry-schema";

type MockEnquiry = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  interest: string | null;
  message: string | null;
  college: string | null;
  quiz_answers: Record<string, string> | null;
  created_at: string;
};

// MOCKED — in-memory fallback when Supabase is not configured (data lost on container sleep)
const mockEnquiries: MockEnquiry[] = [];

// Stores one "Talk to an advisor" enquiry and emails the project's owner about it.
export const submitAdvisorEnquiry = createServerFn({ method: "POST" })
  .inputValidator((input) => enquirySchema.parse(input))
  .handler(async ({ data }) => {
    const id = crypto.randomUUID();
    const record = {
      id,
      name: data.name,
      phone: data.phone,
      email: data.email ?? null,
      interest: data.interest ?? null,
      message: data.message ?? null,
      college: data.college ?? null,
      quiz_answers: data.quizAnswers ?? null,
    };

    if (process.env["SUPABASE_URL"] && process.env["SUPABASE_SERVICE_ROLE_KEY"]) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error } = await supabaseAdmin.from("advisor_enquiries").insert(record);
      if (error) {
        console.error("advisor enquiry not stored:", error.message);
        return { ok: false as const };
      }
    } else {
      console.warn("[AI Studio] Supabase not configured — storing advisor enquiry in memory");
      mockEnquiries.push({ ...record, created_at: new Date().toISOString() });
    }

    if (data.trap) return { ok: true as const }; // a bot: stored, not emailed

    const lovableApiKey = process.env["LOVABLE_API_KEY"];
    if (!lovableApiKey) {
      console.warn(
        "[AI Studio] LOVABLE_API_KEY not configured — skipping owner email notification",
      );
      return { ok: true as const };
    }

    const lines = [
      `Name: ${data.name}`,
      `Phone: ${data.phone}`,
      `Email: ${data.email ?? "not given"}`,
      `Interested in: ${data.interest ?? "not given"}`,
      `College viewed: ${data.college ?? "none"}`,
    ];
    if (data.quizAnswers) {
      lines.push("", "Quiz answers:");
      for (const [question, answer] of Object.entries(data.quizAnswers))
        lines.push(`- ${question} ${answer}`);
    }
    if (data.message) lines.push("", "Message:", data.message);

    const { notifyOwner } = await import("@lovable.dev/email-js");
    await notifyOwner(
      {
        subject: "New advisor enquiry",
        text: lines.join("\n"),
        ...(data.email ? { replyTo: data.email } : {}),
      },
      { apiKey: lovableApiKey, idempotencyKey: `advisor-enquiry-${id}` },
    );
    return { ok: true as const };
  });

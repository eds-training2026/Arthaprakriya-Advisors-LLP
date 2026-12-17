import { z } from "zod";

// Shared by the "Talk to an advisor" form (browser) and the server function that stores it.
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { message: `Please keep this under ${max} characters` })
    .optional()
    .transform((value) => (value ? value : undefined));

export const enquirySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, { message: "Please enter your name" })
    .max(100, { message: "Name must be under 100 characters" }),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9][0-9\s-]{6,18}$/, { message: "Please enter a valid phone number" }),
  email: z
    .string()
    .trim()
    .max(255, { message: "Email must be under 255 characters" })
    .refine((value) => value === "" || z.email().safeParse(value).success, {
      message: "Please enter a valid email address",
    })
    .optional()
    .transform((value) => (value ? value : undefined)),
  interest: optionalText(100),
  message: optionalText(1000),
  college: optionalText(150),
  quizAnswers: z.record(z.string().max(120), z.string().max(300)).optional(),
  // Hidden field a person leaves empty; bots tend to fill it.
  trap: z.string().max(200).optional(),
});

export type EnquiryInput = z.input<typeof enquirySchema>;

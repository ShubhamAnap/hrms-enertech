import { z } from "zod";

export const testFields = z.array(z.object({
  id: z.string().trim().min(1),
  label: z.string().trim().min(1),
  type: z.enum(["SHORT_TEXT", "LONG_TEXT", "MCQ", "CHECKBOX", "DROPDOWN", "DATE", "NUMBER", "EMAIL", "FILE", "IMAGE"]),
  required: z.boolean().default(false),
  options: z.array(z.string().trim().min(1)).default([]),
  correctAnswer: z.string().default(""),
})).min(1);

export type TestField = z.infer<typeof testFields>[number];

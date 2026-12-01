import { ApiError, str } from "@/lib/api";
import { testFields } from "@/lib/test-fields";

export function prepareQuestions(input: unknown) {
  if (!Array.isArray(input) || !input.length) throw new ApiError(400, "Add at least one question");
  return input.map((q, orderIndex) => {
    const question = str(q?.question).trim();
    if (!question) throw new ApiError(400, "Enter the text for each question");
    const type = q.type ?? "MCQ";
    let options = q.options ?? [];
    if (type === "FIELDS") {
      const parsed = testFields.safeParse(options);
      if (!parsed.success) throw new ApiError(400, "Each answer field needs a label and a supported type");
      const fields = parsed.data;
      if (new Set(fields.map((f) => f.id)).size !== fields.length) throw new ApiError(400, "Duplicate field identifier");
      for (const field of fields) {
        if (["MCQ", "DROPDOWN", "CHECKBOX"].includes(field.type)) {
          if (!field.options.length || new Set(field.options).size !== field.options.length) {
            throw new ApiError(400, `Enter distinct choices for ${field.label}`);
          }
          if (field.correctAnswer && !field.correctAnswer.split("\n").every((a) => field.options.includes(a.trim()))) {
            throw new ApiError(400, `Choose a listed answer for ${field.label}`);
          }
        } else {
          field.correctAnswer = "";
        }
      }
      options = fields;
    } else if (!["TEXT", "MCQ"].includes(type) || !Array.isArray(options) || !options.every((o) => typeof o === "string")) {
      throw new ApiError(400, "Invalid question type or choices");
    }
    const marks = Number(q.marks ?? 1);
    if (!Number.isSafeInteger(marks) || marks < 1) throw new ApiError(400, "Marks must be a positive whole number");
    return { question, orderIndex, type, optionsJson: JSON.stringify(options), correctOption: str(q.correctOption).trim(), marks };
  });
}

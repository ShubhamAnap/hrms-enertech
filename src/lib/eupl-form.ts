// Enertech HR OS — Structured EUPL/HR/FR/01 Candidate Information Form schema, CSV parser & bulk question parser

export type EuplAcademicRow = {
  level: string;
  course: string;
  specialization: string;
  yearOfPassing: string;
  boardUniversity: string;
  schoolCollege: string;
  percentage: string;
};

export type EuplExperienceRow = {
  organization: string;
  from: string;
  to: string;
  totalExp: string;
  currentCtc: string;
  designation: string;
  rolesResponsibilities: string;
  reasonForLeaving: string;
  employerContact: string;
};

export type EuplFamilyMember = {
  name: string;
  relationship: string;
  age: string;
  occupation: string;
  organization: string;
  dependent: string;
  contactNo: string;
};

export type EuplOfficeRound = {
  round: string;
  date: string;
  time: string;
  remark: string;
  presentn: string;
  confidence: string;
  commun: string;
  trust: string;
  attitude: string;
  tchKnw: string;
  ft4Eupl: string;
  consistency: string;
};

export type EuplFormData = {
  docNo: string;
  personal: {
    name: string;
    position: string;
    dateOfJoining: string;
    dob: string;
    age: string;
    contact1: string;
    tel1: string;
    contact2: string;
    tel2: string;
    email: string;
    permanentAddress: string;
    temporaryAddress: string;
    ownVehicle: "" | "Yes" | "No";
    drivingLicenseNo: string;
    bloodGroup: string;
    photoKey: string;
    salaryExpectations: string;
    salaryNegotiable: "" | "Negotiable" | "Not-negotiable";
  };
  academics: EuplAcademicRow[];
  experience: EuplExperienceRow[];
  family: {
    maritalStatus: "" | "Married" | "Unmarried";
    members: EuplFamilyMember[];
  };
  aboutYou: {
    strengths: string;
    weaknesses: string;
    hobbies: string;
    idealPerson: string;
    favouriteLeader: string;
    dream: string;
    favouriteMovie: string;
    favouriteColour: string;
    previousJobChallenges: string;
    previousJobSuccess: string;
    previousJobFailure: string;
    previousJobLikes: string;
    previousJobDislikes: string;
    motivation: string;
    whyHireYou: string;
    fiveYearPlan: string;
    vacancySource: string;
    signatureAndDate: string;
  };
  officeUse: EuplOfficeRound[];
};

const ACADEMIC_LEVELS = ["SSC", "HSC", "Graduation", "Diploma", "Post Graduation", "Other 1", "Other 2"];

export function emptyEuplFormData(prefill?: {
  name?: string;
  email?: string;
  phone?: string;
  dob?: string;
  address?: string;
  qualification?: string;
  experience?: string;
  currentCompany?: string;
  currentCtc?: string;
  expectedCtc?: string;
  position?: string;
}): EuplFormData {
  return {
    docNo: "EUPL/HR/FR/01 · Rev-02 · Date: 03/05/2024",
    personal: {
      name: prefill?.name || "",
      position: prefill?.position || "",
      dateOfJoining: "",
      dob: prefill?.dob || "",
      age: "",
      contact1: prefill?.phone || "",
      tel1: "",
      contact2: "",
      tel2: "",
      email: prefill?.email || "",
      permanentAddress: prefill?.address || "",
      temporaryAddress: "",
      ownVehicle: "",
      drivingLicenseNo: "",
      bloodGroup: "",
      photoKey: "",
      salaryExpectations: prefill?.expectedCtc || "",
      salaryNegotiable: "",
    },
    academics: ACADEMIC_LEVELS.map((level, i) => ({
      level,
      course: i === 2 && prefill?.qualification ? prefill.qualification : "",
      specialization: "",
      yearOfPassing: "",
      boardUniversity: "",
      schoolCollege: "",
      percentage: "",
    })),
    experience: [
      {
        organization: prefill?.currentCompany || "",
        from: "",
        to: "",
        totalExp: prefill?.experience || "",
        currentCtc: prefill?.currentCtc || "",
        designation: "",
        rolesResponsibilities: "",
        reasonForLeaving: "",
        employerContact: "",
      },
    ],
    family: {
      maritalStatus: "",
      members: [{ name: "", relationship: "", age: "", occupation: "", organization: "", dependent: "", contactNo: "" }],
    },
    aboutYou: {
      strengths: "",
      weaknesses: "",
      hobbies: "",
      idealPerson: "",
      favouriteLeader: "",
      dream: "",
      favouriteMovie: "",
      favouriteColour: "",
      previousJobChallenges: "",
      previousJobSuccess: "",
      previousJobFailure: "",
      previousJobLikes: "",
      previousJobDislikes: "",
      motivation: "",
      whyHireYou: "",
      fiveYearPlan: "",
      vacancySource: "",
      signatureAndDate: "",
    },
    officeUse: ["1.0", "2.0", "3.0", "4.0"].map((round) => ({
      round,
      date: "",
      time: "",
      remark: "",
      presentn: "",
      confidence: "",
      commun: "",
      trust: "",
      attitude: "",
      tchKnw: "",
      ft4Eupl: "",
      consistency: "",
    })),
  };
}

export function normalizeEuplFormData(raw: unknown): EuplFormData | null {
  if (!raw || typeof raw !== "object") return null;
  const src = raw as Partial<EuplFormData>;
  if (!src.personal && !src.academics && !src.family && !src.aboutYou) return null;
  const base = emptyEuplFormData();
  return {
    docNo: src.docNo || base.docNo,
    personal: { ...base.personal, ...(src.personal || {}) },
    academics:
      Array.isArray(src.academics) && src.academics.length > 0
        ? ACADEMIC_LEVELS.map((lvl, idx) => ({
            ...base.academics[idx],
            ...(src.academics!.find((a) => a.level?.toLowerCase() === lvl.toLowerCase()) || src.academics![idx] || {}),
            level: lvl,
          }))
        : base.academics,
    experience:
      Array.isArray(src.experience) && src.experience.length > 0
        ? src.experience.map((e) => ({
            organization: e.organization || "",
            from: e.from || "",
            to: e.to || "",
            totalExp: e.totalExp || "",
            currentCtc: e.currentCtc || "",
            designation: e.designation || "",
            rolesResponsibilities: e.rolesResponsibilities || "",
            reasonForLeaving: e.reasonForLeaving || "",
            employerContact: e.employerContact || "",
          }))
        : base.experience,
    family: {
      maritalStatus: src.family?.maritalStatus || "",
      members:
        Array.isArray(src.family?.members) && src.family!.members.length > 0
          ? src.family!.members.map((m) => ({
              name: m.name || "",
              relationship: m.relationship || "",
              age: m.age || "",
              occupation: m.occupation || "",
              organization: m.organization || "",
              dependent: m.dependent || "",
              contactNo: m.contactNo || "",
            }))
          : [],
    },
    aboutYou: { ...base.aboutYou, ...(src.aboutYou || {}) },
    officeUse:
      Array.isArray(src.officeUse) && src.officeUse.length > 0
        ? ["1.0", "2.0", "3.0", "4.0"].map((r, idx) => ({
            ...base.officeUse[idx],
            ...(src.officeUse![idx] || {}),
            round: r,
          }))
        : base.officeUse,
  };
}

export function computeOfficeRoundTotal(r: EuplOfficeRound): number {
  const keys: (keyof EuplOfficeRound)[] = [
    "presentn",
    "confidence",
    "commun",
    "trust",
    "attitude",
    "tchKnw",
    "ft4Eupl",
    "consistency",
  ];
  return keys.reduce((sum, k) => sum + (Number.parseFloat(String(r[k] || "0")) || 0), 0);
}

/** RFC-4180 CSV parser handling quotes, newlines inside quotes, and blank cells */
export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

const ABOUT_YOU_MAP: [RegExp, keyof EuplFormData["aboutYou"]][] = [
  [/^strengths/i, "strengths"],
  [/^weaknesses/i, "weaknesses"],
  [/^hobbies/i, "hobbies"],
  [/^ideal person/i, "idealPerson"],
  [/^favou?rite leader/i, "favouriteLeader"],
  [/^dream/i, "dream"],
  [/^favou?rite movie/i, "favouriteMovie"],
  [/^favou?rite colou?r/i, "favouriteColour"],
  [/challenges/i, "previousJobChallenges"],
  [/success\s*\/\s*accomplishments/i, "previousJobSuccess"],
  [/failure\s*\/\s*mistakes/i, "previousJobFailure"],
  [/like about your previous/i, "previousJobLikes"],
  [/dislike about your previous/i, "previousJobDislikes"],
  [/motivates you/i, "motivation"],
  [/why should we hire you/i, "whyHireYou"],
  [/next five years/i, "fiveYearPlan"],
  [/vacancy information received/i, "vacancySource"],
  [/signature/i, "signatureAndDate"],
];

/** Parses Enertech's EUPL/HR/FR/01 spreadsheet CSV output into structured EuplFormData */
export function parseEuplCsv(csvText: string): EuplFormData {
  const rows = parseCsvRows(csvText);
  const data = emptyEuplFormData();
  data.family.members = [];
  data.experience = [];

  type Section = "NONE" | "FAMILY" | "ABOUT" | "OFFICE" | "PERSONAL" | "ACADEMIC" | "EXPERIENCE";
  let section: Section = "NONE";

  const firstNonEmptyAfter = (cells: string[], startIdx: number, stopAtLabel?: RegExp): string => {
    const vals: string[] = [];
    for (let j = startIdx; j < cells.length; j++) {
      const c = cells[j];
      if (!c) continue;
      if (stopAtLabel && stopAtLabel.test(c)) break;
      vals.push(c);
    }
    return vals.join(" ").trim();
  };

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const col0 = r[0] || "";
    const joined = r.join(" ").trim();

    if (/^FAMILY DETAILS/i.test(col0)) {
      section = "FAMILY";
      const marriedIdx = r.findIndex((c) => /^married/i.test(c));
      const unmarriedIdx = r.findIndex((c) => /^umm?arried/i.test(c));
      const marriedVal = marriedIdx >= 0 ? r[marriedIdx + 1] || "" : "";
      const unmarriedVal = unmarriedIdx >= 0 ? r[unmarriedIdx + 1] || "" : "";
      if (marriedVal && !/no|false|0/i.test(marriedVal)) data.family.maritalStatus = "Married";
      else if (unmarriedVal && !/no|false|0/i.test(unmarriedVal)) data.family.maritalStatus = "Unmarried";
      continue;
    }
    if (/^ABOUT YOU/i.test(col0)) {
      section = "ABOUT";
      continue;
    }
    if (/FOR OFFICE USE ONLY/i.test(col0) || /CANDIDATE INFORMATION FORM/i.test(joined)) {
      section = "OFFICE";
      const docMatch = joined.match(/Document No\.?:?-?\s*([^]+)$/i);
      if (docMatch?.[1]) data.docNo = docMatch[1].trim();
      continue;
    }
    if (/^Name of the applicant/i.test(col0)) {
      section = "PERSONAL";
    }
    if (/^ACADEMIC DETAILS/i.test(col0)) {
      section = "ACADEMIC";
      continue;
    }
    if (/^PROFESSIONAL EXPERIENCE/i.test(col0)) {
      section = "EXPERIENCE";
      continue;
    }
    if (/^Salary Expectations/i.test(col0)) {
      section = "NONE";
      data.personal.salaryExpectations = firstNonEmptyAfter(r, 1, /negotiable/i);
      const negIdx = r.findIndex((c) => /^negotiable/i.test(c));
      const nonNegIdx = r.findIndex((c) => /^not-?\s*negotiable/i.test(c));
      if (negIdx >= 0 && r[negIdx + 1] && !/no|0/i.test(r[negIdx + 1])) data.personal.salaryNegotiable = "Negotiable";
      else if (nonNegIdx >= 0 && r[nonNegIdx + 1] && !/no|0/i.test(r[nonNegIdx + 1]))
        data.personal.salaryNegotiable = "Not-negotiable";
      continue;
    }

    if (section === "FAMILY") {
      if (/^Name$/i.test(col0) && r.some((c) => /relationship/i.test(c))) continue;
      if (r.some(Boolean)) {
        data.family.members.push({
          name: r[0] || "",
          relationship: r[3] || r[2] || "",
          age: r[4] || "",
          occupation: r[5] || "",
          organization: r[6] || "",
          dependent: r[7] || "",
          contactNo: r[8] || "",
        });
      }
      continue;
    }

    if (section === "ABOUT") {
      const val = firstNonEmptyAfter(r, 1);
      for (const [rx, field] of ABOUT_YOU_MAP) {
        if (rx.test(col0)) {
          data.aboutYou[field] = val;
          break;
        }
      }
      continue;
    }

    if (section === "OFFICE") {
      if (/RD\.?\s*NO|POINTS/i.test(joined)) continue;
      const rd = r[1] || "";
      if (/^[1-4](\.0)?$/.test(rd)) {
        const idx = Math.min(3, Math.max(0, Number.parseInt(rd, 10) - 1));
        const presentnIdx = r.findIndex((c) => /PRESENTN/i.test(c));
        const attIdx = r.findIndex((c) => /ATTITUDE/i.test(c));
        const confIdx = r.findIndex((c) => /CONFIDCE/i.test(c));
        const tchIdx = r.findIndex((c) => /TCH KNW/i.test(c));
        const commIdx = r.findIndex((c) => /COMMUN/i.test(c));
        const ftIdx = r.findIndex((c) => /FT 4 EUPL/i.test(c));
        const trustIdx = r.findIndex((c) => /TRUST/i.test(c));
        const consIdx = r.findIndex((c) => /COSISTNC/i.test(c));

        data.officeUse[idx] = {
          ...data.officeUse[idx],
          date: r[2] || data.officeUse[idx].date,
          time: r[3] || data.officeUse[idx].time,
          remark: r[4] || data.officeUse[idx].remark,
          presentn: presentnIdx >= 0 ? r[presentnIdx + 1] || "" : data.officeUse[idx].presentn,
          attitude: attIdx >= 0 ? r[attIdx + 1] || "" : data.officeUse[idx].attitude,
          confidence: confIdx >= 0 ? r[confIdx + 1] || "" : data.officeUse[idx].confidence,
          tchKnw: tchIdx >= 0 ? r[tchIdx + 1] || "" : data.officeUse[idx].tchKnw,
          commun: commIdx >= 0 ? r[commIdx + 1] || "" : data.officeUse[idx].commun,
          ft4Eupl: ftIdx >= 0 ? r[ftIdx + 1] || "" : data.officeUse[idx].ft4Eupl,
          trust: trustIdx >= 0 ? r[trustIdx + 1] || "" : data.officeUse[idx].trust,
          consistency: consIdx >= 0 ? r[consIdx + 1] || "" : data.officeUse[idx].consistency,
        };
      }
      continue;
    }

    if (section === "PERSONAL") {
      if (/^Name of the applicant/i.test(col0)) {
        data.personal.name = firstNonEmptyAfter(r, 1, /^PHOTO$/i);
      } else if (/^Position applied for/i.test(col0)) {
        data.personal.position = firstNonEmptyAfter(r, 1);
      } else if (/^Date of joining/i.test(col0)) {
        data.personal.dateOfJoining = firstNonEmptyAfter(r, 1);
      } else if (/^Date of birth/i.test(col0)) {
        const ageIdx = r.findIndex((c) => /^Age:/i.test(c));
        data.personal.dob = firstNonEmptyAfter(r, 1, /^Age:/i);
        if (ageIdx >= 0) data.personal.age = firstNonEmptyAfter(r, ageIdx + 1);
      } else if (/^Contact No\. 1/i.test(col0)) {
        const telIdx = r.findIndex((c) => /^Tel\. No\. 1/i.test(c));
        data.personal.contact1 = firstNonEmptyAfter(r, 1, /^Tel\. No\. 1/i);
        if (telIdx >= 0) data.personal.tel1 = firstNonEmptyAfter(r, telIdx + 1);
      } else if (/^Contact No\. 2/i.test(col0)) {
        const telIdx = r.findIndex((c) => /^Tel\. No\. 2/i.test(c));
        data.personal.contact2 = firstNonEmptyAfter(r, 1, /^Tel\. No\. 2/i);
        if (telIdx >= 0) data.personal.tel2 = firstNonEmptyAfter(r, telIdx + 1);
      } else if (/^E-?mail/i.test(col0)) {
        data.personal.email = firstNonEmptyAfter(r, 1);
      } else if (/Permanent/i.test(col0)) {
        data.personal.permanentAddress = firstNonEmptyAfter(r, 1);
      } else if (/Temporary/i.test(col0)) {
        data.personal.temporaryAddress = firstNonEmptyAfter(r, 1);
      } else if (/^Own Vehicle/i.test(col0)) {
        const dlIdx = r.findIndex((c) => /^Driving License/i.test(c));
        const bgIdx = r.findIndex((c) => /^Blood Group/i.test(c));
        const vehText = firstNonEmptyAfter(r, 1, /^Driving License/i);
        if (/yes/i.test(vehText) && !/Yes\s+No/i.test(vehText)) data.personal.ownVehicle = "Yes";
        else if (/\bno\b/i.test(vehText) && !/Yes\s+No/i.test(vehText)) data.personal.ownVehicle = "No";
        if (dlIdx >= 0) data.personal.drivingLicenseNo = firstNonEmptyAfter(r, dlIdx + 1, /^Blood Group/i);
        if (bgIdx >= 0) data.personal.bloodGroup = firstNonEmptyAfter(r, bgIdx + 1);
      }
      continue;
    }

    if (section === "ACADEMIC") {
      if (/^Degree$/i.test(col0)) continue;
      const targetIdx = ACADEMIC_LEVELS.findIndex((lvl) =>
        col0.toLowerCase().startsWith(lvl.toLowerCase().replace(":", ""))
      );
      if (targetIdx >= 0) {
        data.academics[targetIdx] = {
          level: ACADEMIC_LEVELS[targetIdx],
          course: r[1] || "",
          specialization: r[3] || r[2] || "",
          yearOfPassing: r[4] || "",
          boardUniversity: r[5] || "",
          schoolCollege: r[6] || "",
          percentage: r[9] || r[8] || r[7] || "",
        };
      }
      continue;
    }

    if (section === "EXPERIENCE") {
      if (/^Name of the organisation/i.test(col0) || /^From MM\/YY/i.test(r[1] || "")) continue;
      if (r.some(Boolean)) {
        data.experience.push({
          organization: r[0] || "",
          from: r[1] || "",
          to: r[2] || "",
          totalExp: r[3] || "",
          currentCtc: r[4] || "",
          designation: r[5] || "",
          rolesResponsibilities: r[6] || "",
          reasonForLeaving: r[7] || "",
          employerContact: r[9] || r[8] || "",
        });
      }
      continue;
    }
  }

  return data;
}

/** Fallback mapper converting flat Google Form question/answer pairs into structured EuplFormData */
export function mapAnswersToEuplFormData(
  answers: { questionText: string; answerText: string }[],
  candidate?: {
    name?: string;
    email?: string;
    phone?: string;
    dob?: string;
    address?: string;
    qualification?: string;
    experience?: string;
    currentCompany?: string;
    currentCtc?: string;
    expectedCtc?: string;
  },
  jobTitle?: string
): EuplFormData {
  const data = emptyEuplFormData({
    name: candidate?.name,
    email: candidate?.email,
    phone: candidate?.phone,
    dob: candidate?.dob,
    address: candidate?.address,
    qualification: candidate?.qualification,
    experience: candidate?.experience,
    currentCompany: candidate?.currentCompany,
    currentCtc: candidate?.currentCtc,
    expectedCtc: candidate?.expectedCtc,
    position: jobTitle || "",
  });

  const find = (rx: RegExp) => answers.find((a) => rx.test(a.questionText))?.answerText?.trim() || "";

  data.personal.name = find(/^full name|^name/i) || data.personal.name;
  data.personal.position = find(/position applied|role/i) || data.personal.position;
  data.personal.dateOfJoining = find(/joining/i) || data.personal.dateOfJoining;
  data.personal.dob = find(/birth|dob/i) || data.personal.dob;
  data.personal.age = find(/^age$/i) || data.personal.age;
  data.personal.contact1 = find(/contact.*1|phone|mobile|whatsapp/i) || data.personal.contact1;
  data.personal.contact2 = find(/contact.*2|alternate/i) || data.personal.contact2;
  data.personal.email = find(/email/i) || data.personal.email;
  data.personal.permanentAddress = find(/permanent address|^address$/i) || data.personal.permanentAddress;
  data.personal.temporaryAddress = find(/temporary address/i) || data.personal.temporaryAddress;
  data.personal.bloodGroup = find(/blood group/i) || data.personal.bloodGroup;
  data.personal.drivingLicenseNo = find(/driving licen/i) || data.personal.drivingLicenseNo;
  data.personal.salaryExpectations = find(/expected ctc|salary expect/i) || data.personal.salaryExpectations;

  for (const [rx, field] of ABOUT_YOU_MAP) {
    const val = find(rx);
    if (val) data.aboutYou[field] = val;
  }

  return data;
}

export type ParsedBulkQuestion = {
  question: string;
  type: "MCQ" | "TEXT";
  options: string[];
  correctOption: string;
  marks: number;
};

/**
 * Parses bulk department test questions pasted from Excel/CSV/TSV.
 * Supported column format per line (tab, pipe `|`, or CSV):
 *   Question | Type (MCQ/TEXT) | Options (separated by `;` or `//`) | Correct Answer | Marks
 * Also handles simpler 2-column or MCQ single-column lists gracefully.
 */
export function parseBulkQuestionsText(rawText: string): ParsedBulkQuestion[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const splitLine = (line: string): string[] => {
    if (line.includes("\t")) return line.split("\t").map((s) => s.trim());
    if (line.includes("|")) return line.split("|").map((s) => s.trim());
    return parseCsvRows(line)[0] || [line];
  };

  const results: ParsedBulkQuestion[] = [];
  for (let i = 0; i < lines.length; i++) {
    const cols = splitLine(lines[i]);
    if (i === 0 && /^question/i.test(cols[0] || "")) continue; // skip header row

    const question = (cols[0] || "").trim();
    if (!question) continue;

    const rawType = (cols[1] || "").toUpperCase();
    const rawOpts = (cols[2] || "").trim();
    const rawCorrect = (cols[3] || "").trim();
    const rawMarks = Number(cols[4]);

    const options = rawOpts
      ? rawOpts
          .split(/;|\/\/|\n/)
          .map((o) => o.trim())
          .filter(Boolean)
      : [];

    const type: "MCQ" | "TEXT" =
      rawType === "TEXT" || rawType === "DESCRIPTIVE" || (!rawOpts && rawType !== "MCQ") ? "TEXT" : "MCQ";

    results.push({
      question,
      type,
      options: type === "MCQ" ? (options.length > 0 ? options : ["Option A", "Option B", "Option C", "Option D"]) : [],
      correctOption: type === "MCQ" ? rawCorrect || options[0] || "" : "",
      marks: Number.isFinite(rawMarks) && rawMarks > 0 ? Math.round(rawMarks) : type === "TEXT" ? 4 : 1,
    });
  }
  return results;
}

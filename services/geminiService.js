console.log("NEW GEMINISERVICE LOADED ✓");
const { GoogleGenerativeAI } = require("@google/generative-ai");

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

async function extractIntent(message) {
  const lower = message.toLowerCase();

  console.log("─────────────────────────────────────");
  console.log("extractIntent called with:", message);
  console.log("GEMINI_API_KEY set?", !!process.env.GEMINI_API_KEY);

  try {
    const prompt = `
You are an AI medical appointment assistant.

Return ONLY valid JSON. No explanation. No markdown. Just raw JSON.

Allowed actions:
book, cancel, reschedule, availability, doctor_query, confirm, help, unknown

Format:
{
  "action": "",
  "doctor": "",
  "specialty": "",
  "date": "",
  "time": "",
  "confirmation": "",
  "query": ""
}

Rules:
- If the user wants to SEE, LIST, or SHOW doctors/specialists → action: "doctor_query"
- If the user wants to CHECK what slots/times are AVAILABLE → action: "availability"
- If the user wants to BOOK an appointment → action: "book"
- If the user says YES, CONFIRM, SURE, OK, PROCEED → action: "confirm", confirmation: "yes"
- If the user wants to CANCEL → action: "cancel"
- If the user wants to RESCHEDULE → action: "reschedule"
- If the user asks what you can do or needs HELP → action: "help"

Examples:

User: show doctors
{ "action": "doctor_query" }

User: show available doctors
{ "action": "doctor_query" }

User: list all doctors
{ "action": "doctor_query" }

User: list the doctors
{ "action": "doctor_query" }

User: what doctors do you have
{ "action": "doctor_query" }

User: who are the doctors
{ "action": "doctor_query" }

User: show me the specialists
{ "action": "doctor_query" }

User: available doctors
{ "action": "doctor_query" }

User: I want to see a dentist
{ "action": "book", "specialty": "Dentist" }

User: I need a cardiologist
{ "action": "book", "specialty": "Cardiologist" }

User: check doctor availability
{ "action": "availability" }

User: check availability
{ "action": "availability" }

User: what slots are available
{ "action": "availability" }

User: are there any open appointments
{ "action": "availability" }

User: book appointment with cardiologist
{ "action": "book", "specialty": "Cardiologist" }

User: book appointment
{ "action": "book", "specialty": "" }

User: cardiologist
{ "action": "book", "specialty": "Cardiologist" }

User: dentist
{ "action": "book", "specialty": "Dentist" }

User: dermatologist
{ "action": "book", "specialty": "Dermatologist" }

User: neurologist
{ "action": "book", "specialty": "Neurologist" }

User: yes
{ "action": "confirm", "confirmation": "yes" }

User: yes please
{ "action": "confirm", "confirmation": "yes" }

User: confirm
{ "action": "confirm", "confirmation": "yes" }

User: sure
{ "action": "confirm", "confirmation": "yes" }

User: ok
{ "action": "confirm", "confirmation": "yes" }

User: cancel appointment
{ "action": "cancel" }

User: reschedule appointment
{ "action": "reschedule" }

User: help
{ "action": "help" }

User: what can you do
{ "action": "help" }

Message:
${message}
`;

    console.log("Calling Gemini API...");

    const result = await model.generateContent(prompt);
    const text = result.response.text();

    console.log("Gemini raw response:", text);

    const cleaned = text
      .replace(/```json/g, "")
      .replace(/```/g, "")
      .trim();

    const intent = JSON.parse(cleaned);

    console.log("Gemini intent parsed:", JSON.stringify(intent, null, 2));

    return intent;

  } catch (err) {
    console.log("─── GEMINI FAILED ───");
    console.log("Error name:", err.name);
    console.log("Error message:", err.message);
    console.log("Running keyword fallback for:", message);

    // ── HELP ──────────────────────────────────────────────────────────────
    if (
      lower.includes("help") ||
      lower.includes("what can you do") ||
      lower.includes("what do you do")
    ) {
      console.log("Fallback matched: help");
      return { action: "help" };
    }

    // ── CONFIRM ───────────────────────────────────────────────────────────
    if (
      lower === "yes" ||
      lower.includes("yes") ||
      lower.includes("confirm") ||
      lower.includes("sure") ||
      lower === "ok" ||
      lower === "okay"
    ) {
      console.log("Fallback matched: confirm");
      return { action: "confirm", confirmation: "yes" };
    }

    // ── CANCEL ────────────────────────────────────────────────────────────
    if (lower.includes("cancel")) {
      console.log("Fallback matched: cancel");
      return { action: "cancel" };
    }

    // ── RESCHEDULE ────────────────────────────────────────────────────────
    if (lower.includes("reschedule")) {
      console.log("Fallback matched: reschedule");
      return { action: "reschedule" };
    }

    // ── SPECIALTY NAMES (bare word or "I want to see a X") ─────────────────
    const specialties = [
      "cardiologist",
      "dentist",
      "dermatologist",
      "neurologist",
    ];

    for (const s of specialties) {
      if (lower.includes(s)) {
        console.log("Fallback matched: specialty →", s);
        return {
          action: "book",
          specialty: s.charAt(0).toUpperCase() + s.slice(1),
        };
      }
    }

    // ── DOCTOR QUERY ──────────────────────────────────────────────────────
    if (
      lower.includes("show") ||
      lower.includes("list") ||
      lower.includes("who are") ||
      lower.includes("what doctor") ||
      lower.includes("which doctor") ||
      lower.includes("specialist") ||
      (lower.includes("available") && lower.includes("doctor")) ||
      (lower.includes("doctor") && !lower.includes("availability"))
    ) {
      console.log("Fallback matched: doctor_query");
      return { action: "doctor_query" };
    }

    // ── AVAILABILITY ──────────────────────────────────────────────────────
    if (
      lower.includes("availability") ||
      lower.includes("available slot") ||
      lower.includes("open slot") ||
      lower.includes("check avail") ||
      lower.includes("any slot")
    ) {
      console.log("Fallback matched: availability");
      return { action: "availability" };
    }

    // ── BOOK ──────────────────────────────────────────────────────────────
    if (
      lower.includes("book") ||
      lower.includes("appointment") ||
      lower.includes("schedule") ||
      lower.includes("want to see") ||
      lower.includes("need a") ||
      lower.includes("see a")
    ) {
      console.log("Fallback matched: book");
      return { action: "book", specialty: "" };
    }

    console.log("Fallback matched: unknown");
    return {
      action: "unknown",
      doctor: "",
      specialty: "",
      date: "",
      time: "",
      confirmation: "",
      query: "",
    };
  }
}

module.exports = { extractIntent };
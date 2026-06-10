const { GoogleGenerativeAI } =
  require("@google/generative-ai");

const genAI =
  new GoogleGenerativeAI(
    process.env.GEMINI_API_KEY
  );

const model =
  genAI.getGenerativeModel({
    model: "gemini-2.5-flash",
  });

async function extractIntent(message) {

  const lower =
    message.toLowerCase();

  try {

    const prompt = `
Return ONLY valid JSON.

{
 "action":"",
 "doctor":"",
 "specialty":"",
 "date":"",
 "time":"",
 "confirmation":"",
 "query":""
}

Message:
${message}
`;

    const result =
      await model.generateContent(
        prompt
      );

    const text =
      result.response.text();

    const cleaned =
      text
        .replace(/```json/g, "")
        .replace(/```/g, "")
        .trim();

    return JSON.parse(cleaned);

  } catch (err) {

    console.log(
      "Gemini failed, using fallback"
    );

    if (
  lower.includes("book") ||
  lower.includes("appointment")
) {
  return {
    action: "book",
    specialty: "",
  };
}

    if (
      lower.includes("cancel")
    ) {
      return {
        action: "cancel",
      };
    }

    if (
      lower.includes("reschedule")
    ) {
      return {
        action: "reschedule",
      };
    }

    if (
      lower.includes("doctor")
    ) {
      return {
        action: "doctor_query",
      };
    }

    if (
      lower.includes("available") ||
      lower.includes("availability")
    ) {
      return {
        action: "availability",
      };
    }

    if (
      lower === "yes" ||
      lower.includes("yes")
    ) {
      return {
        action: "confirm",
        confirmation: "yes",
      };
    }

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

module.exports = {
  extractIntent,
};
// Loaded only by verify-workflow.mjs in its disposable server process.
const nativeFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (["127.0.0.1", "localhost"].includes(url.hostname)) return nativeFetch(input, init);
  if (url.hostname !== "gmail.googleapis.com") throw Error("External network disabled during workflow verification");
  if (url.pathname.endsWith("/messages/send")) return Response.json({ id: "fixture-outbound" });
  if (url.pathname.endsWith("/messages")) {
    return Response.json(url.searchParams.has("pageToken")
      ? { messages: [{ id: "applicant" }] }
      : { messages: [{ id: "irrelevant" }], nextPageToken: "second" });
  }
  const applicant = url.pathname.endsWith("/messages/applicant");
  return Response.json({ payload: {
    mimeType: "text/plain",
    headers: [
      { name: "From", value: applicant ? "sales@enertechups.com" : "internal@example.invalid" },
      { name: "Subject", value: applicant ? "Website Application" : "Meeting" },
    ],
    body: { data: Buffer.from("Full Name: Inbox Applicant\nEmail: inbox@example.invalid\nPosition: Review Engineer").toString("base64url") },
  } });
};

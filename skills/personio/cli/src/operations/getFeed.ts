// From captures/job-list/id.jobs.personio.de-GET-xml.shape.json and captures/job-list-en/ (?language=en): Personio's
// public XML job feed, on the company's own <company>.jobs.personio.de host (rest.host). The Capture records XML as text
// only, so the response schema is written from the feed's tags (lib/personio.ts).
import { z } from "zod";
import { defineOperation } from "../runtime/operation";
import { hostLabel } from "../lib/job";
import { ARRAYS, feed, hostOf } from "../lib/personio";

export default defineOperation({
  name: "GET /xml",
  effect: "read",
  rest: { method: "GET", path: "/xml", query: (v) => ({ language: v.language }), host: (v) => hostOf(v.company) },
  xml: { arrays: ARRAYS },
  variables: z.object({ company: hostLabel, language: z.enum(["en"]).optional() }),
  response: feed,
  // Personio's own jobs page, in English (its default feed has no descriptions).
  needs: { company: { value: "personio" }, language: { value: "en" } },
});

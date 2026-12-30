// From captures/job-list/GET-feeds-export-jobs-id.shape.json: JazzHR's public XML job feed for one company. The Capture
// records XML as text only, so the response schema is written from the feed's tags (lib/jazzhr.ts).
import { z } from "zod";
import { defineOperation } from "../runtime/operation";
import { hostLabel } from "../lib/job";
import { ARRAYS, feed } from "../lib/jazzhr";

export default defineOperation({
  name: "GET /feeds/export/jobs/:company",
  effect: "read",
  rest: { method: "GET", path: "/feeds/export/jobs/:company" },
  xml: { arrays: ARRAYS },
  variables: z.object({ company: hostLabel }),
  response: feed,
  // JazzHR's own customer list is private; the Brennan Center's board is public and long-lived.
  needs: { company: { value: "brennancenter" } },
});

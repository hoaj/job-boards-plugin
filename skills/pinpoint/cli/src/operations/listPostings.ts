// From captures/job-list/id.pinpointhq.com-GET-postings.json.shape.json: Pinpoint's public JSON job feed, on the
// company's own <company>.pinpointhq.com host (rest.host). Cut to the fields lib/pinpoint.ts reads.
import { z } from "zod";
import { defineOperation } from "../runtime/operation";
import { hostLabel } from "../lib/job";
import { feed, hostOf } from "../lib/pinpoint";

export default defineOperation({
  name: "GET /postings.json",
  effect: "read",
  rest: { method: "GET", path: "/postings.json", host: (v) => hostOf(v.company) },
  variables: z.object({ company: hostLabel }),
  response: feed,
  // A public careers site with jobs open all year (a retailer hiring in many stores).
  needs: { company: { value: "5starnutrition" } },
});

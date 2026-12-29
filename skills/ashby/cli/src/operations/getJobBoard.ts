// From captures/job-list/GET-posting-api-job-board-id.shape.json: Ashby's public job posting API, which its hosted
// boards and embeds read. Descriptions always come with it; includeCompensation adds the published pay.
import { z } from "zod";
import { defineOperation } from "../runtime/operation";
import { board } from "../lib/ashby";

export default defineOperation({
  name: "GET /posting-api/job-board/:company",
  effect: "read",
  rest: { method: "GET", path: "/posting-api/job-board/:company", query: () => ({ includeCompensation: "true" }) },
  variables: z.object({ company: z.string().min(1).max(200).regex(/^[^/?#]+$/, "an Ashby board name has no /, ? or #") }),
  response: board,
  // Ashby's own board.
  needs: { company: { value: "ashby" } },
});

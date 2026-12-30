// From captures/job-list: d.vinci's JSON list of a company's job publications, on its own <company>.dvinci-hr.com host
// (rest.host). Cut to the fields lib/dvinci.ts reads.
import { z } from "zod";
import { defineOperation } from "../runtime/operation";
import { hostLabel } from "../lib/job";
import { feed, hostOf } from "../lib/dvinci";

export default defineOperation({
  name: "GET /jobPublication/list.json",
  effect: "read",
  rest: { method: "GET", path: "/jobPublication/list.json", host: (v) => hostOf(v.company) },
  variables: z.object({ company: hostLabel }),
  response: feed,
  // A public careers site with jobs open all year (a chemicals company).
  needs: { company: { value: "budenheim" } },
});

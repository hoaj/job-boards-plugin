// From captures/job-list: Breezy HR's public list of a company's positions, on its own <company>.breezy.hr host
// (rest.host). Cut to the fields lib/breezy.ts reads.
import { defineOperation } from "../runtime/operation";
import { z } from "zod";
import { hostLabel } from "../lib/job";
import { feed, hostOf } from "../lib/breezy";

export default defineOperation({
  name: "GET /json",
  effect: "read",
  rest: { method: "GET", path: "/json", host: (v) => hostOf(v.company) },
  variables: z.object({ company: hostLabel }),
  response: feed,
  // A public careers site with several jobs open (an egg producer hiring in many places).
  needs: { company: { value: "handsome-brook-farms" } },
});

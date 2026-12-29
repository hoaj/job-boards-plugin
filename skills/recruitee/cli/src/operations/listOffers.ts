// From captures/job-list/id.recruitee.com-GET-api-offers.shape.json: Recruitee's public careers site API, on the
// company's own <company>.recruitee.com host (rest.host). Descriptions always come with it.
import { z } from "zod";
import { defineOperation } from "../runtime/operation";
import { hostLabel } from "../lib/job";
import { hostOf, offers } from "../lib/recruitee";

export default defineOperation({
  name: "GET /api/offers/",
  effect: "read",
  rest: { method: "GET", path: "/api/offers/", host: (v) => hostOf(v.company) },
  variables: z.object({ company: hostLabel }),
  response: offers,
  // bunq's careers site.
  needs: { company: { value: "bunq" } },
});

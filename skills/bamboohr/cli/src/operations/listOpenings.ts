// From captures/job-list/GET-careers-list.shape.json: a company's open jobs, on its own <company>.bamboohr.com host.
import { z } from "zod";
import { defineOperation } from "../runtime/operation";
import { hostLabel } from "../lib/job";
import { expired, hostOf, openings } from "../lib/bamboohr";

export default defineOperation({
  name: "GET /careers/list",
  effect: "read",
  rest: { method: "GET", path: "/careers/list", host: (v) => hostOf(v.company) },
  variables: z.object({ company: hostLabel }),
  response: z.union([openings, expired]),
  // A public careers page with jobs open all year.
  needs: { company: { value: "eco" } },
});

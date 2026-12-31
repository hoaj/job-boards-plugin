// From captures/job-show/GET-careers-id-detail.shape.json: one job with its description, date and pay.
import { z } from "zod";
import { defineOperation } from "../runtime/operation";
import { hostLabel } from "../lib/job";
import { detail, expired, hostOf } from "../lib/bamboohr";

export default defineOperation({
  name: "GET /careers/:id/detail",
  effect: "read",
  rest: { method: "GET", path: "/careers/:id/detail", host: (v) => hostOf(v.company) },
  variables: z.object({ company: hostLabel, id: z.string().regex(/^\d+$/) }),
  response: z.union([detail, expired]),
  needs: { company: { value: "eco" }, id: { from: "GET /careers/list", pick: (r) => (typeof r === "string" ? undefined : r.result[0]?.id) } },
});

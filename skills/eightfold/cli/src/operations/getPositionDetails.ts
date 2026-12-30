// From captures/job-show/GET-api-pcsx-position_details.shape.json: one position on a PCSX site, with its description.
import { z } from "zod";
import { defineOperation } from "../runtime/operation";
import { hostLabel } from "../lib/job";
import { hostOf, pcsxDetails } from "../lib/eightfold";

export default defineOperation({
  name: "GET /api/pcsx/position_details",
  effect: "read",
  rest: { method: "GET", path: "/api/pcsx/position_details", host: (v) => hostOf(v.company), query: (v) => ({ position_id: v.position_id, domain: v.domain, hl: "en" }) },
  variables: z.object({ company: hostLabel, domain: z.string().min(1), position_id: z.string().regex(/^\d+$/) }),
  response: pcsxDetails,
  needs: {
    company: { value: "micron" },
    domain: { from: "GET /careers", pick: (r) => r.branding.domain },
    position_id: { from: "GET /api/pcsx/search", pick: (r) => r.data.positions[0]?.id },
  },
});

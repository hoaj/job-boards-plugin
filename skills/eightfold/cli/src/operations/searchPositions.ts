// From captures/job-list/GET-api-pcsx-search.shape.json: a PCSX site's job search, 10 positions a page.
import { z } from "zod";
import { defineOperation } from "../runtime/operation";
import { hostLabel } from "../lib/job";
import { hostOf, pcsxSearch } from "../lib/eightfold";

export default defineOperation({
  name: "GET /api/pcsx/search",
  effect: "read",
  rest: { method: "GET", path: "/api/pcsx/search", host: (v) => hostOf(v.company), query: (v) => ({ domain: v.domain, query: "", location: "", start: v.start }) },
  variables: z.object({ company: hostLabel, domain: z.string().min(1), start: z.string().regex(/^\d+$/) }),
  response: pcsxSearch,
  needs: { company: { value: "micron" }, domain: { from: "GET /careers", pick: (r) => r.branding.domain }, start: { value: "0" } },
});

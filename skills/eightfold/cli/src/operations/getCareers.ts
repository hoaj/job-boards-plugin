// From captures/job-list/GET-careers.shape.json and captures/job-list-v2/: the careers page, whose inline JSON names the
// domain every API call takes, and whose code#pcsx-data element only newer (PCSX) sites have.
import { z } from "zod";
import { defineOperation } from "../runtime/operation";
import { hostLabel } from "../lib/job";
import { careers, hostOf } from "../lib/eightfold";

export default defineOperation({
  name: "GET /careers",
  effect: "read",
  rest: { method: "GET", path: "/careers", host: (v) => hostOf(v.company) },
  html: {
    fields: {
      branding: { css: "code#branding-data", json: true },
      pcsx: { css: "code#pcsx-data", attr: "id" },
      title: "title",
    },
  },
  variables: z.object({ company: hostLabel }),
  response: careers,
  needs: { company: { value: "micron" } },
});

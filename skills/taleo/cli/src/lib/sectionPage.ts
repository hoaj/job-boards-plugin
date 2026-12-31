// The job search page each Taleo command reads first, of a named section or the tenant's default one.
import getDefaultSearchPage from "../operations/getDefaultSearchPage";
import getSearchPage from "../operations/getSearchPage";
import { inputFailure, type CommandCtx } from "../runtime/command";
import { codeOf, columnNames, noSection, portalOf, searchUrl } from "./taleo";

export type Section = { code: string; portal: string; names: string[] };

export async function sectionOf(call: CommandCtx["call"], tenant: string, section: string | null): Promise<Section> {
  const where = `"${tenant}"${section ? ` (section ${section})` : ""}`;
  const gone = `Taleo has no public career section at ${searchUrl(tenant, section)}.`;
  const page = await noSection(section === null ? call(getDefaultSearchPage, { company: tenant }) : call(getSearchPage, { company: tenant, section }), gone);
  const portal = portalOf(page);
  if (portal === null) {
    if (/unavailable/i.test(page.title ?? "")) inputFailure(gone);
    inputFailure(`Taleo's page for ${where} has no job search this CLI reads (an older layout, or no list of jobs).`);
  }
  const code = section ?? codeOf(page);
  if (code === null) inputFailure(gone);
  return { code, portal, names: columnNames(page) };
}

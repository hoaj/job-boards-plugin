// The careers page every Eightfold command reads first; a tenant with no careers site is the user's input (exit 2).
import getCareers from "../operations/getCareers";
import { inputFailure, type CommandCtx } from "../runtime/command";
import { notFound } from "./job";
import type { Careers } from "./eightfold";

export async function careersOf(call: CommandCtx["call"], tenant: string): Promise<Careers> {
  const message = `Eightfold has no careers site "${tenant}" (https://${tenant}.eightfold.ai/careers).`;
  try {
    return await notFound(call(getCareers, { company: tenant }), message);
  } catch (e) {
    // a tenant Eightfold does not know has no address at all: its host does not resolve
    if (e instanceof Error && e.name === "Failure" && (e as { kind?: string }).kind === "network" && /ENOTFOUND|getaddrinfo|DNS|resolve/i.test(e.message)) inputFailure(message);
    throw e;
  }
}

/** Which pages each kind of account can use. This only shapes what people see; the API enforces access. */
const STAFF = ["caseworker", "accredited_rep", "attorney"];

// pages that need the reader's own household, or an immigrant-only endpoint
const FAMILY_ONLY = ["/documents", "/scan", "/ask", "/emergency", "/encounter", "/family", "/safe", "/more", "/benefits", "/plan", "/school", "/career", "/coach", "/pay", "/remit", "/permit", "/privacy"];
const APP_PAGES = [...FAMILY_ONLY, "/home", "/scam", "/preflight", "/translate", "/pro", "/pro/policy", "/employer"];

export const isStaff = (role: string) => STAFF.includes(role);
export const homeFor = (role: string) => (isStaff(role) ? "/pro" : role === "recruiter" ? "/employer" : "/home");

export function canOpen(path: string, role: string): boolean {
  if (path === "/pro" || path.startsWith("/pro/")) return isStaff(role);
  if (path === "/employer") return role === "recruiter";
  if (role === "recruiter") return !["/scam", "/translate", "/preflight", ...FAMILY_ONLY].includes(path);
  return isStaff(role) ? !FAMILY_ONLY.includes(path) : true;
}

/** A remembered destination, only if it is one of our own pages (never an outside address). */
export const appPage = (path: string | null) => (path && APP_PAGES.includes(path) ? path : null);

// Browser requests use the same-origin Beta session cookie automatically.
export async function sessionHeaders(): Promise<Record<string, string>> {
  return {};
}

export interface TableLocator {
  branch: string;
  code: string;
}
const signedCode = /^(?:tqr1|qr1)\.[0-7][0-9A-HJKMNP-TV-Z]{25}\.[a-f0-9]{64}$/;
export function parseTableLocator(input: string): TableLocator | null {
  try {
    const url = new URL(input, 'https://dineflow.invalid');
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return null;
    const params = url.hash.startsWith('#/table?')
      ? new URLSearchParams(url.hash.slice(8))
      : url.searchParams;
    const branch = params.get('branch') ?? params.get('branch_id');
    const code = params.get('session') ?? params.get('code');
    if (
      !branch ||
      branch.length > 50 ||
      /[\x00-\x1f]/.test(branch) ||
      !code ||
      !signedCode.test(code)
    )
      return null;
    return { branch, code };
  } catch {
    return null;
  }
}
export function tableLink(base: string, locator: TableLocator, production: boolean): string {
  const url = new URL(base);
  if (
    url.username ||
    url.password ||
    !['http:', 'https:'].includes(url.protocol) ||
    (production && url.protocol !== 'https:')
  )
    throw new Error('Cần URL Web HTTPS hợp lệ để tạo QR.');
  if (!signedCode.test(locator.code) || !locator.branch || locator.branch.length > 50)
    throw new Error('QR bàn không hợp lệ.');
  url.hash = '';
  url.pathname = '/table';
  url.search = new URLSearchParams({ branch: locator.branch, session: locator.code }).toString();
  return url.toString();
}

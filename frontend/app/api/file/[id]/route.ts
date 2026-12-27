import { call } from '@/lib/api';

/** Shows a file of the documents page, or a photo of goods. The backend checks who may open it. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d{1,10}$/.test(id)) return new Response('Not found.', { status: 404 });
  const { status, data } = await call(`files/${id}`);
  if (status >= 400 || !['image/jpeg', 'image/png', 'application/pdf'].includes(data.mime)) return new Response(status === 401 || status === 403 ? 'Sign in first.' : 'Not found.', { status: status >= 400 ? status : 404 });
  return new Response(Buffer.from(data.data, 'base64'), { headers: { 'Content-Type': data.mime, 'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(data.name)}`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store' } });
}

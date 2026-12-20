import { createRequest } from '../../../lib/db';
import { validateRequest } from '../../../lib/core';
export const runtime = 'nodejs';
export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: 'Malformed JSON.' }, { status: 400 }); }
  const result = validateRequest(body);
  if (result.errors) return Response.json({ error: 'Invalid request.', fields: result.errors }, { status: 400 });
  return Response.json(createRequest(result.value!), { status: 201 });
}

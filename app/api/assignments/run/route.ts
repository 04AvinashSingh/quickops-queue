import { runAssignment } from '../../../../lib/db';
export const runtime = 'nodejs';
export async function POST() { return Response.json(runAssignment()); }

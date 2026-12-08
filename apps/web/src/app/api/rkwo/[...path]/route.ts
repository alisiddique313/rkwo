import { handleRkwoApi, HttpError, json } from '@/lib/rkwo-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function handle(req: Request, context: { params: Promise<{ path: string[] }> }) {
  try {
    const { path } = await context.params;
    return await handleRkwoApi(req, path || []);
  } catch (error) {
    if (error instanceof HttpError) {
      return json(
        { message: error.status === 500 ? 'The RKWO service could not complete this request.' : error.message },
        error.status,
      );
    }
    console.error('[api/rkwo]', error);
    return json({ message: 'The RKWO service could not complete this request.' }, 500);
  }
}

export const GET = handle;
export const POST = handle;
export const PATCH = handle;
export const PUT = handle;
export const DELETE = handle;

/** This inherited endpoint must never proxy requests to an external store. */
export function GET() {
    return new Response(null, { status: 404 });
}

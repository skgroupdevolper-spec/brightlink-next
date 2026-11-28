// The blog pages of the website call this when a post is opened (the old server counted post views here).
// Every page view is already counted when the page is served (Admin → Insights), so this only answers.
export const dynamic = 'force-dynamic';
const done = () => new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
export const GET = done;
export const POST = done;

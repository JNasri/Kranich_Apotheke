export const dynamic = "force-static";

const emptyResponse = new Response(null, {
  status: 204,
  headers: {
    "Cache-Control": "no-store",
  },
});

export function GET() {
  return emptyResponse;
}

export function POST() {
  return emptyResponse;
}

export function OPTIONS() {
  return emptyResponse;
}

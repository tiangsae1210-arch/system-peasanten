import { isApiResponse, requireApiUser } from "../../../../lib/auth";

export async function GET() {
  const user = await requireApiUser();

  if (isApiResponse(user)) {
    return user;
  }

  return Response.json({ user });
}

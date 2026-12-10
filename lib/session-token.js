import { jwtVerify, SignJWT } from "jose";

export const SESSION_COOKIE_NAME = "pesantren_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 8;

function getSigningKey() {
  const secret = process.env.AUTH_SECRET;

  if (!secret || new TextEncoder().encode(secret).length < 32) {
    const error = new Error("AUTH_SECRET must contain at least 32 bytes.");
    error.code = "AUTH_SECRET_MISSING";
    throw error;
  }

  return new TextEncoder().encode(secret);
}

export async function createSessionToken(user) {
  return new SignJWT({ role: user.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getSigningKey());
}

export async function verifySessionToken(token) {
  if (!token) {
    return null;
  }

  const signingKey = getSigningKey();

  try {
    const { payload } = await jwtVerify(token, signingKey, {
      algorithms: ["HS256"],
    });

    if (
      typeof payload.sub !== "string" ||
      !["superadmin", "admin", "user"].includes(payload.role)
    ) {
      return null;
    }

    return { id: payload.sub, role: payload.role };
  } catch {
    return null;
  }
}

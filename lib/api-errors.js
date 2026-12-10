export function apiErrorResponse(error, action) {
  console.error(action, error);

  if (error?.code === "DATABASE_URL_MISSING") {
    return Response.json(
      { error: "Neon belum dikonfigurasi. Atur DATABASE_URL pada environment aplikasi." },
      { status: 503 },
    );
  }

  if (error?.code === "AUTH_SECRET_MISSING") {
    return Response.json(
      { error: "Autentikasi belum dikonfigurasi. Atur AUTH_SECRET pada environment aplikasi." },
      { status: 503 },
    );
  }

  if (error?.code === "23505") {
    return Response.json(
      { error: "Email atau nilai unik tersebut sudah digunakan." },
      { status: 409 },
    );
  }

  if (error?.code === "23503") {
    return Response.json({ error: "Santri yang dipilih tidak ditemukan." }, { status: 400 });
  }

  return Response.json({ error: "Terjadi kesalahan saat mengakses database." }, { status: 500 });
}

export function invalidJsonResponse() {
  return Response.json({ error: "Format request JSON tidak valid." }, { status: 400 });
}

export function invalidInputResponse(message) {
  return Response.json({ error: message }, { status: 400 });
}

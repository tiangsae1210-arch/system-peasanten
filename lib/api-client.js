export async function apiRequest(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || "Permintaan ke server gagal.");
  }

  return result;
}

export async function fetchPesantrenData() {
  const [studentsResult, violationsResult, permissionsResult] = await Promise.all([
    apiRequest("/api/students"),
    apiRequest("/api/violations"),
    apiRequest("/api/permissions"),
  ]);

  return {
    students: studentsResult.students,
    violations: violationsResult.violations,
    permissions: permissionsResult.permissions,
  };
}

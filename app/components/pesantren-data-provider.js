"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { apiRequest, fetchPesantrenData } from "../../lib/api-client";

const PesantrenDataContext = createContext(null);

export function PesantrenDataProvider({ children }) {
  const [students, setStudents] = useState([]);
  const [violations, setViolations] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [dataError, setDataError] = useState("");

  useEffect(() => {
    let active = true;

    const sessionRequest = apiRequest("/api/auth/session").then((session) => {
      if (!active) {
        return session;
      }

      setCurrentUser(session.user);
      return session;
    });

    Promise.all([sessionRequest, fetchPesantrenData()])
      .then(([, data]) => {
        if (!active) {
          return;
        }

        setStudents(data.students.map((student) => ({ ...student, isNew: false })));
        setViolations(data.violations);
        setPermissions(data.permissions);
        setDataError("");
        setIsLoading(false);
      })
      .catch((error) => {
        if (!active) {
          return;
        }

        setDataError(error.message);
        setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const refreshData = useCallback(async () => {
    setIsLoading(true);

    try {
      const data = await fetchPesantrenData();
      setStudents(data.students.map((student) => ({ ...student, isNew: false })));
      setViolations(data.violations);
      setPermissions(data.permissions);
      setDataError("");
      return true;
    } catch (error) {
      setDataError(error.message);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const session = await apiRequest("/api/auth/session");
      setCurrentUser(session.user);
      return session.user;
    } catch (error) {
      setDataError(error.message);
      return null;
    }
  }, []);

  const createStudent = useCallback(async (studentData) => {
    const result = await apiRequest("/api/students", {
      method: "POST",
      body: JSON.stringify(studentData),
    });

    setStudents((current) => [...current, { ...result.student, isNew: true }]);
    setDataError("");
    return result.student;
  }, []);

  const updateStudent = useCallback(async (nis, studentData) => {
    const result = await apiRequest(`/api/students/${encodeURIComponent(nis)}`, {
      method: "PUT",
      body: JSON.stringify(studentData),
    });

    setStudents((current) =>
      current.map((student) =>
        student.nis === nis ? { ...result.student, isNew: student.isNew } : student,
      ),
    );
    setDataError("");
    return result.student;
  }, []);

  const deleteStudent = useCallback(async (nis) => {
    await apiRequest(`/api/students/${encodeURIComponent(nis)}`, { method: "DELETE" });
    setStudents((current) => current.filter((student) => student.nis !== nis));
    setDataError("");
  }, []);

  const createViolation = useCallback(async (violationData) => {
    const result = await apiRequest("/api/violations", {
      method: "POST",
      body: JSON.stringify(violationData),
    });

    setViolations((current) => [result.violation, ...current]);
    setDataError("");
    return result.violation;
  }, []);

  const createPermission = useCallback(async (permissionData) => {
    const result = await apiRequest("/api/permissions", {
      method: "POST",
      body: JSON.stringify(permissionData),
    });

    setPermissions((current) => [result.permission, ...current]);
    setDataError("");
    return result.permission;
  }, []);

  const updatePermission = useCallback(async (id, permissionData) => {
    const result = await apiRequest(`/api/permissions/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify(permissionData),
    });

    setPermissions((current) =>
      current.map((permission) => permission.id === id ? result.permission : permission),
    );
    setDataError("");
    return result.permission;
  }, []);

  const deletePermission = useCallback(async (id) => {
    await apiRequest(`/api/permissions/${encodeURIComponent(id)}`, { method: "DELETE" });
    setPermissions((current) => current.filter((permission) => permission.id !== id));
    setDataError("");
  }, []);

  const deleteViolation = useCallback(async (id) => {
    await apiRequest(`/api/violations/${encodeURIComponent(id)}`, { method: "DELETE" });
    setViolations((current) => current.filter((violation) => violation.id !== id));
    setDataError("");
  }, []);

  const value = useMemo(
    () => ({
      students,
      violations,
      permissions,
      currentUser,
      canEdit: currentUser?.role === "admin" || currentUser?.role === "superadmin",
      isSuperadmin: currentUser?.role === "superadmin",
      isLoading,
      dataError,
      refreshSession,
      refreshData,
      createStudent,
      updateStudent,
      deleteStudent,
      createViolation,
      deleteViolation,
      createPermission,
      updatePermission,
      deletePermission,
    }),
    [
      students,
      violations,
      permissions,
      currentUser,
      isLoading,
      dataError,
      refreshSession,
      refreshData,
      createStudent,
      updateStudent,
      deleteStudent,
      createViolation,
      deleteViolation,
      createPermission,
      updatePermission,
      deletePermission,
    ],
  );

  return (
    <PesantrenDataContext.Provider value={value}>{children}</PesantrenDataContext.Provider>
  );
}

export function usePesantrenData() {
  const context = useContext(PesantrenDataContext);

  if (!context) {
    throw new Error("usePesantrenData harus digunakan di dalam PesantrenDataProvider.");
  }

  return context;
}

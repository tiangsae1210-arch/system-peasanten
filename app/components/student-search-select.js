"use client";

import { useId, useState } from "react";
import { Search } from "lucide-react";

export default function StudentSearchSelect({ students, value, onChange, label }) {
  const listId = useId();
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const selectedStudent = students.find((student) => student.nis === value);
  const normalizedQuery = query.trim().toLowerCase();
  const filteredStudents = students.filter((student) =>
    `${student.name} ${student.nis}`.toLowerCase().includes(normalizedQuery),
  );
  const inputValue = isOpen
    ? query
    : selectedStudent
      ? `${selectedStudent.name} — ${selectedStudent.nis}`
      : query;

  function chooseStudent(student) {
    onChange(student.nis);
    setQuery("");
    setIsOpen(false);
  }

  function handleKeyDown(event) {
    if (event.key === "Escape") {
      setQuery("");
      setIsOpen(false);
      return;
    }

    if (!isOpen || filteredStudents.length === 0) {
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % filteredStudents.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) =>
        index === 0 ? filteredStudents.length - 1 : index - 1,
      );
    } else if (event.key === "Enter") {
      event.preventDefault();
      chooseStudent(filteredStudents[activeIndex]);
    }
  }

  return (
    <div className="relative mt-1.5">
      <Search
        size={16}
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
      />
      <input
        type="search"
        role="combobox"
        aria-label={label}
        aria-autocomplete="list"
        aria-expanded={isOpen}
        aria-controls={`${listId}-options`}
        aria-activedescendant={
          isOpen && filteredStudents.length > 0
            ? `${listId}-option-${activeIndex}`
            : undefined
        }
        autoComplete="off"
        disabled={students.length === 0}
        value={inputValue}
        onFocus={() => {
          setQuery("");
          setActiveIndex(0);
          setIsOpen(true);
        }}
        onBlur={() => {
          setQuery("");
          setIsOpen(false);
        }}
        onChange={(event) => {
          setQuery(event.target.value);
          setActiveIndex(0);
          setIsOpen(true);
          if (value) {
            onChange("");
          }
        }}
        onKeyDown={handleKeyDown}
        placeholder={
          students.length === 0 ? "Belum ada data santri" : "Cari nama atau NIS santri..."
        }
        className="w-full rounded-lg border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 disabled:bg-slate-100"
      />
      {isOpen && students.length > 0 && (
        <ul
          id={`${listId}-options`}
          role="listbox"
          className="absolute z-20 mt-1 max-h-48 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
        >
          {filteredStudents.length > 0 ? (
            filteredStudents.map((student, index) => (
              <li
                key={student.nis}
                id={`${listId}-option-${index}`}
                role="option"
                aria-selected={student.nis === value}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => chooseStudent(student)}
                className={`cursor-pointer px-3 py-2 text-sm ${
                  index === activeIndex
                    ? "bg-emerald-50 text-emerald-800"
                    : "text-slate-700 hover:bg-emerald-50"
                }`}
              >
                {student.name} — {student.nis}
              </li>
            ))
          ) : (
            <li className="px-3 py-2 text-sm text-slate-500">
              Santri tidak ditemukan.
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

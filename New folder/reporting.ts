export type AttendanceReportStatus = "present" | "late" | "absent" | "excused";

export type AttendanceReportSource = {
  id: number;
  studentId: string;
  studentName: string;
  date: Date | string;
  status: AttendanceReportStatus;
  grade?: string | null;
  section?: string | null;
  priceSnapshot?: string | null;
};

export function toAttendanceReportRow(row: AttendanceReportSource) {
  return {
    id: row.id,
    studentId: row.studentId,
    studentName: row.studentName,
    date: row.date,
    status: row.status,
    grade: row.grade ?? null,
    section: row.section ?? null,
    priceSnapshot: row.priceSnapshot ?? null,
  };
}

export function filterAttendanceReportRows(rows: AttendanceReportSource[], status?: AttendanceReportStatus) {
  return rows.filter((row) => !status || row.status === status).map(toAttendanceReportRow);
}

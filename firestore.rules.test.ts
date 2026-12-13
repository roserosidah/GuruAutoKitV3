/**
 * Phase 0 Dirty Dozen Security Rule Verification Specification (zero external dependencies)
 * Mirrors DRAFT_firestore.rules / firestore.rules invariants for payload verification.
 */

export interface MockAuth {
  uid: string;
  email: string;
  emailVerified: boolean;
}

const VALID_ID = /^[a-zA-Z0-9_-]{1,128}$/;
const EXAM_KEYS = new Set(['uh1', 'uh2', 'uh3', 'uh4', 'uh5', 'uts1', 'uts2', 'asas1', 'asas2']);

export function validateTeacherWrite(
  auth: MockAuth | null,
  teacherId: string,
  payload: Record<string, unknown>,
): boolean {
  if (!auth || !auth.emailVerified || !VALID_ID.test(teacherId) || auth.uid !== teacherId) return false;
  const keys = Object.keys(payload);
  const req = ['uid', 'email', 'displayName', 'createdAt', 'updatedAt'];
  const allowed = new Set([...req, 'schoolName']);
  if (!req.every((k) => keys.includes(k)) || !keys.every((k) => allowed.has(k))) return false;
  if (payload.uid !== auth.uid || payload.email !== auth.email) return false;
  return typeof payload.displayName === 'string' && payload.displayName.length > 0 && payload.displayName.length <= 150;
}

export function validateSubmissionCreate(
  quizId: string,
  submissionId: string,
  parentQuiz: { teacherUid: string } | null,
  payload: Record<string, unknown>,
): boolean {
  if (!VALID_ID.test(quizId) || !VALID_ID.test(submissionId) || !parentQuiz) return false;
  const req = [
    'id', 'quizId', 'teacherUid', 'examKey', 'nama', 'absen',
    'skorAkhir', 'totalPoin', 'maksPoin', 'jumlahBenar',
    'totalSoal', 'butirBenar', 'submittedAt',
  ];
  const keys = Object.keys(payload);
  if (keys.length !== req.length || !req.every((k) => keys.includes(k))) return false;
  if (payload.id !== submissionId || payload.quizId !== quizId) return false;
  if (payload.teacherUid !== parentQuiz.teacherUid) return false;
  if (!EXAM_KEYS.has(String(payload.examKey))) return false;
  if (typeof payload.nama !== 'string' || payload.nama.length < 1 || payload.nama.length > 120) return false;
  if (typeof payload.absen !== 'string' || payload.absen.length < 1 || payload.absen.length > 20) return false;
  if (typeof payload.skorAkhir !== 'number' || payload.skorAkhir < 0 || payload.skorAkhir > 100) return false;
  if (!Array.isArray(payload.butirBenar) || payload.butirBenar.length === 0 || payload.butirBenar.length > 100) return false;
  return payload.submittedAt === 'SERVER_TIME';
}

export function runDirtyDozenChecks(): void {
  const teacher: MockAuth = { uid: 't1', email: 'guru@example.com', emailVerified: true };
  const checks: Array<[string, boolean]> = [
    ['1. Unauthenticated teacher write', !validateTeacherWrite(null, 't1', {})],
    ['2. Unverified email write', !validateTeacherWrite({ ...teacher, emailVerified: false }, 't1', { uid: 't1', email: 'guru@example.com', displayName: 'Guru', createdAt: 1, updatedAt: 1 })],
    ['3. Spoofed teacher uid', !validateTeacherWrite(teacher, 't1', { uid: 'other', email: 'guru@example.com', displayName: 'Guru', createdAt: 1, updatedAt: 1 })],
    ['4. Ghost field injection', !validateTeacherWrite(teacher, 't1', { uid: 't1', email: 'guru@example.com', displayName: 'Guru', isAdmin: true, createdAt: 1, updatedAt: 1 })],
    ['5. Invalid path ID', !validateSubmissionCreate('../bad', 's1', { teacherUid: 't1' }, {})],
    ['6. Orphaned submission', !validateSubmissionCreate('qz1', 's1', null, {})],
    ['7. Mismatched teacherUid on submission', !validateSubmissionCreate('qz1', 's1', { teacherUid: 't1' }, { id: 's1', quizId: 'qz1', teacherUid: 't2', examKey: 'uh1', nama: 'Adi', absen: '1', skorAkhir: 80, totalPoin: 8, maksPoin: 10, jumlahBenar: 8, totalSoal: 10, butirBenar: [1], submittedAt: 'SERVER_TIME' })],
    ['8. Out-of-bounds score', !validateSubmissionCreate('qz1', 's1', { teacherUid: 't1' }, { id: 's1', quizId: 'qz1', teacherUid: 't1', examKey: 'uh1', nama: 'Adi', absen: '1', skorAkhir: 999, totalPoin: 8, maksPoin: 10, jumlahBenar: 8, totalSoal: 10, butirBenar: [1], submittedAt: 'SERVER_TIME' })],
    ['9. Client-forged timestamp', !validateSubmissionCreate('qz1', 's1', { teacherUid: 't1' }, { id: 's1', quizId: 'qz1', teacherUid: 't1', examKey: 'uh1', nama: 'Adi', absen: '1', skorAkhir: 80, totalPoin: 8, maksPoin: 10, jumlahBenar: 8, totalSoal: 10, butirBenar: [1], submittedAt: '2026-01-01' })],
    ['10. Valid submission passes', validateSubmissionCreate('qz1', 's1', { teacherUid: 't1' }, { id: 's1', quizId: 'qz1', teacherUid: 't1', examKey: 'uh1', nama: 'Adi', absen: '1', skorAkhir: 80, totalPoin: 8, maksPoin: 10, jumlahBenar: 8, totalSoal: 10, butirBenar: [1], submittedAt: 'SERVER_TIME' })],
  ];

  const failed = checks.filter(([, ok]) => !ok);
  if (failed.length > 0) {
    throw new Error(`Security checks failed: ${failed.map(([name]) => name).join(', ')}`);
  }
}

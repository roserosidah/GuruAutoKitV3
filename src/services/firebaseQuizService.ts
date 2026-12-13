import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase';
import type {
  AssessmentQuestion,
  ExamAnalysisKey,
  OnlineQuizSubmission,
  PublishedQuizData,
  TeacherRecapRow,
} from '../types';

function sanitizeQuestionForFirestore(q: AssessmentQuestion) {
  const clean: {
    nomor: number;
    bentuk: AssessmentQuestion['bentuk'];
    pertanyaan: string;
    teksArab?: string;
    opsi?: string[];
    skorMaks?: number;
  } = {
    nomor: Math.round(Number(q.nomor) || 1),
    bentuk: q.bentuk || 'PG',
    pertanyaan: String(q.pertanyaan || '').slice(0, 2000),
  };
  if (typeof q.teksArab === 'string' && q.teksArab.trim()) {
    clean.teksArab = q.teksArab.trim().slice(0, 2000);
  }
  if (Array.isArray(q.opsi) && q.opsi.length > 0) {
    clean.opsi = q.opsi.map((o) => String(o).slice(0, 500));
  }
  if (typeof q.skorMaks === 'number' && Number.isFinite(q.skorMaks)) {
    clean.skorMaks = Math.max(1, Math.round(q.skorMaks));
  }
  return clean;
}

export async function upsertTeacherProfile(
  user: User,
  schoolName?: string,
): Promise<void> {
  if (!user.emailVerified || !user.email) return;
  const path = `teachers/${user.uid}`;
  const ref = doc(db, 'teachers', user.uid);
  const displayName = (
    user.displayName ||
    user.email.split('@')[0] ||
    'Guru'
  ).slice(0, 150);
  const cleanSchool = (schoolName || '').trim().slice(0, 200);

  let existsSnap = false;
  try {
    const snap = await getDoc(ref);
    existsSnap = snap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  if (!existsSnap) {
    try {
      await setDoc(ref, {
        uid: user.uid,
        email: user.email,
        displayName,
        ...(cleanSchool ? { schoolName: cleanSchool } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  } else {
    try {
      await updateDoc(ref, {
        displayName,
        ...(cleanSchool ? { schoolName: cleanSchool } : {}),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }
}

export async function syncQuizToFirestore(
  user: User,
  params: {
    quizId: string;
    examKey: ExamAnalysisKey;
    judul: string;
    subtitle: string;
    namaSekolah: string;
    mapel: string;
    kelas: string;
    tahunAjaran: string;
    kkm: number;
    quizUrl: string;
    soal: AssessmentQuestion[];
  },
): Promise<void> {
  if (!user.emailVerified || params.soal.length === 0) return;

  const path = `quizzes/${params.quizId}`;
  const ref = doc(db, 'quizzes', params.quizId);

  const sanitizedSoal = params.soal.slice(0, 60).map(sanitizeQuestionForFirestore);
  const payloadMutable = {
    judul: params.judul.slice(0, 200) || 'Asesmen Online',
    subtitle: params.subtitle.slice(0, 300),
    namaSekolah: params.namaSekolah.slice(0, 200),
    mapel: params.mapel.slice(0, 150) || 'Mata Pelajaran',
    kelas: params.kelas.slice(0, 20) || '1',
    tahunAjaran: params.tahunAjaran.slice(0, 30),
    kkm: Math.max(0, Math.min(100, Math.round(Number(params.kkm) || 75))),
    quizUrl: params.quizUrl.slice(0, 400),
    soal: sanitizedSoal,
    updatedAt: serverTimestamp(),
  };

  let existingTeacherUid: string | null = null;
  let snapExists = false;
  try {
    const snap = await getDoc(ref);
    snapExists = snap.exists();
    if (snapExists) {
      existingTeacherUid = String(snap.data()?.teacherUid || '');
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  if (!snapExists) {
    try {
      await setDoc(ref, {
        quizId: params.quizId,
        teacherUid: user.uid,
        examKey: params.examKey,
        ...payloadMutable,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  } else if (existingTeacherUid === user.uid) {
    try {
      await updateDoc(ref, payloadMutable);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  } else {
    throw new Error(
      `ID soal ${params.quizId} sudah dimiliki akun guru lain. Gunakan tombol Generate Ulang atau Reset Hasil untuk membuat ID baru.`,
    );
  }
}

export async function fetchQuizFromFirestore(
  quizId: string,
): Promise<PublishedQuizData | null> {
  const path = `quizzes/${quizId}`;
  try {
    const snap = await getDoc(doc(db, 'quizzes', quizId));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      quizId: String(d.quizId || quizId),
      teacherUid: typeof d.teacherUid === 'string' ? d.teacherUid : undefined,
      examKey: (d.examKey || 'uh1') as ExamAnalysisKey,
      judul: String(d.judul || ''),
      subtitle: String(d.subtitle || ''),
      namaSekolah: String(d.namaSekolah || ''),
      mapel: String(d.mapel || ''),
      kelas: String(d.kelas || ''),
      tahunAjaran: String(d.tahunAjaran || ''),
      kkm: Number(d.kkm) || 75,
      soal: Array.isArray(d.soal) ? (d.soal as AssessmentQuestion[]) : [],
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveSubmissionToFirestore(
  quizId: string,
  teacherUid: string,
  examKey: ExamAnalysisKey,
  submission: OnlineQuizSubmission,
): Promise<void> {
  const cleanSubId = submission.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  const path = `quizzes/${quizId}/submissions/${cleanSubId}`;
  const cleanButir =
    Array.isArray(submission.butirBenar) && submission.butirBenar.length > 0
      ? submission.butirBenar.slice(0, 100).map((n) => (n ? 1 : 0))
      : [0];

  try {
    await setDoc(doc(db, 'quizzes', quizId, 'submissions', cleanSubId), {
      id: cleanSubId,
      quizId,
      teacherUid,
      examKey,
      nama: submission.nama.trim().slice(0, 120),
      absen: submission.absen.trim().slice(0, 20),
      skorAkhir: Math.max(0, Math.min(100, Number(submission.skorAkhir) || 0)),
      totalPoin: Math.max(0, Math.min(500, Number(submission.totalPoin) || 0)),
      maksPoin: Math.max(1, Math.min(500, Number(submission.maksPoin) || 1)),
      jumlahBenar: Math.max(0, Math.min(100, Math.round(Number(submission.jumlahBenar) || 0))),
      totalSoal: Math.max(1, Math.min(100, Math.round(Number(submission.totalSoal) || 1))),
      butirBenar: cleanButir,
      submittedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function loadTeacherRecap(
  teacherUid: string,
): Promise<TeacherRecapRow[]> {
  const quizzesPath = 'quizzes';
  let quizDocs;
  try {
    const q = query(
      collection(db, 'quizzes'),
      where('teacherUid', '==', teacherUid),
      limit(50),
    );
    quizDocs = await getDocs(q);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, quizzesPath);
  }

  const allRows: TeacherRecapRow[] = [];

  await Promise.all(
    quizDocs.docs.map(async (qDoc) => {
      const qData = qDoc.data();
      const subPath = `quizzes/${qDoc.id}/submissions`;
      try {
        const subQuery = query(
          collection(db, 'quizzes', qDoc.id, 'submissions'),
          where('teacherUid', '==', teacherUid),
          limit(200),
        );
        const subSnap = await getDocs(subQuery);
        for (const sDoc of subSnap.docs) {
          const s = sDoc.data();
          const ts = s.submittedAt as Timestamp | undefined;
          const submittedIso =
            ts && typeof ts.toDate === 'function'
              ? ts.toDate().toISOString()
              : new Date().toISOString();

          allRows.push({
            id: String(s.id || sDoc.id),
            quizId: String(s.quizId || qDoc.id),
            examKey: (s.examKey || qData.examKey || 'uh1') as ExamAnalysisKey,
            judulUjian: String(qData.judul || ''),
            mapel: String(qData.mapel || ''),
            kelas: String(qData.kelas || ''),
            kkm: Number(qData.kkm) || 75,
            nama: String(s.nama || ''),
            absen: String(s.absen || ''),
            skorAkhir: Number(s.skorAkhir) || 0,
            totalPoin: Number(s.totalPoin) || 0,
            maksPoin: Number(s.maksPoin) || 1,
            jumlahBenar: Number(s.jumlahBenar) || 0,
            totalSoal: Number(s.totalSoal) || 1,
            butirBenar: Array.isArray(s.butirBenar)
              ? s.butirBenar.map((n: unknown) => Number(n) || 0)
              : [],
            submittedAt: submittedIso,
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, subPath);
      }
    }),
  );

  allRows.sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  return allRows;
}

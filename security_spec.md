# Security Specification — GuruAutoKit Firestore

## 1. Data Invariants
1. A `TeacherProfile` at `/teachers/{teacherId}` contains teacher email PII and can ONLY be read or written by the verified Google user whose `request.auth.uid == teacherId` and `request.auth.token.email_verified == true`. Listing `/teachers` is strictly forbidden.
2. A `PublishedQuiz` at `/quizzes/{quizId}` never stores teacher email PII or plaintext `kunciJawaban`. Only verified teachers (`email_verified == true`) can create, update, delete, or list their own quizzes (`teacherUid == request.auth.uid`). Single-document `get` is permitted only with a validated `quizId` so students scanning QR codes can load the exam.
3. A `QuizSubmission` at `/quizzes/{quizId}/submissions/{submissionId}` cannot exist without a valid parent quiz at `/quizzes/{quizId}` (`exists(...)`), must match the parent quiz's `teacherUid` (`get(...).data.teacherUid`), enforces bounded scores (`0 <= skorAkhir <= 100`), bounded strings (`nama <= 120`, `absen <= 20`), server timestamp (`submittedAt == request.time`), and is immutable (`allow update: if false`). Only the owning teacher can read, list, or delete submissions.

## 2. The "Dirty Dozen" Payloads (All Must Fail)
1. Unauthenticated teacher profile read/write at `/teachers/uid1`.
2. Unverified email (`email_verified: false`) creating `/teachers/uid1` or `/quizzes/qz1`.
3. Spoofed `uid` (`data.uid != request.auth.uid`) in `/teachers/uid1`.
4. Shadow/ghost field injection (`isAdmin: true`) on `/teachers/uid1`, `/quizzes/qz1`, or `/quizzes/qz1/submissions/sub1`.
5. Oversized ID path poisoning (`quizId` length > 128 or invalid chars like `../foo`).
6. Blanket `list` query on `/teachers` or `/quizzes` without owner scope.
7. Spoofed `teacherUid` (`teacherUid != request.auth.uid`) when creating `/quizzes/qz1`.
8. Mutating immutable quiz fields (`teacherUid`, `quizId`, `examKey`, `createdAt`) on update.
9. Orphaned submission at `/quizzes/nonexistent/submissions/sub1`.
10. Mismatched `teacherUid` on submission (`incoming().teacherUid != parentQuiz.data.teacherUid`).
11. Out-of-bounds score (`skorAkhir: 999` or `-5`) or client-forged timestamp (`submittedAt != request.time`).
12. Student attempting to `get`, `list`, `update`, or `delete` submissions at `/quizzes/qz1/submissions/sub1`.

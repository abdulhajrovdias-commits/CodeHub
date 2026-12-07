-- CreateTable
CREATE TABLE "Exam" (
    "lessonId" INTEGER NOT NULL,
    "final" BOOLEAN NOT NULL,
    "rules" TEXT[],

    CONSTRAINT "Exam_pkey" PRIMARY KEY ("lessonId")
);

-- CreateTable
CREATE TABLE "ExamRun" (
    "id" SERIAL NOT NULL,
    "lessonId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "final" BOOLEAN NOT NULL,
    "rules" TEXT[],
    "started" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "attemptId" INTEGER,
    "ip" TEXT NOT NULL,
    "browser" TEXT NOT NULL,
    "actor" TEXT NOT NULL,
    "lastSeen" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExamRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExamEvent" (
    "id" SERIAL NOT NULL,
    "runId" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExamEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ExamRun_attemptId_key" ON "ExamRun"("attemptId");

-- CreateIndex
CREATE INDEX "ExamRun_lessonId_userId_idx" ON "ExamRun"("lessonId", "userId");

-- CreateIndex
CREATE INDEX "ExamEvent_runId_kind_createdAt_idx" ON "ExamEvent"("runId", "kind", "createdAt");

-- AddForeignKey
ALTER TABLE "Exam" ADD CONSTRAINT "Exam_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExamRun" ADD CONSTRAINT "ExamRun_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Exam"("lessonId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExamRun" ADD CONSTRAINT "ExamRun_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExamRun" ADD CONSTRAINT "ExamRun_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "Attempt"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExamEvent" ADD CONSTRAINT "ExamEvent_runId_fkey" FOREIGN KEY ("runId") REFERENCES "ExamRun"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX "ExamRun_active" ON "ExamRun" ("lessonId","userId") WHERE "attemptId" IS NULL;

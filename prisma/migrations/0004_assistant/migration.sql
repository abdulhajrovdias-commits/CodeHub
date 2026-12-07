CREATE TABLE "TutorMessage" (
 "id" SERIAL PRIMARY KEY,
 "userId" INTEGER NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "question" TEXT NOT NULL,
 "answer" TEXT NOT NULL,
 "source" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "TutorMessage_userId_id_idx" ON "TutorMessage"("userId","id");

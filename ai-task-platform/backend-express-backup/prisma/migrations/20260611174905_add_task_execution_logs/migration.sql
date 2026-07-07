-- CreateTable
CREATE TABLE "task_execution_logs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "logs" TEXT NOT NULL,
    "result" TEXT,
    "error" TEXT,
    "status" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "task_execution_logs_taskId_idx" ON "task_execution_logs"("taskId");

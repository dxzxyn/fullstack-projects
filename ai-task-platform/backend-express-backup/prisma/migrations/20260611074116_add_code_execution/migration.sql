-- CreateTable
CREATE TABLE "code_projects" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "language" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "code_projects_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "code_files" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "filename" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "testCode" TEXT,
    "lastExecutedAt" DATETIME,
    "executionCount" INTEGER NOT NULL DEFAULT 0,
    "projectId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "code_files_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "code_projects" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "code_executions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "success" BOOLEAN NOT NULL,
    "output" TEXT,
    "error" TEXT,
    "executionTime" INTEGER NOT NULL,
    "testResults" TEXT,
    "userId" TEXT NOT NULL,
    "fileId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "code_executions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "code_executions_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "code_files" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "code_projects_userId_idx" ON "code_projects"("userId");

-- CreateIndex
CREATE INDEX "code_files_projectId_idx" ON "code_files"("projectId");

-- CreateIndex
CREATE INDEX "code_executions_userId_idx" ON "code_executions"("userId");

-- CreateIndex
CREATE INDEX "code_executions_fileId_idx" ON "code_executions"("fileId");

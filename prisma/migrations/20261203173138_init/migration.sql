-- CreateTable
CREATE TABLE "setting" (
    "key" TEXT NOT NULL,
    "value" TEXT,
    "label" TEXT,
    "description" TEXT,

    CONSTRAINT "setting_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "label" (
    "key" TEXT NOT NULL,
    "text" TEXT NOT NULL,

    CONSTRAINT "label_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "location_level" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sort" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "location_level_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "location" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "levelId" INTEGER,
    "aliases" TEXT,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "location_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sector" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "owner" TEXT,
    "aliases" TEXT,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "sector_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unit" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "unit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "direction" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "higherIsBetter" BOOLEAN NOT NULL DEFAULT true,
    "sort" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "direction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plan_method" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "description" TEXT,
    "sort" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "plan_method_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "aggregation" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "sort" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "aggregation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "period_type" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "periodsPerYear" INTEGER NOT NULL,
    "deadlineDays" INTEGER NOT NULL DEFAULT 0,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "period_type_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "period_name" (
    "id" SERIAL NOT NULL,
    "periodTypeId" INTEGER NOT NULL,
    "number" INTEGER NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "period_name_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fiscal_year" (
    "id" SERIAL NOT NULL,
    "label" TEXT NOT NULL,
    "startDate" TEXT,
    "endDate" TEXT,
    "isCurrent" BOOLEAN NOT NULL DEFAULT false,
    "plansLocked" BOOLEAN NOT NULL DEFAULT false,
    "locked" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "fiscal_year_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rating_band" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "minPct" DOUBLE PRECISION NOT NULL,
    "color" TEXT NOT NULL,
    "sort" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "rating_band_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "check_rule" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "advice" TEXT,
    "param" DOUBLE PRECISION,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sort" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "check_rule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kpi" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "sectorId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "unitId" INTEGER,
    "directionId" INTEGER,
    "planMethodId" INTEGER,
    "aggregationId" INTEGER,
    "genderSplit" BOOLEAN NOT NULL DEFAULT false,
    "formula" TEXT,
    "dataSource" TEXT,
    "frequency" TEXT,
    "owner" TEXT,
    "notes" TEXT,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "kpi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kpi_location" (
    "kpiId" INTEGER NOT NULL,
    "locationId" INTEGER NOT NULL,

    CONSTRAINT "kpi_location_pkey" PRIMARY KEY ("kpiId","locationId")
);

-- CreateTable
CREATE TABLE "role" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "canAdmin" BOOLEAN NOT NULL DEFAULT false,
    "canEnter" BOOLEAN NOT NULL DEFAULT false,
    "canApprove" BOOLEAN NOT NULL DEFAULT false,
    "canImport" BOOLEAN NOT NULL DEFAULT false,
    "canViewAll" BOOLEAN NOT NULL DEFAULT false,
    "sort" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_user" (
    "id" SERIAL NOT NULL,
    "username" TEXT NOT NULL,
    "fullName" TEXT,
    "phone" TEXT,
    "passwordHash" TEXT NOT NULL,
    "roleId" INTEGER NOT NULL,
    "sectorId" INTEGER,
    "locationId" INTEGER,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "mustChangePw" BOOLEAN NOT NULL DEFAULT true,
    "lastLogin" TIMESTAMP(3),

    CONSTRAINT "app_user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plan" (
    "id" SERIAL NOT NULL,
    "fyId" INTEGER NOT NULL,
    "locationId" INTEGER NOT NULL,
    "kpiId" INTEGER NOT NULL,
    "annualPlan" DOUBLE PRECISION,
    "updatedBy" INTEGER,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "entry" (
    "id" SERIAL NOT NULL,
    "fyId" INTEGER NOT NULL,
    "periodTypeId" INTEGER NOT NULL,
    "periodNo" INTEGER NOT NULL,
    "locationId" INTEGER NOT NULL,
    "kpiId" INTEGER NOT NULL,
    "planOverride" DOUBLE PRECISION,
    "actual" DOUBLE PRECISION,
    "male" DOUBLE PRECISION,
    "female" DOUBLE PRECISION,
    "comment" TEXT,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "returnReason" TEXT,
    "createdBy" INTEGER,
    "updatedBy" INTEGER,
    "updatedAt" TIMESTAMP(3),
    "submittedBy" INTEGER,
    "submittedAt" TIMESTAMP(3),
    "approvedBy" INTEGER,
    "approvedAt" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "entry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit" (
    "id" SERIAL NOT NULL,
    "ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" INTEGER,
    "action" TEXT NOT NULL,
    "tableName" TEXT,
    "rowId" INTEGER,
    "detail" TEXT,

    CONSTRAINT "audit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "login_fail" (
    "id" SERIAL NOT NULL,
    "username" TEXT NOT NULL,
    "ip" TEXT,
    "ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "login_fail_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "import_pending" (
    "token" TEXT NOT NULL,
    "userId" INTEGER NOT NULL,
    "payload" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "import_pending_pkey" PRIMARY KEY ("token")
);

-- CreateIndex
CREATE UNIQUE INDEX "location_level_code_key" ON "location_level"("code");

-- CreateIndex
CREATE UNIQUE INDEX "location_code_key" ON "location"("code");

-- CreateIndex
CREATE UNIQUE INDEX "location_name_key" ON "location"("name");

-- CreateIndex
CREATE UNIQUE INDEX "sector_code_key" ON "sector"("code");

-- CreateIndex
CREATE UNIQUE INDEX "sector_name_key" ON "sector"("name");

-- CreateIndex
CREATE UNIQUE INDEX "unit_name_key" ON "unit"("name");

-- CreateIndex
CREATE UNIQUE INDEX "direction_name_key" ON "direction"("name");

-- CreateIndex
CREATE UNIQUE INDEX "plan_method_name_key" ON "plan_method"("name");

-- CreateIndex
CREATE UNIQUE INDEX "aggregation_name_key" ON "aggregation"("name");

-- CreateIndex
CREATE UNIQUE INDEX "period_type_name_key" ON "period_type"("name");

-- CreateIndex
CREATE UNIQUE INDEX "period_name_periodTypeId_number_key" ON "period_name"("periodTypeId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "fiscal_year_label_key" ON "fiscal_year"("label");

-- CreateIndex
CREATE UNIQUE INDEX "rating_band_name_key" ON "rating_band"("name");

-- CreateIndex
CREATE UNIQUE INDEX "check_rule_code_key" ON "check_rule"("code");

-- CreateIndex
CREATE UNIQUE INDEX "kpi_code_key" ON "kpi"("code");

-- CreateIndex
CREATE UNIQUE INDEX "role_name_key" ON "role"("name");

-- CreateIndex
CREATE UNIQUE INDEX "app_user_username_key" ON "app_user"("username");

-- CreateIndex
CREATE UNIQUE INDEX "plan_fyId_locationId_kpiId_key" ON "plan"("fyId", "locationId", "kpiId");

-- CreateIndex
CREATE INDEX "entry_fyId_periodTypeId_periodNo_idx" ON "entry"("fyId", "periodTypeId", "periodNo");

-- CreateIndex
CREATE UNIQUE INDEX "entry_fyId_periodTypeId_periodNo_locationId_kpiId_key" ON "entry"("fyId", "periodTypeId", "periodNo", "locationId", "kpiId");

-- CreateIndex
CREATE INDEX "login_fail_username_ts_idx" ON "login_fail"("username", "ts");

-- AddForeignKey
ALTER TABLE "location" ADD CONSTRAINT "location_levelId_fkey" FOREIGN KEY ("levelId") REFERENCES "location_level"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "period_name" ADD CONSTRAINT "period_name_periodTypeId_fkey" FOREIGN KEY ("periodTypeId") REFERENCES "period_type"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kpi" ADD CONSTRAINT "kpi_sectorId_fkey" FOREIGN KEY ("sectorId") REFERENCES "sector"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kpi" ADD CONSTRAINT "kpi_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "unit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kpi" ADD CONSTRAINT "kpi_directionId_fkey" FOREIGN KEY ("directionId") REFERENCES "direction"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kpi" ADD CONSTRAINT "kpi_planMethodId_fkey" FOREIGN KEY ("planMethodId") REFERENCES "plan_method"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kpi" ADD CONSTRAINT "kpi_aggregationId_fkey" FOREIGN KEY ("aggregationId") REFERENCES "aggregation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kpi_location" ADD CONSTRAINT "kpi_location_kpiId_fkey" FOREIGN KEY ("kpiId") REFERENCES "kpi"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kpi_location" ADD CONSTRAINT "kpi_location_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "location"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "app_user" ADD CONSTRAINT "app_user_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "app_user" ADD CONSTRAINT "app_user_sectorId_fkey" FOREIGN KEY ("sectorId") REFERENCES "sector"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "app_user" ADD CONSTRAINT "app_user_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan" ADD CONSTRAINT "plan_fyId_fkey" FOREIGN KEY ("fyId") REFERENCES "fiscal_year"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan" ADD CONSTRAINT "plan_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan" ADD CONSTRAINT "plan_kpiId_fkey" FOREIGN KEY ("kpiId") REFERENCES "kpi"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entry" ADD CONSTRAINT "entry_fyId_fkey" FOREIGN KEY ("fyId") REFERENCES "fiscal_year"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entry" ADD CONSTRAINT "entry_periodTypeId_fkey" FOREIGN KEY ("periodTypeId") REFERENCES "period_type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entry" ADD CONSTRAINT "entry_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entry" ADD CONSTRAINT "entry_kpiId_fkey" FOREIGN KEY ("kpiId") REFERENCES "kpi"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

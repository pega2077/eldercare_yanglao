-- CreateTable
CREATE TABLE "org_institution" (
    "id" BIGSERIAL NOT NULL,
    "parent_id" BIGINT,
    "org_type" VARCHAR(16) NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "short_name" VARCHAR(50),
    "contact_name" VARCHAR(50),
    "phone" VARCHAR(30),
    "address" VARCHAR(200),
    "status" VARCHAR(16) NOT NULL DEFAULT 'enabled',
    "sort_no" INTEGER NOT NULL DEFAULT 0,
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "org_institution_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sys_user" (
    "id" BIGSERIAL NOT NULL,
    "username" VARCHAR(64) NOT NULL,
    "password_hash" VARCHAR(200) NOT NULL,
    "display_name" VARCHAR(50) NOT NULL,
    "phone" VARCHAR(30),
    "email" VARCHAR(100),
    "employee_id" BIGINT,
    "default_org_id" BIGINT,
    "status" VARCHAR(16) NOT NULL DEFAULT 'enabled',
    "last_login_at" TIMESTAMPTZ(6),
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "sys_user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sys_role" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT,
    "code" VARCHAR(64) NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "data_scope" VARCHAR(16) NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'enabled',
    "remark" VARCHAR(200),
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "sys_role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sys_permission" (
    "id" BIGSERIAL NOT NULL,
    "parent_id" BIGINT,
    "code" VARCHAR(80) NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "perm_type" VARCHAR(16) NOT NULL,
    "module" VARCHAR(32) NOT NULL,
    "sort_no" INTEGER NOT NULL DEFAULT 0,
    "status" VARCHAR(16) NOT NULL DEFAULT 'enabled',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "sys_permission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sys_user_role" (
    "id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,
    "role_id" BIGINT NOT NULL,
    "org_id" BIGINT NOT NULL,
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "sys_user_role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sys_role_permission" (
    "id" BIGSERIAL NOT NULL,
    "role_id" BIGINT NOT NULL,
    "permission_id" BIGINT NOT NULL,
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "sys_role_permission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sys_user_org_scope" (
    "id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,
    "org_id" BIGINT NOT NULL,
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "sys_user_org_scope_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sys_dict_type" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT,
    "code" VARCHAR(64) NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "remark" VARCHAR(200),
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "sys_dict_type_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sys_dict_item" (
    "id" BIGSERIAL NOT NULL,
    "type_id" BIGINT NOT NULL,
    "org_id" BIGINT,
    "item_code" VARCHAR(32) NOT NULL,
    "item_label" VARCHAR(50) NOT NULL,
    "sort_no" INTEGER NOT NULL DEFAULT 0,
    "status" VARCHAR(16) NOT NULL DEFAULT 'enabled',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "sys_dict_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sys_operation_log" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT,
    "user_id" BIGINT,
    "module" VARCHAR(32) NOT NULL,
    "action" VARCHAR(32) NOT NULL,
    "biz_type" VARCHAR(32),
    "biz_id" BIGINT,
    "summary" VARCHAR(500),
    "reason" VARCHAR(200),
    "ip" VARCHAR(64),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sys_operation_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sys_attachment" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "biz_type" VARCHAR(32) NOT NULL,
    "biz_id" BIGINT NOT NULL,
    "file_name" VARCHAR(200) NOT NULL,
    "file_url" VARCHAR(500) NOT NULL,
    "file_size" BIGINT NOT NULL DEFAULT 0,
    "mime_type" VARCHAR(80),
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "sys_attachment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sys_reminder" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "remind_type" VARCHAR(32) NOT NULL,
    "biz_type" VARCHAR(32) NOT NULL,
    "biz_id" BIGINT NOT NULL,
    "title" VARCHAR(100) NOT NULL,
    "content" VARCHAR(500),
    "remind_at" TIMESTAMPTZ(6) NOT NULL,
    "target_user_id" BIGINT,
    "status" VARCHAR(16) NOT NULL DEFAULT 'pending',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "sys_reminder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hr_department" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "parent_id" BIGINT,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'enabled',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "hr_department_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hr_position" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "duties" VARCHAR(500),
    "status" VARCHAR(16) NOT NULL DEFAULT 'enabled',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "hr_position_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hr_employee" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "dept_id" BIGINT,
    "position_id" BIGINT,
    "emp_no" VARCHAR(32) NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "gender" VARCHAR(16),
    "id_card" VARCHAR(32),
    "phone" VARCHAR(30),
    "hire_date" DATE,
    "leave_date" DATE,
    "qualification" VARCHAR(200),
    "status" VARCHAR(16) NOT NULL DEFAULT 'active',
    "user_id" BIGINT,
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "hr_employee_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rcp_consultation" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "consult_no" VARCHAR(32) NOT NULL,
    "consult_at" TIMESTAMPTZ(6) NOT NULL,
    "channel" VARCHAR(32),
    "consultant_name" VARCHAR(50) NOT NULL,
    "phone" VARCHAR(30),
    "relation_to_elder" VARCHAR(32),
    "elder_name" VARCHAR(50),
    "elder_id" BIGINT,
    "intent_room_type_id" BIGINT,
    "expected_date" DATE,
    "receptionist_id" BIGINT,
    "result" VARCHAR(32),
    "next_contact_at" TIMESTAMPTZ(6),
    "stop_contact" BOOLEAN NOT NULL DEFAULT false,
    "remark" VARCHAR(500),
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "rcp_consultation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rcp_visit" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "visit_no" VARCHAR(32) NOT NULL,
    "visitor_name" VARCHAR(50) NOT NULL,
    "phone" VARCHAR(30),
    "id_card" VARCHAR(32),
    "elder_id" BIGINT,
    "relation_to_elder" VARCHAR(32),
    "purpose" VARCHAR(200),
    "arrive_at" TIMESTAMPTZ(6) NOT NULL,
    "leave_at" TIMESTAMPTZ(6),
    "companion_count" INTEGER NOT NULL DEFAULT 1,
    "receptionist_id" BIGINT,
    "appointment_id" BIGINT,
    "status" VARCHAR(16) NOT NULL DEFAULT 'arrived',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "rcp_visit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rcp_appointment" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "appt_no" VARCHAR(32) NOT NULL,
    "appt_type" VARCHAR(16) NOT NULL,
    "visitor_name" VARCHAR(50) NOT NULL,
    "phone" VARCHAR(30),
    "elder_id" BIGINT,
    "appt_date" DATE NOT NULL,
    "time_slot" VARCHAR(32),
    "people_count" INTEGER NOT NULL DEFAULT 1,
    "status" VARCHAR(16) NOT NULL DEFAULT 'pending',
    "consult_id" BIGINT,
    "remark" VARCHAR(500),
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "rcp_appointment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eld_elder" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "group_id" BIGINT NOT NULL,
    "archive_no" VARCHAR(32) NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "gender" VARCHAR(16),
    "birth_date" DATE,
    "id_card" VARCHAR(32),
    "nation" VARCHAR(32),
    "marital_status" VARCHAR(16),
    "address" VARCHAR(200),
    "phone" VARCHAR(30),
    "photo_url" VARCHAR(500),
    "care_level_id" BIGINT,
    "allergy" VARCHAR(500),
    "blood_type" VARCHAR(8),
    "status" VARCHAR(16) NOT NULL DEFAULT 'prospect',
    "missing_contact_reason" VARCHAR(200),
    "remark" VARCHAR(500),
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "eld_elder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eld_contact" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "elder_id" BIGINT NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "relation" VARCHAR(32),
    "phone" VARCHAR(30),
    "address" VARCHAR(200),
    "is_emergency" BOOLEAN NOT NULL DEFAULT false,
    "is_guardian" BOOLEAN NOT NULL DEFAULT false,
    "sort_no" INTEGER NOT NULL DEFAULT 0,
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "eld_contact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eld_medical_record" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "elder_id" BIGINT NOT NULL,
    "record_date" DATE NOT NULL,
    "hospital" VARCHAR(100),
    "diagnosis" VARCHAR(200),
    "doctor_name" VARCHAR(50),
    "content" TEXT,
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "eld_medical_record_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eld_prescription" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "elder_id" BIGINT NOT NULL,
    "rx_no" VARCHAR(32) NOT NULL,
    "rx_date" DATE NOT NULL,
    "hospital" VARCHAR(100),
    "doctor_name" VARCHAR(50),
    "valid_from" DATE,
    "valid_to" DATE,
    "status" VARCHAR(16) NOT NULL DEFAULT 'active',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "eld_prescription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eld_prescription_item" (
    "id" BIGSERIAL NOT NULL,
    "prescription_id" BIGINT NOT NULL,
    "drug_name" VARCHAR(100) NOT NULL,
    "spec" VARCHAR(50),
    "dosage" VARCHAR(50),
    "frequency" VARCHAR(50),
    "route" VARCHAR(32),
    "days" INTEGER,
    "remark" VARCHAR(200),

    CONSTRAINT "eld_prescription_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eld_life_event" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "elder_id" BIGINT NOT NULL,
    "event_date" DATE NOT NULL,
    "event_type" VARCHAR(32) NOT NULL,
    "title" VARCHAR(100) NOT NULL,
    "content" TEXT,
    "recorder_id" BIGINT,
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "eld_life_event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eld_exam_item" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "unit" VARCHAR(16),
    "ref_range" VARCHAR(50),
    "status" VARCHAR(16) NOT NULL DEFAULT 'enabled',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "eld_exam_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eld_exam_record" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "elder_id" BIGINT NOT NULL,
    "exam_date" DATE NOT NULL,
    "hospital" VARCHAR(100),
    "conclusion" VARCHAR(500),
    "examiner" VARCHAR(50),
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "eld_exam_record_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eld_exam_result" (
    "id" BIGSERIAL NOT NULL,
    "record_id" BIGINT NOT NULL,
    "exam_item_id" BIGINT NOT NULL,
    "result_value" VARCHAR(50),
    "abnormal" BOOLEAN NOT NULL DEFAULT false,
    "remark" VARCHAR(200),

    CONSTRAINT "eld_exam_result_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bed_building" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "sort_no" INTEGER NOT NULL DEFAULT 0,
    "status" VARCHAR(16) NOT NULL DEFAULT 'enabled',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "bed_building_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bed_floor" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "building_id" BIGINT NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "sort_no" INTEGER NOT NULL DEFAULT 0,
    "status" VARCHAR(16) NOT NULL DEFAULT 'enabled',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "bed_floor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bed_room_type" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "bed_count" INTEGER NOT NULL DEFAULT 1,
    "area_sqm" DECIMAL(8,2),
    "remark" VARCHAR(200),
    "status" VARCHAR(16) NOT NULL DEFAULT 'enabled',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "bed_room_type_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bed_room" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "floor_id" BIGINT NOT NULL,
    "room_type_id" BIGINT,
    "room_no" VARCHAR(32) NOT NULL,
    "orientation" VARCHAR(16),
    "status" VARCHAR(16) NOT NULL DEFAULT 'enabled',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "bed_room_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bed_bed" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "room_id" BIGINT NOT NULL,
    "bed_no" VARCHAR(32) NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'vacant',
    "elder_id" BIGINT,
    "disable_reason" VARCHAR(200),
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "bed_bed_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bed_status_log" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "bed_id" BIGINT NOT NULL,
    "from_status" VARCHAR(16),
    "to_status" VARCHAR(16) NOT NULL,
    "reason" VARCHAR(200),
    "biz_type" VARCHAR(32),
    "biz_id" BIGINT,
    "operator_id" BIGINT,
    "changed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bed_status_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chk_reservation" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "reservation_no" VARCHAR(32) NOT NULL,
    "elder_id" BIGINT,
    "elder_name" VARCHAR(50),
    "phone" VARCHAR(30),
    "contact_name" VARCHAR(50),
    "intent_room_type_id" BIGINT,
    "expected_date" DATE,
    "source" VARCHAR(32),
    "consult_id" BIGINT,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "status" VARCHAR(16) NOT NULL DEFAULT 'applied',
    "remark" VARCHAR(500),
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "chk_reservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chk_assess_scale" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "version_no" INTEGER NOT NULL DEFAULT 1,
    "status" VARCHAR(16) NOT NULL DEFAULT 'enabled',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "chk_assess_scale_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chk_assess_scale_item" (
    "id" BIGSERIAL NOT NULL,
    "scale_id" BIGINT NOT NULL,
    "item_no" VARCHAR(16) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "options" JSONB,
    "score_rule" JSONB,
    "sort_no" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "chk_assess_scale_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chk_assessment" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "reservation_id" BIGINT,
    "elder_id" BIGINT NOT NULL,
    "admission_id" BIGINT,
    "scale_id" BIGINT NOT NULL,
    "assessor_id" BIGINT,
    "assess_date" DATE NOT NULL,
    "answers" JSONB,
    "total_score" DECIMAL(8,2),
    "result_level" VARCHAR(32),
    "suggested_care_level_id" BIGINT,
    "next_assess_date" DATE,
    "status" VARCHAR(16) NOT NULL DEFAULT 'draft',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "chk_assessment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chk_waiting_queue" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "reservation_id" BIGINT NOT NULL,
    "queue_no" INTEGER NOT NULL,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "queued_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "invite_until" TIMESTAMPTZ(6),
    "status" VARCHAR(16) NOT NULL DEFAULT 'queued',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "chk_waiting_queue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chk_bed_hold" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "reservation_id" BIGINT NOT NULL,
    "bed_id" BIGINT NOT NULL,
    "hold_from" TIMESTAMPTZ(6) NOT NULL,
    "hold_until" TIMESTAMPTZ(6) NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'holding',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "chk_bed_hold_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chk_admission" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "admission_no" VARCHAR(32) NOT NULL,
    "elder_id" BIGINT NOT NULL,
    "reservation_id" BIGINT,
    "bed_id" BIGINT NOT NULL,
    "care_level_id" BIGINT,
    "admit_date" DATE NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'pending',
    "missing_contact_reason" VARCHAR(200),
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "chk_admission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chk_bed_change" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "admission_id" BIGINT NOT NULL,
    "from_bed_id" BIGINT NOT NULL,
    "to_bed_id" BIGINT NOT NULL,
    "change_date" DATE NOT NULL,
    "reason" VARCHAR(200),
    "operator_id" BIGINT,
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "chk_bed_change_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chk_discharge" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "admission_id" BIGINT NOT NULL,
    "discharge_date" DATE NOT NULL,
    "reason" VARCHAR(200),
    "checklist" JSONB,
    "status" VARCHAR(16) NOT NULL DEFAULT 'confirmed',
    "operator_id" BIGINT,
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "chk_discharge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chk_contract" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "admission_id" BIGINT NOT NULL,
    "contract_no" VARCHAR(32) NOT NULL,
    "sign_date" DATE,
    "start_date" DATE NOT NULL,
    "end_date" DATE,
    "signer_name" VARCHAR(50),
    "care_level_id" BIGINT,
    "fee_snapshot" JSONB,
    "status" VARCHAR(16) NOT NULL DEFAULT 'active',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "chk_contract_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care_level" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "description" VARCHAR(200),
    "sort_no" INTEGER NOT NULL DEFAULT 0,
    "status" VARCHAR(16) NOT NULL DEFAULT 'enabled',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "care_level_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care_item" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "category" VARCHAR(32),
    "default_frequency" VARCHAR(50),
    "chargeable" BOOLEAN NOT NULL DEFAULT false,
    "fee_item_id" BIGINT,
    "status" VARCHAR(16) NOT NULL DEFAULT 'enabled',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "care_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care_shift" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "start_time" TIME(6) NOT NULL,
    "end_time" TIME(6) NOT NULL,
    "cross_midnight" BOOLEAN NOT NULL DEFAULT false,
    "status" VARCHAR(16) NOT NULL DEFAULT 'enabled',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "care_shift_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care_schedule" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "schedule_date" DATE NOT NULL,
    "shift_id" BIGINT NOT NULL,
    "employee_id" BIGINT NOT NULL,
    "floor_id" BIGINT,
    "substitute_for" BIGINT,
    "adjust_reason" VARCHAR(200),
    "status" VARCHAR(16) NOT NULL DEFAULT 'published',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "care_schedule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care_assignment" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "elder_id" BIGINT NOT NULL,
    "employee_id" BIGINT NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE,
    "assign_role" VARCHAR(16) NOT NULL DEFAULT 'primary',
    "status" VARCHAR(16) NOT NULL DEFAULT 'active',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "care_assignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care_plan" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "admission_id" BIGINT NOT NULL,
    "elder_id" BIGINT NOT NULL,
    "version_no" INTEGER NOT NULL DEFAULT 1,
    "care_level_id" BIGINT,
    "effective_from" DATE NOT NULL,
    "effective_to" DATE,
    "status" VARCHAR(16) NOT NULL DEFAULT 'active',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "care_plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care_plan_item" (
    "id" BIGSERIAL NOT NULL,
    "plan_id" BIGINT NOT NULL,
    "care_item_id" BIGINT NOT NULL,
    "frequency" VARCHAR(50),
    "time_slot" VARCHAR(32),
    "executor_role" VARCHAR(32),
    "requirement" VARCHAR(500),

    CONSTRAINT "care_plan_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care_task" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "plan_id" BIGINT,
    "plan_item_id" BIGINT,
    "admission_id" BIGINT NOT NULL,
    "elder_id" BIGINT NOT NULL,
    "bed_id" BIGINT,
    "schedule_date" DATE NOT NULL,
    "shift_id" BIGINT,
    "assignee_id" BIGINT,
    "due_time" TIMESTAMPTZ(6),
    "status" VARCHAR(16) NOT NULL DEFAULT 'pending',
    "skip_reason" VARCHAR(200),
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "care_task_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care_record" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "task_id" BIGINT NOT NULL,
    "elder_id" BIGINT NOT NULL,
    "executor_id" BIGINT,
    "executed_at" TIMESTAMPTZ(6),
    "recorded_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "result" VARCHAR(16) NOT NULL,
    "remark" VARCHAR(500),
    "corrects_id" BIGINT,
    "correct_reason" VARCHAR(200),
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "care_record_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care_leave" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "admission_id" BIGINT NOT NULL,
    "leave_type" VARCHAR(32) NOT NULL,
    "start_at" TIMESTAMPTZ(6) NOT NULL,
    "expected_return_at" TIMESTAMPTZ(6),
    "actual_return_at" TIMESTAMPTZ(6),
    "keep_bed" BOOLEAN NOT NULL DEFAULT true,
    "reason" VARCHAR(200),
    "status" VARCHAR(16) NOT NULL DEFAULT 'pending',
    "approver_id" BIGINT,
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "care_leave_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care_change" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "admission_id" BIGINT NOT NULL,
    "change_type" VARCHAR(16) NOT NULL,
    "before_data" JSONB,
    "after_data" JSONB,
    "effective_date" DATE NOT NULL,
    "reason" VARCHAR(200),
    "status" VARCHAR(16) NOT NULL DEFAULT 'draft',
    "approver_id" BIGINT,
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "care_change_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care_service_record" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "admission_id" BIGINT NOT NULL,
    "elder_id" BIGINT NOT NULL,
    "care_item_id" BIGINT NOT NULL,
    "service_at" TIMESTAMPTZ(6) NOT NULL,
    "quantity" DECIMAL(10,2) NOT NULL DEFAULT 1,
    "executor_id" BIGINT,
    "chargeable" BOOLEAN NOT NULL DEFAULT false,
    "bill_item_id" BIGINT,
    "remark" VARCHAR(200),
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "care_service_record_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care_handover" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "shift_date" DATE NOT NULL,
    "from_shift_id" BIGINT NOT NULL,
    "to_shift_id" BIGINT NOT NULL,
    "from_employee_id" BIGINT NOT NULL,
    "to_employee_id" BIGINT,
    "summary" VARCHAR(1000),
    "status" VARCHAR(16) NOT NULL DEFAULT 'draft',
    "confirmed_at" TIMESTAMPTZ(6),
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "care_handover_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care_handover_item" (
    "id" BIGSERIAL NOT NULL,
    "handover_id" BIGINT NOT NULL,
    "item_type" VARCHAR(16) NOT NULL,
    "biz_id" BIGINT,
    "content" VARCHAR(500),
    "next_action" VARCHAR(200),
    "confirmed" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "care_handover_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "med_drug" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "spec" VARCHAR(50),
    "unit" VARCHAR(16) NOT NULL,
    "manufacturer" VARCHAR(100),
    "drug_type" VARCHAR(32),
    "alert_qty" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "status" VARCHAR(16) NOT NULL DEFAULT 'enabled',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "med_drug_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "med_warehouse" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "wh_type" VARCHAR(16) NOT NULL,
    "manager_id" BIGINT,
    "status" VARCHAR(16) NOT NULL DEFAULT 'enabled',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "med_warehouse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "med_stock" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "warehouse_id" BIGINT NOT NULL,
    "drug_id" BIGINT NOT NULL,
    "batch_no" VARCHAR(32) NOT NULL,
    "expire_date" DATE NOT NULL,
    "qty" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "unit_cost" DECIMAL(12,4),
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "med_stock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "med_stock_bill" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "bill_no" VARCHAR(32) NOT NULL,
    "bill_type" VARCHAR(16) NOT NULL,
    "from_warehouse_id" BIGINT,
    "to_warehouse_id" BIGINT,
    "biz_date" DATE NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'draft',
    "operator_id" BIGINT,
    "remark" VARCHAR(200),
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "med_stock_bill_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "med_stock_bill_item" (
    "id" BIGSERIAL NOT NULL,
    "bill_id" BIGINT NOT NULL,
    "drug_id" BIGINT NOT NULL,
    "batch_no" VARCHAR(32) NOT NULL,
    "expire_date" DATE,
    "qty" DECIMAL(12,3) NOT NULL,
    "unit_cost" DECIMAL(12,4),

    CONSTRAINT "med_stock_bill_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "med_own_drug" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "elder_id" BIGINT NOT NULL,
    "admission_id" BIGINT,
    "drug_name" VARCHAR(100) NOT NULL,
    "spec" VARCHAR(50),
    "batch_no" VARCHAR(32),
    "expire_date" DATE,
    "qty_remain" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "location" VARCHAR(50),
    "source_person" VARCHAR(50),
    "received_by" BIGINT,
    "received_at" TIMESTAMPTZ(6),
    "status" VARCHAR(16) NOT NULL DEFAULT 'active',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "med_own_drug_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "med_own_drug_txn" (
    "id" BIGSERIAL NOT NULL,
    "own_drug_id" BIGINT NOT NULL,
    "txn_type" VARCHAR(16) NOT NULL,
    "qty" DECIMAL(12,3) NOT NULL,
    "operator_id" BIGINT,
    "txn_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "remark" VARCHAR(200),

    CONSTRAINT "med_own_drug_txn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "med_order" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "elder_id" BIGINT NOT NULL,
    "admission_id" BIGINT,
    "prescription_id" BIGINT,
    "order_no" VARCHAR(32) NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE,
    "status" VARCHAR(16) NOT NULL DEFAULT 'active',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "med_order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "med_order_item" (
    "id" BIGSERIAL NOT NULL,
    "order_id" BIGINT NOT NULL,
    "drug_source" VARCHAR(16) NOT NULL,
    "drug_id" BIGINT,
    "own_drug_id" BIGINT,
    "drug_name" VARCHAR(100) NOT NULL,
    "spec" VARCHAR(50),
    "dosage" VARCHAR(50),
    "frequency" VARCHAR(50),
    "route" VARCHAR(32),
    "time_points" VARCHAR(100),
    "status" VARCHAR(16) NOT NULL DEFAULT 'active',

    CONSTRAINT "med_order_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "med_dispense" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "order_item_id" BIGINT NOT NULL,
    "plan_time" TIMESTAMPTZ(6),
    "actual_time" TIMESTAMPTZ(6),
    "qty" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "dispenser_id" BIGINT,
    "result" VARCHAR(16) NOT NULL,
    "remark" VARCHAR(200),
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "med_dispense_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "med_reminder_rule" (
    "id" BIGSERIAL NOT NULL,
    "order_item_id" BIGINT NOT NULL,
    "remind_times" VARCHAR(100),
    "advance_minutes" INTEGER NOT NULL DEFAULT 0,
    "enabled" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "med_reminder_rule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fee_item" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "category" VARCHAR(16) NOT NULL,
    "charge_cycle" VARCHAR(16) NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'enabled',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "fee_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fee_standard" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "fee_item_id" BIGINT NOT NULL,
    "room_type_id" BIGINT,
    "care_level_id" BIGINT,
    "price" DECIMAL(12,2) NOT NULL,
    "effective_from" DATE NOT NULL,
    "effective_to" DATE,
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "fee_standard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fee_elder_plan" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "admission_id" BIGINT NOT NULL,
    "fee_item_id" BIGINT NOT NULL,
    "price" DECIMAL(12,2) NOT NULL,
    "charge_cycle" VARCHAR(16) NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE,
    "source" VARCHAR(32),
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "fee_elder_plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fee_account" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "elder_id" BIGINT NOT NULL,
    "admission_id" BIGINT NOT NULL,
    "balance" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "fee_account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fee_account_txn" (
    "id" BIGSERIAL NOT NULL,
    "account_id" BIGINT NOT NULL,
    "txn_type" VARCHAR(32) NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "direction" VARCHAR(8) NOT NULL,
    "biz_type" VARCHAR(32),
    "biz_id" BIGINT,
    "txn_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "operator_id" BIGINT,
    "remark" VARCHAR(200),

    CONSTRAINT "fee_account_txn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fee_deposit" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "admission_id" BIGINT NOT NULL,
    "amount_required" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "amount_balance" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "status" VARCHAR(16) NOT NULL DEFAULT 'open',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "fee_deposit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fee_deposit_txn" (
    "id" BIGSERIAL NOT NULL,
    "deposit_id" BIGINT NOT NULL,
    "txn_type" VARCHAR(16) NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "txn_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "operator_id" BIGINT,
    "remark" VARCHAR(200),

    CONSTRAINT "fee_deposit_txn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fee_bill" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "admission_id" BIGINT NOT NULL,
    "bill_no" VARCHAR(32) NOT NULL,
    "period" CHAR(7) NOT NULL,
    "total_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "paid_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "status" VARCHAR(16) NOT NULL DEFAULT 'draft',
    "due_date" DATE,
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "fee_bill_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fee_bill_item" (
    "id" BIGSERIAL NOT NULL,
    "bill_id" BIGINT NOT NULL,
    "fee_item_id" BIGINT,
    "source_type" VARCHAR(32),
    "source_id" BIGINT,
    "amount" DECIMAL(12,2) NOT NULL,
    "period_start" DATE,
    "period_end" DATE,
    "remark" VARCHAR(200),
    "adjusts_item_id" BIGINT,

    CONSTRAINT "fee_bill_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fee_payment" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "admission_id" BIGINT NOT NULL,
    "bill_id" BIGINT,
    "pay_no" VARCHAR(32) NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "pay_method" VARCHAR(16) NOT NULL,
    "pay_at" TIMESTAMPTZ(6) NOT NULL,
    "operator_id" BIGINT,
    "status" VARCHAR(16) NOT NULL DEFAULT 'confirmed',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "fee_payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fee_refund" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "admission_id" BIGINT NOT NULL,
    "payment_id" BIGINT,
    "amount" DECIMAL(12,2) NOT NULL,
    "reason" VARCHAR(200),
    "refund_at" TIMESTAMPTZ(6),
    "status" VARCHAR(16) NOT NULL DEFAULT 'confirmed',
    "operator_id" BIGINT,
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "fee_refund_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fee_settlement" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "admission_id" BIGINT NOT NULL,
    "discharge_id" BIGINT,
    "settle_date" DATE NOT NULL,
    "total_due" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "total_paid" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "deposit_refund" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "balance_due" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "status" VARCHAR(16) NOT NULL DEFAULT 'open',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "fee_settlement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fee_notice" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "admission_id" BIGINT NOT NULL,
    "bill_id" BIGINT,
    "notice_no" VARCHAR(32) NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "due_date" DATE,
    "channel" VARCHAR(16),
    "sent_at" TIMESTAMPTZ(6),
    "status" VARCHAR(16) NOT NULL DEFAULT 'draft',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "fee_notice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diet_dish" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "meal_category" VARCHAR(16),
    "price" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "status" VARCHAR(16) NOT NULL DEFAULT 'enabled',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "diet_dish_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diet_nutrient" (
    "id" BIGSERIAL NOT NULL,
    "dish_id" BIGINT NOT NULL,
    "nutrient_name" VARCHAR(32) NOT NULL,
    "amount" DECIMAL(10,3) NOT NULL,
    "unit" VARCHAR(16) NOT NULL,

    CONSTRAINT "diet_nutrient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diet_menu" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "menu_date" DATE NOT NULL,
    "meal_type" VARCHAR(16) NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'draft',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "diet_menu_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diet_menu_item" (
    "id" BIGSERIAL NOT NULL,
    "menu_id" BIGINT NOT NULL,
    "dish_id" BIGINT NOT NULL,
    "sort_no" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "diet_menu_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diet_elder_plan" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "elder_id" BIGINT NOT NULL,
    "admission_id" BIGINT,
    "diet_type" VARCHAR(32) NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE,
    "remark" VARCHAR(200),
    "status" VARCHAR(16) NOT NULL DEFAULT 'active',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "diet_elder_plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diet_taboo" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "elder_id" BIGINT NOT NULL,
    "taboo_type" VARCHAR(32) NOT NULL,
    "content" VARCHAR(200) NOT NULL,
    "severity" VARCHAR(16),
    "start_date" DATE,
    "end_date" DATE,
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "diet_taboo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diet_meal_order" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "menu_id" BIGINT,
    "elder_id" BIGINT NOT NULL,
    "admission_id" BIGINT,
    "bed_id" BIGINT,
    "dish_id" BIGINT NOT NULL,
    "qty" DECIMAL(10,2) NOT NULL DEFAULT 1,
    "source" VARCHAR(16),
    "status" VARCHAR(16) NOT NULL DEFAULT 'ordered',
    "need_review" BOOLEAN NOT NULL DEFAULT false,
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "diet_meal_order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diet_delivery" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "meal_order_id" BIGINT NOT NULL,
    "delivery_date" DATE NOT NULL,
    "meal_type" VARCHAR(16) NOT NULL,
    "floor_id" BIGINT,
    "elder_id" BIGINT NOT NULL,
    "bed_id" BIGINT,
    "status" VARCHAR(16) NOT NULL DEFAULT 'pending',
    "delivered_at" TIMESTAMPTZ(6),
    "deliverer_id" BIGINT,
    "remark" VARCHAR(200),
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "diet_delivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ae_event_type" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "default_severity" VARCHAR(16),
    "status" VARCHAR(16) NOT NULL DEFAULT 'enabled',
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ae_event_type_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ae_event" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "event_no" VARCHAR(32) NOT NULL,
    "event_type_id" BIGINT NOT NULL,
    "elder_id" BIGINT,
    "admission_id" BIGINT,
    "bed_id" BIGINT,
    "floor_id" BIGINT,
    "shift_id" BIGINT,
    "occur_at" TIMESTAMPTZ(6) NOT NULL,
    "recorded_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "location" VARCHAR(100),
    "description" TEXT NOT NULL,
    "measures_taken" TEXT,
    "severity" VARCHAR(16) NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'reported',
    "reporter_id" BIGINT,
    "follower_id" BIGINT,
    "closed_at" TIMESTAMPTZ(6),
    "close_result" VARCHAR(500),
    "reopen_reason" VARCHAR(200),
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ae_event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ae_event_follow" (
    "id" BIGSERIAL NOT NULL,
    "event_id" BIGINT NOT NULL,
    "follow_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "follower_id" BIGINT,
    "action" VARCHAR(500) NOT NULL,
    "result" VARCHAR(500),

    CONSTRAINT "ae_event_follow_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ae_event_analysis" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "period_start" DATE NOT NULL,
    "period_end" DATE NOT NULL,
    "dimension" VARCHAR(32) NOT NULL,
    "snapshot" JSONB NOT NULL,
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ae_event_analysis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rpt_daily_snapshot" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT NOT NULL,
    "stat_date" DATE NOT NULL,
    "bed_enabled" INTEGER NOT NULL DEFAULT 0,
    "bed_occupied" INTEGER NOT NULL DEFAULT 0,
    "bed_reserved" INTEGER NOT NULL DEFAULT 0,
    "bed_cleaning" INTEGER NOT NULL DEFAULT 0,
    "in_residence_count" INTEGER NOT NULL DEFAULT 0,
    "on_leave_count" INTEGER NOT NULL DEFAULT 0,
    "admit_count" INTEGER NOT NULL DEFAULT 0,
    "discharge_count" INTEGER NOT NULL DEFAULT 0,
    "receivable_amount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "received_amount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "arrears_amount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "deposit_balance" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "created_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "rpt_daily_snapshot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "org_institution_code_key" ON "org_institution"("code");

-- CreateIndex
CREATE INDEX "org_institution_parent_id_idx" ON "org_institution"("parent_id");

-- CreateIndex
CREATE UNIQUE INDEX "sys_user_username_key" ON "sys_user"("username");

-- CreateIndex
CREATE INDEX "sys_user_employee_id_idx" ON "sys_user"("employee_id");

-- CreateIndex
CREATE INDEX "sys_user_default_org_id_idx" ON "sys_user"("default_org_id");

-- CreateIndex
CREATE INDEX "sys_role_org_id_idx" ON "sys_role"("org_id");

-- CreateIndex
CREATE UNIQUE INDEX "sys_permission_code_key" ON "sys_permission"("code");

-- CreateIndex
CREATE INDEX "sys_permission_parent_id_idx" ON "sys_permission"("parent_id");

-- CreateIndex
CREATE INDEX "sys_user_role_org_id_idx" ON "sys_user_role"("org_id");

-- CreateIndex
CREATE UNIQUE INDEX "sys_user_role_user_id_role_id_org_id_key" ON "sys_user_role"("user_id", "role_id", "org_id");

-- CreateIndex
CREATE UNIQUE INDEX "sys_role_permission_role_id_permission_id_key" ON "sys_role_permission"("role_id", "permission_id");

-- CreateIndex
CREATE INDEX "sys_user_org_scope_org_id_idx" ON "sys_user_org_scope"("org_id");

-- CreateIndex
CREATE UNIQUE INDEX "sys_user_org_scope_user_id_org_id_key" ON "sys_user_org_scope"("user_id", "org_id");

-- CreateIndex
CREATE INDEX "sys_dict_type_org_id_idx" ON "sys_dict_type"("org_id");

-- CreateIndex
CREATE INDEX "sys_dict_item_type_id_idx" ON "sys_dict_item"("type_id");

-- CreateIndex
CREATE INDEX "sys_dict_item_org_id_idx" ON "sys_dict_item"("org_id");

-- CreateIndex
CREATE INDEX "sys_operation_log_org_id_created_at_idx" ON "sys_operation_log"("org_id", "created_at");

-- CreateIndex
CREATE INDEX "sys_operation_log_biz_type_biz_id_idx" ON "sys_operation_log"("biz_type", "biz_id");

-- CreateIndex
CREATE INDEX "sys_attachment_org_id_biz_type_biz_id_idx" ON "sys_attachment"("org_id", "biz_type", "biz_id");

-- CreateIndex
CREATE INDEX "sys_reminder_org_id_status_remind_at_idx" ON "sys_reminder"("org_id", "status", "remind_at");

-- CreateIndex
CREATE INDEX "hr_department_parent_id_idx" ON "hr_department"("parent_id");

-- CreateIndex
CREATE UNIQUE INDEX "hr_department_org_id_code_key" ON "hr_department"("org_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "hr_position_org_id_code_key" ON "hr_position"("org_id", "code");

-- CreateIndex
CREATE INDEX "hr_employee_user_id_idx" ON "hr_employee"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "hr_employee_org_id_emp_no_key" ON "hr_employee"("org_id", "emp_no");

-- CreateIndex
CREATE INDEX "rcp_consultation_elder_id_idx" ON "rcp_consultation"("elder_id");

-- CreateIndex
CREATE UNIQUE INDEX "rcp_consultation_org_id_consult_no_key" ON "rcp_consultation"("org_id", "consult_no");

-- CreateIndex
CREATE UNIQUE INDEX "rcp_visit_org_id_visit_no_key" ON "rcp_visit"("org_id", "visit_no");

-- CreateIndex
CREATE INDEX "rcp_appointment_elder_id_idx" ON "rcp_appointment"("elder_id");

-- CreateIndex
CREATE UNIQUE INDEX "rcp_appointment_org_id_appt_no_key" ON "rcp_appointment"("org_id", "appt_no");

-- CreateIndex
CREATE INDEX "eld_elder_org_id_idx" ON "eld_elder"("org_id");

-- CreateIndex
CREATE INDEX "eld_elder_name_idx" ON "eld_elder"("name");

-- CreateIndex
CREATE INDEX "eld_elder_care_level_id_idx" ON "eld_elder"("care_level_id");

-- CreateIndex
CREATE UNIQUE INDEX "eld_elder_group_id_archive_no_key" ON "eld_elder"("group_id", "archive_no");

-- CreateIndex
CREATE INDEX "eld_contact_org_id_idx" ON "eld_contact"("org_id");

-- CreateIndex
CREATE INDEX "eld_contact_elder_id_idx" ON "eld_contact"("elder_id");

-- CreateIndex
CREATE INDEX "eld_medical_record_org_id_idx" ON "eld_medical_record"("org_id");

-- CreateIndex
CREATE INDEX "eld_prescription_org_id_idx" ON "eld_prescription"("org_id");

-- CreateIndex
CREATE INDEX "eld_life_event_org_id_idx" ON "eld_life_event"("org_id");

-- CreateIndex
CREATE UNIQUE INDEX "eld_exam_item_org_id_code_key" ON "eld_exam_item"("org_id", "code");

-- CreateIndex
CREATE INDEX "eld_exam_record_org_id_idx" ON "eld_exam_record"("org_id");

-- CreateIndex
CREATE UNIQUE INDEX "bed_building_org_id_code_key" ON "bed_building"("org_id", "code");

-- CreateIndex
CREATE INDEX "bed_floor_org_id_idx" ON "bed_floor"("org_id");

-- CreateIndex
CREATE UNIQUE INDEX "bed_floor_building_id_code_key" ON "bed_floor"("building_id", "code");

-- CreateIndex
CREATE INDEX "bed_room_type_org_id_idx" ON "bed_room_type"("org_id");

-- CreateIndex
CREATE INDEX "bed_room_org_id_idx" ON "bed_room"("org_id");

-- CreateIndex
CREATE UNIQUE INDEX "bed_room_floor_id_room_no_key" ON "bed_room"("floor_id", "room_no");

-- CreateIndex
CREATE INDEX "bed_bed_org_id_status_idx" ON "bed_bed"("org_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "bed_bed_room_id_bed_no_key" ON "bed_bed"("room_id", "bed_no");

-- CreateIndex
CREATE INDEX "bed_status_log_org_id_changed_at_idx" ON "bed_status_log"("org_id", "changed_at");

-- CreateIndex
CREATE UNIQUE INDEX "chk_reservation_org_id_reservation_no_key" ON "chk_reservation"("org_id", "reservation_no");

-- CreateIndex
CREATE INDEX "chk_assess_scale_org_id_idx" ON "chk_assess_scale"("org_id");

-- CreateIndex
CREATE INDEX "chk_assessment_org_id_idx" ON "chk_assessment"("org_id");

-- CreateIndex
CREATE INDEX "chk_waiting_queue_org_id_status_idx" ON "chk_waiting_queue"("org_id", "status");

-- CreateIndex
CREATE INDEX "chk_bed_hold_org_id_idx" ON "chk_bed_hold"("org_id");

-- CreateIndex
CREATE INDEX "chk_admission_status_idx" ON "chk_admission"("status");

-- CreateIndex
CREATE UNIQUE INDEX "chk_admission_org_id_admission_no_key" ON "chk_admission"("org_id", "admission_no");

-- CreateIndex
CREATE INDEX "chk_bed_change_org_id_idx" ON "chk_bed_change"("org_id");

-- CreateIndex
CREATE UNIQUE INDEX "chk_discharge_admission_id_key" ON "chk_discharge"("admission_id");

-- CreateIndex
CREATE INDEX "chk_discharge_org_id_idx" ON "chk_discharge"("org_id");

-- CreateIndex
CREATE INDEX "chk_contract_org_id_idx" ON "chk_contract"("org_id");

-- CreateIndex
CREATE UNIQUE INDEX "care_level_org_id_code_key" ON "care_level"("org_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "care_item_org_id_code_key" ON "care_item"("org_id", "code");

-- CreateIndex
CREATE INDEX "care_shift_org_id_idx" ON "care_shift"("org_id");

-- CreateIndex
CREATE INDEX "care_schedule_org_id_schedule_date_idx" ON "care_schedule"("org_id", "schedule_date");

-- CreateIndex
CREATE INDEX "care_schedule_employee_id_idx" ON "care_schedule"("employee_id");

-- CreateIndex
CREATE INDEX "care_assignment_org_id_idx" ON "care_assignment"("org_id");

-- CreateIndex
CREATE INDEX "care_assignment_employee_id_idx" ON "care_assignment"("employee_id");

-- CreateIndex
CREATE INDEX "care_plan_org_id_idx" ON "care_plan"("org_id");

-- CreateIndex
CREATE INDEX "care_task_org_id_schedule_date_assignee_id_idx" ON "care_task"("org_id", "schedule_date", "assignee_id");

-- CreateIndex
CREATE INDEX "care_task_status_idx" ON "care_task"("status");

-- CreateIndex
CREATE INDEX "care_record_org_id_idx" ON "care_record"("org_id");

-- CreateIndex
CREATE INDEX "care_leave_org_id_idx" ON "care_leave"("org_id");

-- CreateIndex
CREATE INDEX "care_change_org_id_idx" ON "care_change"("org_id");

-- CreateIndex
CREATE UNIQUE INDEX "care_service_record_bill_item_id_key" ON "care_service_record"("bill_item_id");

-- CreateIndex
CREATE INDEX "care_service_record_org_id_idx" ON "care_service_record"("org_id");

-- CreateIndex
CREATE INDEX "care_handover_org_id_shift_date_idx" ON "care_handover"("org_id", "shift_date");

-- CreateIndex
CREATE UNIQUE INDEX "med_drug_org_id_code_key" ON "med_drug"("org_id", "code");

-- CreateIndex
CREATE INDEX "med_warehouse_org_id_idx" ON "med_warehouse"("org_id");

-- CreateIndex
CREATE INDEX "med_stock_org_id_expire_date_idx" ON "med_stock"("org_id", "expire_date");

-- CreateIndex
CREATE UNIQUE INDEX "med_stock_warehouse_id_drug_id_batch_no_key" ON "med_stock"("warehouse_id", "drug_id", "batch_no");

-- CreateIndex
CREATE UNIQUE INDEX "med_stock_bill_org_id_bill_no_key" ON "med_stock_bill"("org_id", "bill_no");

-- CreateIndex
CREATE INDEX "med_own_drug_org_id_idx" ON "med_own_drug"("org_id");

-- CreateIndex
CREATE UNIQUE INDEX "med_order_org_id_order_no_key" ON "med_order"("org_id", "order_no");

-- CreateIndex
CREATE INDEX "med_dispense_org_id_idx" ON "med_dispense"("org_id");

-- CreateIndex
CREATE UNIQUE INDEX "med_reminder_rule_order_item_id_key" ON "med_reminder_rule"("order_item_id");

-- CreateIndex
CREATE UNIQUE INDEX "fee_item_org_id_code_key" ON "fee_item"("org_id", "code");

-- CreateIndex
CREATE INDEX "fee_standard_org_id_idx" ON "fee_standard"("org_id");

-- CreateIndex
CREATE INDEX "fee_elder_plan_org_id_idx" ON "fee_elder_plan"("org_id");

-- CreateIndex
CREATE UNIQUE INDEX "fee_account_admission_id_key" ON "fee_account"("admission_id");

-- CreateIndex
CREATE INDEX "fee_account_org_id_idx" ON "fee_account"("org_id");

-- CreateIndex
CREATE INDEX "fee_account_txn_account_id_txn_at_idx" ON "fee_account_txn"("account_id", "txn_at");

-- CreateIndex
CREATE UNIQUE INDEX "fee_deposit_admission_id_key" ON "fee_deposit"("admission_id");

-- CreateIndex
CREATE INDEX "fee_deposit_org_id_idx" ON "fee_deposit"("org_id");

-- CreateIndex
CREATE INDEX "fee_bill_admission_id_period_idx" ON "fee_bill"("admission_id", "period");

-- CreateIndex
CREATE INDEX "fee_bill_status_idx" ON "fee_bill"("status");

-- CreateIndex
CREATE UNIQUE INDEX "fee_bill_org_id_bill_no_key" ON "fee_bill"("org_id", "bill_no");

-- CreateIndex
CREATE UNIQUE INDEX "fee_payment_org_id_pay_no_key" ON "fee_payment"("org_id", "pay_no");

-- CreateIndex
CREATE INDEX "fee_refund_org_id_idx" ON "fee_refund"("org_id");

-- CreateIndex
CREATE UNIQUE INDEX "fee_settlement_admission_id_key" ON "fee_settlement"("admission_id");

-- CreateIndex
CREATE UNIQUE INDEX "fee_settlement_discharge_id_key" ON "fee_settlement"("discharge_id");

-- CreateIndex
CREATE INDEX "fee_settlement_org_id_idx" ON "fee_settlement"("org_id");

-- CreateIndex
CREATE UNIQUE INDEX "fee_notice_org_id_notice_no_key" ON "fee_notice"("org_id", "notice_no");

-- CreateIndex
CREATE INDEX "diet_dish_org_id_idx" ON "diet_dish"("org_id");

-- CreateIndex
CREATE UNIQUE INDEX "diet_menu_org_id_menu_date_meal_type_key" ON "diet_menu"("org_id", "menu_date", "meal_type");

-- CreateIndex
CREATE INDEX "diet_elder_plan_org_id_idx" ON "diet_elder_plan"("org_id");

-- CreateIndex
CREATE INDEX "diet_taboo_org_id_idx" ON "diet_taboo"("org_id");

-- CreateIndex
CREATE INDEX "diet_meal_order_org_id_idx" ON "diet_meal_order"("org_id");

-- CreateIndex
CREATE UNIQUE INDEX "diet_delivery_meal_order_id_key" ON "diet_delivery"("meal_order_id");

-- CreateIndex
CREATE INDEX "diet_delivery_org_id_delivery_date_meal_type_idx" ON "diet_delivery"("org_id", "delivery_date", "meal_type");

-- CreateIndex
CREATE INDEX "ae_event_type_org_id_idx" ON "ae_event_type"("org_id");

-- CreateIndex
CREATE INDEX "ae_event_status_idx" ON "ae_event"("status");

-- CreateIndex
CREATE UNIQUE INDEX "ae_event_org_id_event_no_key" ON "ae_event"("org_id", "event_no");

-- CreateIndex
CREATE INDEX "ae_event_analysis_org_id_dimension_idx" ON "ae_event_analysis"("org_id", "dimension");

-- CreateIndex
CREATE UNIQUE INDEX "rpt_daily_snapshot_org_id_stat_date_key" ON "rpt_daily_snapshot"("org_id", "stat_date");

-- AddForeignKey
ALTER TABLE "org_institution" ADD CONSTRAINT "org_institution_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "org_institution"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sys_permission" ADD CONSTRAINT "sys_permission_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "sys_permission"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sys_user_role" ADD CONSTRAINT "sys_user_role_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "sys_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sys_user_role" ADD CONSTRAINT "sys_user_role_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "sys_role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sys_role_permission" ADD CONSTRAINT "sys_role_permission_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "sys_role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sys_role_permission" ADD CONSTRAINT "sys_role_permission_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "sys_permission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sys_user_org_scope" ADD CONSTRAINT "sys_user_org_scope_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "sys_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sys_dict_item" ADD CONSTRAINT "sys_dict_item_type_id_fkey" FOREIGN KEY ("type_id") REFERENCES "sys_dict_type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hr_department" ADD CONSTRAINT "hr_department_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "hr_department"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hr_employee" ADD CONSTRAINT "hr_employee_dept_id_fkey" FOREIGN KEY ("dept_id") REFERENCES "hr_department"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hr_employee" ADD CONSTRAINT "hr_employee_position_id_fkey" FOREIGN KEY ("position_id") REFERENCES "hr_position"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rcp_visit" ADD CONSTRAINT "rcp_visit_elder_id_fkey" FOREIGN KEY ("elder_id") REFERENCES "eld_elder"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rcp_visit" ADD CONSTRAINT "rcp_visit_appointment_id_fkey" FOREIGN KEY ("appointment_id") REFERENCES "rcp_appointment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rcp_appointment" ADD CONSTRAINT "rcp_appointment_consult_id_fkey" FOREIGN KEY ("consult_id") REFERENCES "rcp_consultation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eld_elder" ADD CONSTRAINT "eld_elder_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "org_institution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eld_elder" ADD CONSTRAINT "eld_elder_care_level_id_fkey" FOREIGN KEY ("care_level_id") REFERENCES "care_level"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eld_contact" ADD CONSTRAINT "eld_contact_elder_id_fkey" FOREIGN KEY ("elder_id") REFERENCES "eld_elder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eld_medical_record" ADD CONSTRAINT "eld_medical_record_elder_id_fkey" FOREIGN KEY ("elder_id") REFERENCES "eld_elder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eld_prescription" ADD CONSTRAINT "eld_prescription_elder_id_fkey" FOREIGN KEY ("elder_id") REFERENCES "eld_elder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eld_prescription_item" ADD CONSTRAINT "eld_prescription_item_prescription_id_fkey" FOREIGN KEY ("prescription_id") REFERENCES "eld_prescription"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eld_life_event" ADD CONSTRAINT "eld_life_event_elder_id_fkey" FOREIGN KEY ("elder_id") REFERENCES "eld_elder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eld_exam_record" ADD CONSTRAINT "eld_exam_record_elder_id_fkey" FOREIGN KEY ("elder_id") REFERENCES "eld_elder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eld_exam_result" ADD CONSTRAINT "eld_exam_result_record_id_fkey" FOREIGN KEY ("record_id") REFERENCES "eld_exam_record"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eld_exam_result" ADD CONSTRAINT "eld_exam_result_exam_item_id_fkey" FOREIGN KEY ("exam_item_id") REFERENCES "eld_exam_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bed_floor" ADD CONSTRAINT "bed_floor_building_id_fkey" FOREIGN KEY ("building_id") REFERENCES "bed_building"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bed_room" ADD CONSTRAINT "bed_room_floor_id_fkey" FOREIGN KEY ("floor_id") REFERENCES "bed_floor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bed_room" ADD CONSTRAINT "bed_room_room_type_id_fkey" FOREIGN KEY ("room_type_id") REFERENCES "bed_room_type"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bed_bed" ADD CONSTRAINT "bed_bed_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "bed_room"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bed_bed" ADD CONSTRAINT "bed_bed_elder_id_fkey" FOREIGN KEY ("elder_id") REFERENCES "eld_elder"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bed_status_log" ADD CONSTRAINT "bed_status_log_bed_id_fkey" FOREIGN KEY ("bed_id") REFERENCES "bed_bed"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chk_reservation" ADD CONSTRAINT "chk_reservation_elder_id_fkey" FOREIGN KEY ("elder_id") REFERENCES "eld_elder"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chk_reservation" ADD CONSTRAINT "chk_reservation_intent_room_type_id_fkey" FOREIGN KEY ("intent_room_type_id") REFERENCES "bed_room_type"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chk_reservation" ADD CONSTRAINT "chk_reservation_consult_id_fkey" FOREIGN KEY ("consult_id") REFERENCES "rcp_consultation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chk_assess_scale_item" ADD CONSTRAINT "chk_assess_scale_item_scale_id_fkey" FOREIGN KEY ("scale_id") REFERENCES "chk_assess_scale"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chk_assessment" ADD CONSTRAINT "chk_assessment_reservation_id_fkey" FOREIGN KEY ("reservation_id") REFERENCES "chk_reservation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chk_assessment" ADD CONSTRAINT "chk_assessment_elder_id_fkey" FOREIGN KEY ("elder_id") REFERENCES "eld_elder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chk_assessment" ADD CONSTRAINT "chk_assessment_admission_id_fkey" FOREIGN KEY ("admission_id") REFERENCES "chk_admission"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chk_assessment" ADD CONSTRAINT "chk_assessment_scale_id_fkey" FOREIGN KEY ("scale_id") REFERENCES "chk_assess_scale"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chk_assessment" ADD CONSTRAINT "chk_assessment_suggested_care_level_id_fkey" FOREIGN KEY ("suggested_care_level_id") REFERENCES "care_level"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chk_waiting_queue" ADD CONSTRAINT "chk_waiting_queue_reservation_id_fkey" FOREIGN KEY ("reservation_id") REFERENCES "chk_reservation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chk_bed_hold" ADD CONSTRAINT "chk_bed_hold_reservation_id_fkey" FOREIGN KEY ("reservation_id") REFERENCES "chk_reservation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chk_bed_hold" ADD CONSTRAINT "chk_bed_hold_bed_id_fkey" FOREIGN KEY ("bed_id") REFERENCES "bed_bed"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chk_admission" ADD CONSTRAINT "chk_admission_elder_id_fkey" FOREIGN KEY ("elder_id") REFERENCES "eld_elder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chk_admission" ADD CONSTRAINT "chk_admission_reservation_id_fkey" FOREIGN KEY ("reservation_id") REFERENCES "chk_reservation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chk_admission" ADD CONSTRAINT "chk_admission_bed_id_fkey" FOREIGN KEY ("bed_id") REFERENCES "bed_bed"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chk_admission" ADD CONSTRAINT "chk_admission_care_level_id_fkey" FOREIGN KEY ("care_level_id") REFERENCES "care_level"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chk_bed_change" ADD CONSTRAINT "chk_bed_change_admission_id_fkey" FOREIGN KEY ("admission_id") REFERENCES "chk_admission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chk_bed_change" ADD CONSTRAINT "chk_bed_change_from_bed_id_fkey" FOREIGN KEY ("from_bed_id") REFERENCES "bed_bed"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chk_bed_change" ADD CONSTRAINT "chk_bed_change_to_bed_id_fkey" FOREIGN KEY ("to_bed_id") REFERENCES "bed_bed"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chk_discharge" ADD CONSTRAINT "chk_discharge_admission_id_fkey" FOREIGN KEY ("admission_id") REFERENCES "chk_admission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chk_contract" ADD CONSTRAINT "chk_contract_admission_id_fkey" FOREIGN KEY ("admission_id") REFERENCES "chk_admission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chk_contract" ADD CONSTRAINT "chk_contract_care_level_id_fkey" FOREIGN KEY ("care_level_id") REFERENCES "care_level"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_item" ADD CONSTRAINT "care_item_fee_item_id_fkey" FOREIGN KEY ("fee_item_id") REFERENCES "fee_item"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_schedule" ADD CONSTRAINT "care_schedule_shift_id_fkey" FOREIGN KEY ("shift_id") REFERENCES "care_shift"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_schedule" ADD CONSTRAINT "care_schedule_floor_id_fkey" FOREIGN KEY ("floor_id") REFERENCES "bed_floor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_assignment" ADD CONSTRAINT "care_assignment_elder_id_fkey" FOREIGN KEY ("elder_id") REFERENCES "eld_elder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_plan" ADD CONSTRAINT "care_plan_admission_id_fkey" FOREIGN KEY ("admission_id") REFERENCES "chk_admission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_plan" ADD CONSTRAINT "care_plan_elder_id_fkey" FOREIGN KEY ("elder_id") REFERENCES "eld_elder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_plan" ADD CONSTRAINT "care_plan_care_level_id_fkey" FOREIGN KEY ("care_level_id") REFERENCES "care_level"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_plan_item" ADD CONSTRAINT "care_plan_item_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "care_plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_plan_item" ADD CONSTRAINT "care_plan_item_care_item_id_fkey" FOREIGN KEY ("care_item_id") REFERENCES "care_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_task" ADD CONSTRAINT "care_task_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "care_plan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_task" ADD CONSTRAINT "care_task_plan_item_id_fkey" FOREIGN KEY ("plan_item_id") REFERENCES "care_plan_item"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_task" ADD CONSTRAINT "care_task_admission_id_fkey" FOREIGN KEY ("admission_id") REFERENCES "chk_admission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_task" ADD CONSTRAINT "care_task_elder_id_fkey" FOREIGN KEY ("elder_id") REFERENCES "eld_elder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_task" ADD CONSTRAINT "care_task_bed_id_fkey" FOREIGN KEY ("bed_id") REFERENCES "bed_bed"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_task" ADD CONSTRAINT "care_task_shift_id_fkey" FOREIGN KEY ("shift_id") REFERENCES "care_shift"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_record" ADD CONSTRAINT "care_record_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "care_task"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_record" ADD CONSTRAINT "care_record_elder_id_fkey" FOREIGN KEY ("elder_id") REFERENCES "eld_elder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_record" ADD CONSTRAINT "care_record_corrects_id_fkey" FOREIGN KEY ("corrects_id") REFERENCES "care_record"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_leave" ADD CONSTRAINT "care_leave_admission_id_fkey" FOREIGN KEY ("admission_id") REFERENCES "chk_admission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_change" ADD CONSTRAINT "care_change_admission_id_fkey" FOREIGN KEY ("admission_id") REFERENCES "chk_admission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_service_record" ADD CONSTRAINT "care_service_record_admission_id_fkey" FOREIGN KEY ("admission_id") REFERENCES "chk_admission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_service_record" ADD CONSTRAINT "care_service_record_elder_id_fkey" FOREIGN KEY ("elder_id") REFERENCES "eld_elder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_service_record" ADD CONSTRAINT "care_service_record_care_item_id_fkey" FOREIGN KEY ("care_item_id") REFERENCES "care_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_service_record" ADD CONSTRAINT "care_service_record_bill_item_id_fkey" FOREIGN KEY ("bill_item_id") REFERENCES "fee_bill_item"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_handover" ADD CONSTRAINT "care_handover_from_shift_id_fkey" FOREIGN KEY ("from_shift_id") REFERENCES "care_shift"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_handover" ADD CONSTRAINT "care_handover_to_shift_id_fkey" FOREIGN KEY ("to_shift_id") REFERENCES "care_shift"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_handover_item" ADD CONSTRAINT "care_handover_item_handover_id_fkey" FOREIGN KEY ("handover_id") REFERENCES "care_handover"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "med_stock" ADD CONSTRAINT "med_stock_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "med_warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "med_stock" ADD CONSTRAINT "med_stock_drug_id_fkey" FOREIGN KEY ("drug_id") REFERENCES "med_drug"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "med_stock_bill" ADD CONSTRAINT "med_stock_bill_from_warehouse_id_fkey" FOREIGN KEY ("from_warehouse_id") REFERENCES "med_warehouse"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "med_stock_bill" ADD CONSTRAINT "med_stock_bill_to_warehouse_id_fkey" FOREIGN KEY ("to_warehouse_id") REFERENCES "med_warehouse"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "med_stock_bill_item" ADD CONSTRAINT "med_stock_bill_item_bill_id_fkey" FOREIGN KEY ("bill_id") REFERENCES "med_stock_bill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "med_stock_bill_item" ADD CONSTRAINT "med_stock_bill_item_drug_id_fkey" FOREIGN KEY ("drug_id") REFERENCES "med_drug"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "med_own_drug" ADD CONSTRAINT "med_own_drug_elder_id_fkey" FOREIGN KEY ("elder_id") REFERENCES "eld_elder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "med_own_drug" ADD CONSTRAINT "med_own_drug_admission_id_fkey" FOREIGN KEY ("admission_id") REFERENCES "chk_admission"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "med_own_drug_txn" ADD CONSTRAINT "med_own_drug_txn_own_drug_id_fkey" FOREIGN KEY ("own_drug_id") REFERENCES "med_own_drug"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "med_order" ADD CONSTRAINT "med_order_elder_id_fkey" FOREIGN KEY ("elder_id") REFERENCES "eld_elder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "med_order" ADD CONSTRAINT "med_order_admission_id_fkey" FOREIGN KEY ("admission_id") REFERENCES "chk_admission"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "med_order" ADD CONSTRAINT "med_order_prescription_id_fkey" FOREIGN KEY ("prescription_id") REFERENCES "eld_prescription"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "med_order_item" ADD CONSTRAINT "med_order_item_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "med_order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "med_order_item" ADD CONSTRAINT "med_order_item_drug_id_fkey" FOREIGN KEY ("drug_id") REFERENCES "med_drug"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "med_order_item" ADD CONSTRAINT "med_order_item_own_drug_id_fkey" FOREIGN KEY ("own_drug_id") REFERENCES "med_own_drug"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "med_dispense" ADD CONSTRAINT "med_dispense_order_item_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "med_order_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "med_reminder_rule" ADD CONSTRAINT "med_reminder_rule_order_item_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "med_order_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_standard" ADD CONSTRAINT "fee_standard_fee_item_id_fkey" FOREIGN KEY ("fee_item_id") REFERENCES "fee_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_standard" ADD CONSTRAINT "fee_standard_room_type_id_fkey" FOREIGN KEY ("room_type_id") REFERENCES "bed_room_type"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_standard" ADD CONSTRAINT "fee_standard_care_level_id_fkey" FOREIGN KEY ("care_level_id") REFERENCES "care_level"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_elder_plan" ADD CONSTRAINT "fee_elder_plan_admission_id_fkey" FOREIGN KEY ("admission_id") REFERENCES "chk_admission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_elder_plan" ADD CONSTRAINT "fee_elder_plan_fee_item_id_fkey" FOREIGN KEY ("fee_item_id") REFERENCES "fee_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_account" ADD CONSTRAINT "fee_account_elder_id_fkey" FOREIGN KEY ("elder_id") REFERENCES "eld_elder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_account" ADD CONSTRAINT "fee_account_admission_id_fkey" FOREIGN KEY ("admission_id") REFERENCES "chk_admission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_account_txn" ADD CONSTRAINT "fee_account_txn_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "fee_account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_deposit" ADD CONSTRAINT "fee_deposit_admission_id_fkey" FOREIGN KEY ("admission_id") REFERENCES "chk_admission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_deposit_txn" ADD CONSTRAINT "fee_deposit_txn_deposit_id_fkey" FOREIGN KEY ("deposit_id") REFERENCES "fee_deposit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_bill" ADD CONSTRAINT "fee_bill_admission_id_fkey" FOREIGN KEY ("admission_id") REFERENCES "chk_admission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_bill_item" ADD CONSTRAINT "fee_bill_item_bill_id_fkey" FOREIGN KEY ("bill_id") REFERENCES "fee_bill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_bill_item" ADD CONSTRAINT "fee_bill_item_fee_item_id_fkey" FOREIGN KEY ("fee_item_id") REFERENCES "fee_item"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_bill_item" ADD CONSTRAINT "fee_bill_item_adjusts_item_id_fkey" FOREIGN KEY ("adjusts_item_id") REFERENCES "fee_bill_item"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_payment" ADD CONSTRAINT "fee_payment_admission_id_fkey" FOREIGN KEY ("admission_id") REFERENCES "chk_admission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_payment" ADD CONSTRAINT "fee_payment_bill_id_fkey" FOREIGN KEY ("bill_id") REFERENCES "fee_bill"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_refund" ADD CONSTRAINT "fee_refund_admission_id_fkey" FOREIGN KEY ("admission_id") REFERENCES "chk_admission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_refund" ADD CONSTRAINT "fee_refund_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "fee_payment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_settlement" ADD CONSTRAINT "fee_settlement_admission_id_fkey" FOREIGN KEY ("admission_id") REFERENCES "chk_admission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_settlement" ADD CONSTRAINT "fee_settlement_discharge_id_fkey" FOREIGN KEY ("discharge_id") REFERENCES "chk_discharge"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_notice" ADD CONSTRAINT "fee_notice_admission_id_fkey" FOREIGN KEY ("admission_id") REFERENCES "chk_admission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_notice" ADD CONSTRAINT "fee_notice_bill_id_fkey" FOREIGN KEY ("bill_id") REFERENCES "fee_bill"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diet_nutrient" ADD CONSTRAINT "diet_nutrient_dish_id_fkey" FOREIGN KEY ("dish_id") REFERENCES "diet_dish"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diet_menu_item" ADD CONSTRAINT "diet_menu_item_menu_id_fkey" FOREIGN KEY ("menu_id") REFERENCES "diet_menu"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diet_menu_item" ADD CONSTRAINT "diet_menu_item_dish_id_fkey" FOREIGN KEY ("dish_id") REFERENCES "diet_dish"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diet_elder_plan" ADD CONSTRAINT "diet_elder_plan_elder_id_fkey" FOREIGN KEY ("elder_id") REFERENCES "eld_elder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diet_elder_plan" ADD CONSTRAINT "diet_elder_plan_admission_id_fkey" FOREIGN KEY ("admission_id") REFERENCES "chk_admission"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diet_taboo" ADD CONSTRAINT "diet_taboo_elder_id_fkey" FOREIGN KEY ("elder_id") REFERENCES "eld_elder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diet_meal_order" ADD CONSTRAINT "diet_meal_order_menu_id_fkey" FOREIGN KEY ("menu_id") REFERENCES "diet_menu"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diet_meal_order" ADD CONSTRAINT "diet_meal_order_elder_id_fkey" FOREIGN KEY ("elder_id") REFERENCES "eld_elder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diet_meal_order" ADD CONSTRAINT "diet_meal_order_admission_id_fkey" FOREIGN KEY ("admission_id") REFERENCES "chk_admission"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diet_meal_order" ADD CONSTRAINT "diet_meal_order_bed_id_fkey" FOREIGN KEY ("bed_id") REFERENCES "bed_bed"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diet_meal_order" ADD CONSTRAINT "diet_meal_order_dish_id_fkey" FOREIGN KEY ("dish_id") REFERENCES "diet_dish"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diet_delivery" ADD CONSTRAINT "diet_delivery_meal_order_id_fkey" FOREIGN KEY ("meal_order_id") REFERENCES "diet_meal_order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diet_delivery" ADD CONSTRAINT "diet_delivery_floor_id_fkey" FOREIGN KEY ("floor_id") REFERENCES "bed_floor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diet_delivery" ADD CONSTRAINT "diet_delivery_elder_id_fkey" FOREIGN KEY ("elder_id") REFERENCES "eld_elder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ae_event" ADD CONSTRAINT "ae_event_event_type_id_fkey" FOREIGN KEY ("event_type_id") REFERENCES "ae_event_type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ae_event" ADD CONSTRAINT "ae_event_elder_id_fkey" FOREIGN KEY ("elder_id") REFERENCES "eld_elder"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ae_event" ADD CONSTRAINT "ae_event_admission_id_fkey" FOREIGN KEY ("admission_id") REFERENCES "chk_admission"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ae_event" ADD CONSTRAINT "ae_event_bed_id_fkey" FOREIGN KEY ("bed_id") REFERENCES "bed_bed"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ae_event" ADD CONSTRAINT "ae_event_floor_id_fkey" FOREIGN KEY ("floor_id") REFERENCES "bed_floor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ae_event" ADD CONSTRAINT "ae_event_shift_id_fkey" FOREIGN KEY ("shift_id") REFERENCES "care_shift"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ae_event_follow" ADD CONSTRAINT "ae_event_follow_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "ae_event"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- 在 Prisma Migrate 之后执行。Prisma 无法声明带 WHERE 的唯一索引。

-- 全库只有一个未删除的集团节点
create unique index uq_org_one_group
  on org_institution (org_type)
  where org_type = 'group' and deleted = false;

-- 角色编码：集团模板（org_id 为空）全局唯一，机构内唯一
create unique index uq_role_code_global
  on sys_role (code)
  where org_id is null and deleted = false;

create unique index uq_role_code_org
  on sys_role (org_id, code)
  where org_id is not null and deleted = false;

create unique index uq_dict_type_global
  on sys_dict_type (code)
  where org_id is null and deleted = false;

create unique index uq_dict_type_org
  on sys_dict_type (org_id, code)
  where org_id is not null and deleted = false;

-- 证件号在集团内唯一，允许空值
create unique index uq_elder_id_card
  on eld_elder (group_id, id_card)
  where id_card is not null and deleted = false;

-- 一张床、一位老人同时只有一条未结束入住
create unique index uq_bed_active_admission
  on chk_admission (bed_id)
  where deleted = false
    and status in ('pending', 'in_residence', 'on_leave');

create unique index uq_elder_active_admission
  on chk_admission (elder_id)
  where deleted = false
    and status in ('pending', 'in_residence', 'on_leave');

-- 一张床同时只有一条有效锁定
create unique index uq_bed_holding
  on chk_bed_hold (bed_id)
  where deleted = false and status = 'holding';

-- 同一入住、同一账期只有一张未作废账单
create unique index uq_bill_period
  on fee_bill (admission_id, period)
  where deleted = false and status <> 'void';

-- 每个任务只有一条未更正的有效登记
create unique index uq_care_record_once
  on care_record (task_id)
  where deleted = false and corrects_id is null;

-- 统计与看板视图。口径与《功能模块设计》4.13 节一致。
-- 押金不计入实收。停用床位不计入启用床位。待清洁计入启用。

create or replace view v_bed_board as
select
  b.org_id,
  bd.id as building_id,
  bd.name as building_name,
  f.id as floor_id,
  f.name as floor_name,
  r.id as room_id,
  r.room_no,
  rt.name as room_type_name,
  b.id as bed_id,
  b.bed_no,
  b.status,
  e.id as elder_id,
  e.archive_no,
  e.name as elder_name
from bed_bed b
join bed_room r on r.id = b.room_id and r.deleted = false
join bed_floor f on f.id = r.floor_id and f.deleted = false
join bed_building bd on bd.id = f.building_id and bd.deleted = false
left join bed_room_type rt on rt.id = r.room_type_id
left join eld_elder e on e.id = b.elder_id and e.deleted = false
where b.deleted = false;

create or replace view v_drug_expiry as
select
  s.org_id,
  s.id as stock_id,
  w.id as warehouse_id,
  w.name as warehouse_name,
  w.wh_type,
  d.id as drug_id,
  d.name as drug_name,
  s.batch_no,
  s.expire_date,
  s.qty
from med_stock s
join med_drug d on d.id = s.drug_id and d.deleted = false
join med_warehouse w on w.id = s.warehouse_id and w.deleted = false
where s.deleted = false
  and s.qty > 0
  and s.expire_date <= (current_date + 90);

create or replace view v_drug_alert as
select
  d.org_id,
  d.id as drug_id,
  d.name as drug_name,
  d.alert_qty,
  coalesce(sum(s.qty), 0) as qty_on_hand
from med_drug d
left join med_stock s on s.drug_id = d.id and s.deleted = false
where d.deleted = false
  and d.status = 'enabled'
group by d.org_id, d.id, d.name, d.alert_qty
having coalesce(sum(s.qty), 0) < d.alert_qty;

create or replace view v_rpt_elder as
select
  md5(concat_ws('|', a.org_id::text, coalesce(a.care_level_id::text, ''), coalesce(e.gender, ''), a.status)) as row_id,
  a.org_id,
  a.care_level_id,
  cl.name as care_level_name,
  e.gender,
  a.status,
  count(distinct a.elder_id) as elder_count
from chk_admission a
join eld_elder e on e.id = a.elder_id and e.deleted = false
left join care_level cl on cl.id = a.care_level_id
where a.deleted = false
  and a.status in ('in_residence', 'on_leave')
group by a.org_id, a.care_level_id, cl.name, e.gender, a.status;

create or replace view v_rpt_employee as
select
  md5(concat_ws('|', e.org_id::text, coalesce(e.dept_id::text, ''), coalesce(e.position_id::text, ''), e.status)) as row_id,
  e.org_id,
  e.dept_id,
  d.name as dept_name,
  e.position_id,
  p.name as position_name,
  e.status,
  count(*) as employee_count
from hr_employee e
left join hr_department d on d.id = e.dept_id
left join hr_position p on p.id = e.position_id
where e.deleted = false
group by e.org_id, e.dept_id, d.name, e.position_id, p.name, e.status;

create or replace view v_rpt_flow as
select md5(concat_ws('|', org_id::text, stat_date::text, flow_type)) as row_id, org_id, stat_date, flow_type, flow_count
from (
  select org_id, admit_date as stat_date, 'admit'::varchar(16) as flow_type, count(*) as flow_count
  from chk_admission
  where deleted = false
  group by org_id, admit_date
  union all
  select org_id, discharge_date, 'discharge', count(*)
  from chk_discharge
  where deleted = false
  group by org_id, discharge_date
  union all
  select org_id, start_at::date, 'leave', count(*)
  from care_leave
  where deleted = false and status in ('approved', 'away', 'returned')
  group by org_id, start_at::date
) flow;

create or replace view v_rpt_occupancy as
select
  org_id,
  count(*) filter (where status <> 'disabled') as bed_enabled,
  count(*) filter (where status = 'occupied') as bed_occupied,
  count(*) filter (where status = 'reserved') as bed_reserved,
  count(*) filter (where status = 'to_clean') as bed_cleaning,
  case
    when count(*) filter (where status <> 'disabled') = 0 then null
    else round(
      count(*) filter (where status = 'occupied')::numeric
      / count(*) filter (where status <> 'disabled'),
      4
    )
  end as occupancy_rate
from bed_bed
where deleted = false
group by org_id;

create or replace view v_rpt_reception as
select md5(concat_ws('|', org_id::text, stat_date::text, kind)) as row_id, org_id, stat_date, kind, cnt
from (
  select org_id, consult_at::date as stat_date, 'consult'::varchar(16) as kind, count(*) as cnt
  from rcp_consultation
  where deleted = false
  group by org_id, consult_at::date
  union all
  select org_id, appt_date, 'appointment', count(*)
  from rcp_appointment
  where deleted = false
  group by org_id, appt_date
  union all
  select org_id, arrive_at::date, 'visit', count(*)
  from rcp_visit
  where deleted = false
  group by org_id, arrive_at::date
) reception;

create or replace view v_rpt_income as
select md5(concat_ws('|', org_id::text, stat_date::text, kind)) as row_id, org_id, stat_date, kind, amount
from (
  select org_id, created_at::date as stat_date, 'receivable'::varchar(16) as kind, sum(total_amount) as amount
  from fee_bill
  where deleted = false and status <> 'void' and status <> 'draft'
  group by org_id, created_at::date
  union all
  select org_id, pay_at::date, 'received', sum(amount)
  from fee_payment
  where deleted = false and status = 'confirmed'
  group by org_id, pay_at::date
) income;

create or replace view v_rpt_arrears as
select
  org_id,
  admission_id,
  id as bill_id,
  period,
  due_date,
  total_amount - paid_amount as unpaid_amount,
  case
    when due_date is null then null
    else (current_date - due_date)
  end as age_days
from fee_bill
where deleted = false
  and status in ('issued', 'partial')
  and total_amount > paid_amount;

create or replace view v_diet_intake as
select
  md5(concat_ws('|', dl.org_id::text, dl.elder_id::text, dl.delivery_date::text, n.nutrient_name, n.unit)) as row_id,
  dl.org_id,
  dl.elder_id,
  dl.delivery_date,
  n.nutrient_name,
  n.unit,
  sum(n.amount * mo.qty) as intake_amount
from diet_delivery dl
join diet_meal_order mo on mo.id = dl.meal_order_id and mo.deleted = false
join diet_nutrient n on n.dish_id = mo.dish_id
where dl.deleted = false
  and dl.status = 'delivered'
group by dl.org_id, dl.elder_id, dl.delivery_date, n.nutrient_name, n.unit;

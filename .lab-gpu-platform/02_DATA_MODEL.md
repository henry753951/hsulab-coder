# Lab GPU 資源管理平台 — 數據模型詳設

**版本**: 1.0
**相關文檔**: `01_ARCHITECTURE.md`

---

## 1. 用戶與身份管理

```sql
-- 使用者
CREATE TABLE users (
    id UUID PRIMARY KEY,
    username VARCHAR(255) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    full_name VARCHAR(255),
    avatar_url TEXT,
    ssoid VARCHAR(255) UNIQUE,  -- lab SSO unique ID
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    deleted_at TIMESTAMP,

    UNIQUE(ssoid)
);

-- 使用者喜好設定
CREATE TABLE user_preferences (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    locale VARCHAR(10),
    timezone VARCHAR(50),
    email_notifications BOOLEAN DEFAULT TRUE,
    in_app_notifications BOOLEAN DEFAULT TRUE,
    default_image_id UUID,  -- 預設 base image
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),

    UNIQUE(user_id)
);

-- Session token
CREATE TABLE user_sessions (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    token_hash VARCHAR(255) UNIQUE NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT NOW(),

    INDEX(user_id),
    INDEX(expires_at)
);
```

---

## 2. 組織與群組

```sql
-- 組織（可選，若支援多租戶）
CREATE TABLE organizations (
    id UUID PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    owner_id UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),

    INDEX(owner_id)
);

-- 群組
CREATE TABLE groups (
    id UUID PRIMARY KEY,
    organization_id UUID REFERENCES organizations(id),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    owner_id UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),

    UNIQUE(organization_id, name),
    INDEX(organization_id)
);

-- 群組成員
CREATE TABLE group_members (
    id UUID PRIMARY KEY,
    group_id UUID NOT NULL REFERENCES groups(id),
    user_id UUID NOT NULL REFERENCES users(id),
    role VARCHAR(50),  -- member, admin
    joined_at TIMESTAMP DEFAULT NOW(),

    UNIQUE(group_id, user_id),
    INDEX(group_id),
    INDEX(user_id)
);

-- 群組資源配額
CREATE TABLE group_quotas (
    id UUID PRIMARY KEY,
    group_id UUID NOT NULL REFERENCES groups(id),
    quota_period VARCHAR(20),  -- weekly, monthly
    gpu_hours_limit FLOAT,  -- GPU-hours per period
    cpu_hours_limit FLOAT,
    max_concurrent_containers INT,
    max_reservation_duration_hours INT,  -- 最多預留多久
    can_use_gpu_type VARCHAR(100),  -- 逗號分隔：A100, H100, 等
    can_use_mig BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),

    UNIQUE(group_id, quota_period),
    INDEX(group_id)
);
```

---

## 3. 節點與 GPU 清冊

```sql
-- Kubernetes Node
CREATE TABLE nodes (
    id UUID PRIMARY KEY,
    k8s_node_name VARCHAR(255) UNIQUE NOT NULL,
    status VARCHAR(50),  -- Ready, NotReady, Cordoned, Draining
    cpu_allocatable INT,  -- cores
    ram_allocatable_gb INT,
    storage_allocatable_gb INT,
    is_schedulable BOOLEAN DEFAULT TRUE,
    is_under_maintenance BOOLEAN DEFAULT FALSE,
    last_seen_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),

    INDEX(status),
    INDEX(last_seen_at)
);

-- GPU 物理設備
CREATE TABLE gpus (
    id UUID PRIMARY KEY,
    node_id UUID NOT NULL REFERENCES nodes(id),
    device_index INT,  -- 0, 1, 2, ...（在該 node 上的索引）
    model VARCHAR(100),  -- A100, H100, RTX3090, ...
    vram_gb INT,
    compute_capability VARCHAR(10),  -- 8.0, 8.9, ...
    supports_mig BOOLEAN DEFAULT FALSE,
    current_mig_profile VARCHAR(50),  -- null 或 mig-1g, mig-2g, ...
    is_enabled BOOLEAN DEFAULT TRUE,
    is_under_maintenance BOOLEAN DEFAULT FALSE,
    uuid VARCHAR(255) UNIQUE,  -- NVIDIA GPU UUID
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),

    INDEX(node_id),
    INDEX(model),
    INDEX(supports_mig)
);

-- MIG Instance (GPU 的虛擬分割)
CREATE TABLE gpu_instances (
    id UUID PRIMARY KEY,
    gpu_id UUID NOT NULL REFERENCES gpus(id),
    mig_profile VARCHAR(50),  -- mig-1g.5gb, mig-2g.10gb, ...
    uuid VARCHAR(255) UNIQUE,  -- MIG instance unique identifier
    max_memory_gb INT,
    is_available BOOLEAN DEFAULT TRUE,  -- 未被預約時為 true
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),

    INDEX(gpu_id),
    INDEX(is_available)
);

-- 節點資源使用快照（for monitoring）
CREATE TABLE node_metrics_snapshots (
    id UUID PRIMARY KEY,
    node_id UUID NOT NULL REFERENCES nodes(id),
    timestamp TIMESTAMP NOT NULL,
    cpu_used INT,
    ram_used_gb INT,
    storage_used_gb INT,
    created_at TIMESTAMP DEFAULT NOW(),

    INDEX(node_id, timestamp)
);

-- GPU 使用快照（for monitoring）
CREATE TABLE gpu_metrics_snapshots (
    id UUID PRIMARY KEY,
    gpu_id UUID NOT NULL REFERENCES gpus(id),
    timestamp TIMESTAMP NOT NULL,
    utilization_percent FLOAT,
    memory_used_gb FLOAT,
    memory_used_percent FLOAT,
    temperature_c INT,
    power_draw_w FLOAT,
    created_at TIMESTAMP DEFAULT NOW(),

    INDEX(gpu_id, timestamp)
);
```

---

## 4. 預約與排程

```sql
-- 預約記錄
CREATE TABLE reservations (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    group_id UUID NOT NULL REFERENCES groups(id),
    status VARCHAR(50),  -- pending, active, completed, expired, cancelled

    -- 資源需求
    cpu_cores INT NOT NULL,
    ram_gb INT NOT NULL,
    gpu_count INT NOT NULL,
    mig_profile VARCHAR(50),  -- 若需要 MIG slice，指定類型；null 表示整張 GPU

    -- 時間
    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP NOT NULL,

    -- 節點偏好
    preferred_node_id UUID REFERENCES nodes(id),
    allow_fallback BOOLEAN DEFAULT TRUE,  -- 不夠時是否可換節點

    -- metadata
    title VARCHAR(255),
    description TEXT,
    is_extended BOOLEAN DEFAULT FALSE,  -- 是否已被延期
    original_end_time TIMESTAMP,  -- 延期前的結束時間

    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),

    INDEX(user_id),
    INDEX(group_id),
    INDEX(status),
    INDEX(start_time, end_time)
);

-- 預約與實際分配的資源對應
CREATE TABLE reservation_resources (
    id UUID PRIMARY KEY,
    reservation_id UUID NOT NULL REFERENCES reservations(id),
    gpu_id UUID REFERENCES gpus(id),  -- 若是完整 GPU
    gpu_instance_id UUID REFERENCES gpu_instances(id),  -- 若是 MIG slice
    created_at TIMESTAMP DEFAULT NOW(),

    INDEX(reservation_id)
);

-- 維護窗口
CREATE TABLE maintenance_windows (
    id UUID PRIMARY KEY,
    node_id UUID REFERENCES nodes(id),  -- null = 全平台維護
    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP NOT NULL,
    reason TEXT,
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMP DEFAULT NOW(),

    INDEX(node_id, start_time)
);

-- 預約衝突紀錄（for audit）
CREATE TABLE reservation_conflicts (
    id UUID PRIMARY KEY,
    earlier_reservation_id UUID NOT NULL REFERENCES reservations(id),
    later_reservation_id UUID NOT NULL REFERENCES reservations(id),
    conflict_type VARCHAR(50),  -- time_overlap, resource_overlap
    detected_at TIMESTAMP DEFAULT NOW(),
    resolved_at TIMESTAMP,
    resolution_notes TEXT,

    INDEX(earlier_reservation_id),
    INDEX(later_reservation_id)
);
```

---

## 5. 容器與工作環境

```sql
-- 容器 / 工作環境
CREATE TABLE containers (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    reservation_id UUID NOT NULL REFERENCES reservations(id),
    name VARCHAR(255) NOT NULL,

    -- 資源配置
    image_id UUID REFERENCES images(id),
    image_uri VARCHAR(500),  -- full image URL if from external registry
    cpu_request INT,
    cpu_limit INT,
    ram_request_gb INT,
    ram_limit_gb INT,
    gpu_count INT,

    -- K8s 資源定義
    k8s_deployment_name VARCHAR(255),
    k8s_namespace VARCHAR(100),
    status VARCHAR(50),  -- pending, building, running, stopping, stopped

    -- 初始化與配置
    init_command TEXT,  -- startup script
    environment_variables JSONB,  -- { "PATH": "...", ... }
    mounted_pvcs JSONB,  -- [{"pvc_id": "...", "mount_path": "/data"}]

    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    started_at TIMESTAMP,
    stopped_at TIMESTAMP,

    INDEX(user_id),
    INDEX(reservation_id),
    INDEX(status)
);

-- 容器內的微服務（Jupyter, Code Server, etc.）
CREATE TABLE container_services (
    id UUID PRIMARY KEY,
    container_id UUID NOT NULL REFERENCES containers(id),
    service_type VARCHAR(50),  -- jupyter, code-server, ssh, tensorboard
    port INT,
    status VARCHAR(50),  -- pending, running, failed

    -- 存取 token（for reverse proxy validation）
    access_token VARCHAR(255),
    token_expires_at TIMESTAMP,
    last_accessed_at TIMESTAMP,

    -- URL & proxy config
    proxy_url VARCHAR(500),  -- e.g., /proxy/container/{id}/jupyter

    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),

    INDEX(container_id),
    INDEX(service_type)
);

-- 容器生命周期事件紀錄
CREATE TABLE container_events (
    id UUID PRIMARY KEY,
    container_id UUID NOT NULL REFERENCES containers(id),
    event_type VARCHAR(50),  -- created, started, failed, stopped
    message TEXT,
    timestamp TIMESTAMP DEFAULT NOW(),

    INDEX(container_id, timestamp)
);
```

---

## 6. PVC 與存儲

```sql
-- 個人/團隊 PVC 聲明
CREATE TABLE pvc_claims (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(id),  -- null if shared
    group_id UUID REFERENCES groups(id),  -- null if personal
    name VARCHAR(255) NOT NULL,
    size_gb INT NOT NULL,
    storage_class VARCHAR(100),  -- fast, standard, archive
    access_mode VARCHAR(50),  -- ReadWriteOnce, ReadOnlyMany, etc.
    description TEXT,

    -- K8s 定義
    k8s_pvc_name VARCHAR(255) UNIQUE NOT NULL,
    k8s_namespace VARCHAR(100) NOT NULL,
    status VARCHAR(50),  -- pending, bound, error

    -- 生命周期
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    deleted_at TIMESTAMP,

    INDEX(user_id),
    INDEX(group_id),
    INDEX(status)
);

-- 共用 dataset 配置
CREATE TABLE shared_datasets (
    id UUID PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE,
    pvc_id UUID NOT NULL REFERENCES pvc_claims(id),
    description TEXT,
    mounted_path VARCHAR(255),  -- 建議在容器內的掛載點
    is_readonly BOOLEAN DEFAULT TRUE,
    visible_groups JSONB,  -- [{"group_id": "...", "access": "read|readwrite"}]
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),

    INDEX(created_by)
);

-- PVC 使用量追蹤
CREATE TABLE pvc_usages (
    id UUID PRIMARY KEY,
    pvc_id UUID NOT NULL REFERENCES pvc_claims(id),
    timestamp TIMESTAMP NOT NULL,
    used_gb FLOAT,
    created_at TIMESTAMP DEFAULT NOW(),

    INDEX(pvc_id, timestamp)
);
```

---

## 7. 映像管理

```sql
-- 映像
CREATE TABLE images (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(id),  -- null if system/shared
    name VARCHAR(255) NOT NULL,
    description TEXT,

    -- 映像來源
    dockerfile_content TEXT,
    dockerfile_url VARCHAR(500),
    base_image VARCHAR(255),  -- FROM ... in Dockerfile

    -- 映像 tag & registry
    registry_uri VARCHAR(500),  -- registry.example.com/namespace/image
    latest_tag VARCHAR(100),  -- latest, v1.0, prod, etc.

    -- 安全掃描
    last_scanned_at TIMESTAMP,
    vulnerabilities_count INT,

    -- visibility
    is_public BOOLEAN DEFAULT FALSE,
    is_system_template BOOLEAN DEFAULT FALSE,

    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    deleted_at TIMESTAMP,

    INDEX(user_id),
    INDEX(is_system_template)
);

-- 映像 tag（版本管理）
CREATE TABLE image_tags (
    id UUID PRIMARY KEY,
    image_id UUID NOT NULL REFERENCES images(id),
    tag_name VARCHAR(100) NOT NULL,
    registry_digest VARCHAR(255),  -- SHA256
    size_mb INT,
    created_at TIMESTAMP DEFAULT NOW(),

    UNIQUE(image_id, tag_name),
    INDEX(image_id)
);

-- 映像構建任務
CREATE TABLE image_builds (
    id UUID PRIMARY KEY,
    image_id UUID NOT NULL REFERENCES images(id),
    build_tag VARCHAR(100),
    status VARCHAR(50),  -- pending, building, success, failed

    started_at TIMESTAMP,
    completed_at TIMESTAMP,
    build_duration_seconds INT,

    build_log_url VARCHAR(500),  -- S3 / log storage URL
    error_message TEXT,

    triggered_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMP DEFAULT NOW(),

    INDEX(image_id),
    INDEX(status)
);

-- 預設系統映像模板
CREATE TABLE system_image_templates (
    id UUID PRIMARY KEY,
    name VARCHAR(255) UNIQUE NOT NULL,
    description TEXT,
    base_image VARCHAR(255),
    recommended_use_case VARCHAR(255),  -- ml, data-science, dev, etc.
    created_at TIMESTAMP DEFAULT NOW(),

    INDEX(name)
);
```

---

## 8. 通知與稽核

```sql
-- 通知
CREATE TABLE notifications (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    type VARCHAR(50),  -- reservation_confirmed, deployment_failed, etc.
    subject VARCHAR(255),
    body TEXT,

    -- 發送狀態
    sent_at TIMESTAMP,
    read_at TIMESTAMP,
    delivery_method VARCHAR(50),  -- email, in_app, slack

    created_at TIMESTAMP DEFAULT NOW(),

    INDEX(user_id, read_at),
    INDEX(created_at)
);

-- 稽核日誌
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY,
    actor_id UUID REFERENCES users(id),  -- null if system action
    action VARCHAR(100),  -- create, update, delete, extend, ...
    resource_type VARCHAR(100),  -- reservation, container, gpu, ...
    resource_id VARCHAR(255),

    -- 變更內容
    old_values JSONB,
    new_values JSONB,

    -- 上下文
    ip_address INET,
    user_agent TEXT,

    created_at TIMESTAMP DEFAULT NOW(),

    INDEX(actor_id, created_at),
    INDEX(resource_type, resource_id),
    INDEX(created_at)
);

-- GPU 使用記錄（for billing / reporting）
CREATE TABLE gpu_usage_records (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    group_id UUID NOT NULL REFERENCES groups(id),
    container_id UUID REFERENCES containers(id),
    gpu_id UUID NOT NULL REFERENCES gpus(id),

    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP NOT NULL,
    duration_minutes INT,

    created_at TIMESTAMP DEFAULT NOW(),

    INDEX(user_id, start_time),
    INDEX(group_id, start_time),
    INDEX(created_at)
);

-- 配額追蹤（用於報表）
CREATE TABLE quota_tracking (
    id UUID PRIMARY KEY,
    group_id UUID NOT NULL REFERENCES groups(id),
    tracking_period VARCHAR(50),  -- 2026-W15, 2026-04, etc.
    gpu_hours_used FLOAT,
    gpu_hours_limit FLOAT,
    cpu_hours_used FLOAT,
    cpu_hours_limit FLOAT,

    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),

    UNIQUE(group_id, tracking_period),
    INDEX(group_id)
);
```

---

## 9. 架構考量

### 9.1 索引策略

- **高查詢量**的表（users, nodes, reservations, containers）應該有複合索引
  - 如 `reservations(status, start_time, end_time)` for 衝突檢查
  - 如 `containers(user_id, status, updated_at)` for 列表查詢

- **時間序列資料**（metrics snapshots）應該採用分區或歸檔策略
  - 保留最近 30 天的詳細資料，更舊的聚集或刪除

- **Soft delete** 使用 `deleted_at` 而不是移除，便於恢復與稽核

### 9.2 並發控制

- **預約衝突檢查** 需要行級鎖定或樂觀鎖（version column）
  - 建議 reservation 表加 `version INT` 欄位

- **MIG instance 分配** 使用 `SELECT ... FOR UPDATE` 確保原子性

- **Quota 檢查** 使用 Redis 作為分布式鎖

### 9.3 分區策略（大規模環境）

```sql
-- 按時間分區 metrics 表
CREATE TABLE gpu_metrics_snapshots_2026_04 PARTITION OF gpu_metrics_snapshots
    FOR VALUES FROM ('2026-04-01') TO ('2026-05-01');

-- 按使用者分區 audit logs（可選）
CREATE TABLE audit_logs_user_a PARTITION OF audit_logs
    FOR VALUES IN ('user-a-id', 'user-b-id', ...);
```

### 9.4 視圖（View）定義

```sql
-- 即時預約衝突視圖
CREATE VIEW v_reservation_conflicts AS
  SELECT
    r1.id as earlier_id,
    r2.id as later_id,
    r1.gpu_count,
    r1.start_time as r1_start,
    r2.start_time as r2_start
  FROM reservations r1
  JOIN reservations r2
    ON r1.gpu_count + r2.gpu_count >
       (SELECT count(*) FROM gpus)
    AND r1.end_time > r2.start_time
    AND r1.id < r2.id
  WHERE r1.status = 'active'
    AND r2.status = 'pending';

-- 群組配額使用視圖
CREATE VIEW v_group_quota_usage AS
  SELECT
    g.id,
    g.name,
    gq.gpu_hours_limit,
    (SELECT COALESCE(SUM(duration_minutes/60.0), 0)
     FROM gpu_usage_records gur
     WHERE gur.group_id = g.id
       AND gur.start_time >= date_trunc('week', NOW())) as gpu_hours_used,
    gq.max_concurrent_containers,
    (SELECT COUNT(*)
     FROM containers c
     WHERE c.group_id = g.id AND c.status = 'running') as containers_running
  FROM groups g
  LEFT JOIN group_quotas gq ON g.id = gq.group_id;
```

---

## 10. 遷移與初始化

### 10.1 初始化腳本（Flyway / Alembic）

```sql
-- V001__init_schema.sql: 建立基本表結構
-- V002__add_audit_logs.sql: 新增稽核系統
-- V003__add_mig_support.sql: MIG 表與欄位
-- V004__add_notification_templates.sql: 通知模板
-- ...
-- V00N__latest.sql
```

### 10.2 種子數據

```sql
-- system_image_templates 的初始數據
INSERT INTO system_image_templates (id, name, base_image, recommended_use_case)
VALUES
  ('uuid-1', 'pytorch-cuda12', 'nvidia/cuda:12.2-runtime-ubuntu22.04', 'ml'),
  ('uuid-2', 'tensorflow-cuda12', 'tensorflow/tensorflow:latest-gpu', 'ml'),
  ('uuid-3', 'jupyter-lab', 'jupyter/scipy-notebook:latest', 'data-science'),
  ('uuid-4', 'code-server-dev', 'codercom/code-server:latest', 'dev');
```

---

## 下一份文件

`03_API_SPEC.md` - RESTful API 端點詳細定義

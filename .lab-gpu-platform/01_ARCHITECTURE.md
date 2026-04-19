# Lab GPU 資源管理平台 — 技術架構規範

**版本**: 1.0
**更新日期**: 2026-04-19
**狀態**: 規格書（Phase 1 MVP）

---

## 目錄

1. [系統概述](#1-系統概述)
2. [架構分層](#2-架構分層)
3. [核心模組](#3-核心模組)
4. [角色與權限](#4-角色與權限)
5. [技術選型](#5-技術選型)
6. [系統流程](#6-系統流程)

---

## 1. 系統概述

### 1.1 定位

**Lab GPU Cloud Platform** 是一套自託管的 GPU/Kubernetes 資源管理與預約平台。使用者透過統一 SSO 入口：

- 查看集群中的 GPU 節點與資源狀態
- 申請與預約 GPU 資源（包含 MIG slice）
- 建立與管理個人工作環境容器（支援 Jupyter、Code Server）
- 管理個人與共用存儲（PVC）
- 管理自訂容器映像（Image Build）

管理員可：

- 納管 K8s 節點
- 配置 GPU/MIG 模式
- 設定群組與資源配額
- 監控整體資源利用率
- 處理衝突與維護

### 1.2 核心特性

| 特性 | 說明 |
|------|------|
| **SSO 整合** | 與 lab 帳號系統無縫整合，支援 Keycloak 作為 OIDC broker |
| **GPU 預約制** | 日曆式預約，非硬性時間切割，支援延期協調 |
| **MIG 支援** | 自動發現並管理 NVIDIA MIG 配置（僅管理員可配置） |
| **工作環境代理** | 透過平台反向代理安全存取 Jupyter、code-server、SSH |
| **Kubernetes 原生** | 基於 K8s API，使用 YAML/CRD 管理資源定義 |
| **自動節點納管** | 新 node 加入後自動發現並納入平台 |
| **細粒度授權** | RBAC + 群組式資源配額控制 |

---

## 2. 架構分層

### 2.1 邏輯分層

```
┌─────────────────────────────────────────────────────────────┐
│                        使用者端                               │
│  Web Browser / CLI / IDE (VS Code Remote Proxy)             │
└────────────────────┬────────────────────────────────────────┘
                     │ HTTPS / WebSocket
                     ▼
┌─────────────────────────────────────────────────────────────┐
│                   Gateway & Authentication Layer             │
│  ┌─────────────────────────────────────────────────────────┐ │
│  │ Ingress / Reverse Proxy (Traefik / nginx-ingress)      │ │
│  │ - OIDC 重定向 / session 驗證                            │ │
│  │ - TLS termination                                      │ │
│  └─────────────────────────────────────────────────────────┘ │
└────────────────────┬────────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────────┐
│                   Frontend Application Layer                  │
│  ┌──────────────────────┐  ┌──────────────────────┐         │
│  │  Web UI (Next.js)    │  │  CLI (Go/Rust)       │         │
│  │  ├─ Dashboard       │  │  ├─ reserve GPU      │         │
│  │  ├─ Node Overview   │  │  ├─ create workspace │         │
│  │  ├─ Reservation UI  │  │  └─ attach terminal  │         │
│  │  ├─ Jupyter/CodeSvr└──────────────────────────┘         │
│  └──────────────────────┘                                   │
└────────────────────┬────────────────────────────────────────┘
                     │ REST API / gRPC
                     ▼
┌─────────────────────────────────────────────────────────────┐
│                   Backend API Server Layer                    │
│  ┌──── NestJS / FastAPI Application ────────────────────┐   │
│  │                                                       │   │
│  │  API Handlers & Business Logic:                      │   │
│  │  ├─ User & Auth Service                             │   │
│  │  ├─ Node & GPU Inventory Service                    │   │
│  │  ├─ Reservation & Scheduling Service                │   │
│  │  ├─ Container Lifecycle Service                     │   │
│  │  ├─ PVC & Storage Service                           │   │
│  │  ├─ Image Build Service                             │   │
│  │  ├─ Notification Service                            │   │
│  │  └─ Audit & Metrics Service                         │   │
│  │                                                       │   │
│  └───────────────────┬───────────────────────────────────┘   │
└────────────────────┬────────────────────────────────────────┘
                     │ K8s API / DB Query / Redis
                     ▼
┌─────────────────────────────────────────────────────────────┐
│            Data & Service Integration Layer                   │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐       │
│  │ PostgreSQL   │  │ Redis Cache  │  │ K8s API      │       │
│  │ ├─ users     │  │ ├─ sessions  │  │ ├─ watch API│       │
│  │ ├─ nodes     │  │ ├─ quotas    │  │ ├─ apply    │       │
│  │ ├─ gpus      │  │ ├─ locks     │  │ └─ list     │       │
│  │ ├─ reserv.  │  │ └─ temp data │  │              │       │
│  │ └─ audit     │  │              │  │ Keycloak    │       │
│  └──────────────┘  └──────────────┘  │ (OIDC)      │       │
└────────────────────┬────────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────────┐
│              Kubernetes Cluster (Execution Layer)            │
│  ┌─────────────────────────────────────────────────────────┐ │
│  │  Control Plane (API Server, etcd, controller-manager)  │ │
│  └─────────────────────────────────────────────────────────┘ │
│  ┌─────────────────────────────────────────────────────────┐ │
│  │  Worker Nodes (with GPU)                              │ │
│  │  ├─ NVIDIA GPU Operator (drivers, device plugin)      │ │
│  │  ├─ NVIDIA MIG Manager (MIG configuration)            │ │
│  │  ├─ kubelet + container runtime                       │ │
│  │  └─ Pods / Deployments / StatefulSets / Jobs          │ │
│  └─────────────────────────────────────────────────────────┘ │
│  ┌─────────────────────────────────────────────────────────┐ │
│  │  Observability (Prometheus + Grafana + DCGM exporter)  │ │
│  └─────────────────────────────────────────────────────────┘ │
│  ┌─────────────────────────────────────────────────────────┐ │
│  │  Admission Control (Kueue quota & fair-share)          │ │
│  └─────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

### 2.2 進程與容器拓撲

```
┌──────────────────────────────────────────────────────────┐
│            K8s Cluster (Dedicated Namespace)             │
├──────────────────────────────────────────────────────────┤
│                                                          │
│  ┌─ lab-gpu-system namespace ─────────────────────────┐ │
│  │                                                     │ │
│  │  Pod: backend-api-0,1,2,... (3x replicas)         │ │
│  │    └─ Container: api-server (NestJS/FastAPI)      │ │
│  │                                                     │ │
│  │  Pod: frontend-0,1,... (2x replicas)              │ │
│  │    └─ Container: web-ui (Next.js static)          │ │
│  │                                                     │ │
│  │  Pod: scheduler-0 (singleton)                     │ │
│  │    └─ Container: reservation-engine & reconciler  │ │
│  │                                                     │ │
│  │  Pod: notification-worker-0,1,... (2x)            │ │
│  │    └─ Container: notification service & queue     │ │
│  │                                                     │ │
│  │  Pod: proxy-reverse-0,1,... (2x replicas)         │ │
│  │    └─ Container: reverse proxy (Traefik)          │ │
│  │       for code-server, jupyter, ssh forwarding    │ │
│  │                                                     │ │
│  └─────────────────────────────────────────────────────┘ │
│                                                          │
│  ┌─ lab-gpu-workspaces namespace ──────────────────────┐ │
│  │                                                     │ │
│  │  StatefulSet: user-workspace-{user-id}            │ │
│  │    ├─ Container: code-server or jupyter           │ │
│  │    ├─ Container: SSH sidecar                      │ │
│  │    ├─ Volume: home PVC                            │ │
│  │    └─ Volume: shared dataset PVC (ro)             │ │
│  │                                                     │ │
│  │  Job: image-build-{job-id}                        │ │
│  │    ├─ Container: docker build / buildkit          │ │
│  │    └─ Volume: build cache PVC                     │ │
│  │                                                     │ │
│  └─────────────────────────────────────────────────────┘ │
│                                                          │
│  ┌─ storage class ─────────────────────────────────────┐ │
│  │ ├─ fast (NVMe SSD for home)                        │ │
│  │ ├─ standard (HDD for dataset)                      │ │
│  │ └─ archive (long-term backup)                      │ │
│  └─────────────────────────────────────────────────────┘ │
│                                                          │
└──────────────────────────────────────────────────────────┘
```

---

## 3. 核心模組

### 3.1 使用者與認證模組 (Auth & User Management)

**職責**：
- 與 Keycloak 整合 OIDC 流程
- Session 與 token 管理
- 使用者個資與偏好設定

**核心實體**：
- `users` - 使用者基本資訊
- `user_sessions` - 登入狀態
- `user_preferences` - UI 偏好、時區、locale
- `oauth2_providers` - OIDC 配置

**API 端點**（示例）：
```
POST   /auth/oidc/authorize
POST   /auth/oidc/callback
GET    /api/v1/users/me
GET    /api/v1/users/{id}
POST   /api/v1/users/{id}/session/logout
```

---

### 3.2 節點與 GPU 清冊模組 (Node & GPU Inventory)

**職責**：
- 監視 K8s node 清冊
- 自動發現 GPU 設備
- 追蹤 GPU 與 MIG instance 狀態
- 提供即時資源可用性

**核心實體**：
```sql
-- 節點
nodes (id, name, status, cpu_allocatable, ram_allocatable, ...)

-- GPU 設備
gpus (id, node_id, index, model, vram_gb, supports_mig, ...)

-- MIG instance
gpu_instances
  (id, gpu_id, mig_profile, uuid, max_mem_gb, status, ...)

-- 資源快照（供監控）
node_metrics_snapshots
  (timestamp, node_id, cpu_used, ram_used, gpu_utilization, ...)
```

**核心邏輯**：
- 啟動時掃描已有 node 與 GPU，以後透過 K8s watch 增量更新
- 每秒收集 DCGM metrics，存入 Prometheus（非詳細 DB 存儲）
- 預約檢查時查詢 `gpu_instances` 的可用 slot

**API 端點**：
```
GET    /api/v1/nodes
GET    /api/v1/nodes/{id}/gpus
GET    /api/v1/gpus/{id}
GET    /api/v1/gpus/{id}/instances
GET    /api/v1/nodes/metrics/current
```

---

### 3.3 預約與排程模組 (Reservation & Scheduling)

**職責**：
- 建立與管理預約記錄
- 衝突檢測與排隊邏輯
- 預約生命週期管理（pending → active → completed/expired）
- 發送提醒與逾時通知

**核心實體**：
```sql
reservations
  (id, user_id, group_id, status, start_time, end_time,
   gpu_count, cpu_cores, ram_gb, node_preference, notes, ...)

reservation_resources
  (id, reservation_id, gpu_id, mig_slice_id, ...)
  -- 實際分配了哪些 GPU / MIG

maintenance_windows
  (id, node_id, reason, start_time, end_time, ...)
  -- 管理員可設定維護時段
```

**核心流程** - 預約申請：

```
1. 使用者提交預約表單
   ├─ CPU/RAM/GPU 需求
   ├─ 節點偏好
   ├─ 時間區間
   └─ 特殊需求 (base image, PVC, etc.)

2. 系統驗證
   ├─ 檢查時間是否與維護窗口衝突
   ├─ 檢查節點容量是否足夠
   ├─ 檢查群組 quota 是否超限
   └─ 檢查使用者權限

3. 分配資源
   ├─ 選擇最適合的節點（優先順序：偏好 > 可用資源 > 網路延遲）
   ├─ 從可用 GPU/MIG 中選取
   └─ 記錄 reservation_resources

4. 生成預約確認
   ├─ 分配 reservation ID
   ├─ 發送確認郵件
   └─ UI 顯示預約周期
```

**API 端點**：
```
POST   /api/v1/reservations
GET    /api/v1/reservations/{id}
PATCH  /api/v1/reservations/{id}
DELETE /api/v1/reservations/{id}
POST   /api/v1/reservations/{id}/extend
GET    /api/v1/reservations/me
GET    /api/v1/reservations/calendar?start_date=...&end_date=...
```

---

### 3.4 容器生命週期模組 (Container Lifecycle)

**職責**：
- 建立、更新、刪除容器（Deployment/StatefulSet/Job）
- 綁定預約與容器
- 強制執行時間限制（不在預約期間無法啟動）

**核心實體**：
```sql
containers
  (id, user_id, reservation_id, name, image, status,
   cpu_limit, ram_limit_gb, gpu_count, created_at, ...)

container_services
  (id, container_id, service_type, port, status,
   token, session_id, ...)
  -- 若啟用了 jupyter/code-server，track 這些微服務
```

**狀態機**：
```
PENDING (等待預約時間開始)
  ↓
BUILDING (拉取 image、init command)
  ↓
RUNNING (已啟動，使用者可連線)
  ↓
STOPPING (時間已滿或使用者要求)
  ↓
STOPPED (可重啟或刪除)
```

**核心邏輯**：
- 容器啟動時檢查目前時間是否在預約期間，若否拒絕
- 預約到期前 1 小時發送通知
- 預約到期後若後續有人排隊，每 5 分鐘發送「釋放資源」提醒

**API 端點**：
```
POST   /api/v1/containers
GET    /api/v1/containers/{id}
POST   /api/v1/containers/{id}/start
POST   /api/v1/containers/{id}/stop
DELETE /api/v1/containers/{id}
PATCH  /api/v1/containers/{id}
```

---

### 3.5 PVC 與存儲模組 (Storage Management)

**職責**：
- 建立個人 PVC
- 管理共用 dataset PVC
- 顯示使用量與清理策略

**核心實體**：
```sql
pvc_claims
  (id, user_id, name, size_gb, storage_class,
   is_shared, group_id, access_mode, ...)

shared_datasets
  (id, name, mounted_path, description, group_ids,
   is_readonly, ...)
```

**API 端點**：
```
POST   /api/v1/pvcs
GET    /api/v1/pvcs/{id}
DELETE /api/v1/pvcs/{id}
GET    /api/v1/pvcs/{id}/usage
PATCH  /api/v1/pvcs/{id}
GET    /api/v1/datasets/shared
```

---

### 3.6 映像管理模組 (Image Management)

**職責**：
- 接受使用者上傳 Dockerfile
- 執行 image build
- 管理 image registry (Docker Hub / private registry)
- 提供預設模板

**核心實體**：
```sql
images
  (id, user_id, name, dockerfile_url, base_image,
   status, registry_uri, tags, created_at, ...)

image_builds
  (id, image_id, status, build_log_url, started_at,
   completed_at, ...)
```

**API 端點**：
```
POST   /api/v1/images/build
GET    /api/v1/images/{id}
GET    /api/v1/images/{id}/build-log
GET    /api/v1/images/templates/defaults
DELETE /api/v1/images/{id}
```

---

### 3.7 通知模組 (Notification Service)

**職責**：
- 發送郵件提醒
- 推播通知在 UI
- 追蹤通知狀態

**核心實體**：
```sql
notifications
  (id, user_id, type, subject, body, sent_at, read_at, ...)

notification_templates
  (id, template_key, subject_template, body_template, ...)
```

**觸發事件**：
- 預約確認
- 預約即將開始（1 小時前）
- 預約即將結束（10 分鐘前）
- 預約已逾時（每 5 分鐘直到釋放）
- 後續有人排隊，請釋放資源
- 容器建立失敗
- 配額即將耗盡

---

### 3.8 稽核與監控模組 (Audit & Metrics)

**職責**：
- 記錄所有重要操作
- 收集使用量統計
- 提供管理者報表

**核心實體**：
```sql
audit_logs
  (id, actor_id, action, resource_type, resource_id,
   changes, timestamp, ip_address, ...)

gpu_usage_records
  (id, user_id, node_id, gpu_id, start_time, end_time,
   duration_hours, ...)

quota_tracking
  (id, group_id, period (week/month), gpu_hours_used,
   gpu_hours_limit, cpu_hours_used, ...)
```

**報表示例**：
- GPU 時數排行榜（按使用者、按群組）
- node 利用率趨勢
- 預約衝突/逾時事件統計
- image build 成功率

---

## 4. 角色與權限

### 4.1 內建角色

| 角色 | 職能 | 權限範例 |
|------|------|---------|
| **User** | 一般使用者 | 申請預約、建立容器（自己的）、管理個人 PVC/image |
| **Group Admin** | 群組管理員 | 查看群組成員所有資源、設定群組 quota |
| **Platform Admin** | 平台管理員 | 納管節點、設定 GPU/MIG、修改群組配置、審計 logs |
| **Node Admin** | 節點管理員（可選） | 管理特定節點的 GPU、MIG 配置、維護窗口 |

### 4.2 權限檢查清單

建立預約時須驗證：
- [ ] 使用者已驗證身份
- [ ] 使用者屬於某個群組
- [ ] 使用者/群組有預約此時段/GPU 的權限
- [ ] 群組剩餘 quota > 需求
- [ ] 節點允許此群組使用
- [ ] 無維護窗口衝突

建立容器時須驗證：
- [ ] 對應預約存在且有效
- [ ] 當前時間在預約期間內
- [ ] 工作環境映像可存取

由 Keycloak 與 DB 層結合驗證。

---

## 5. 技術選型

### 5.1 核心元件

| 層級 | 元件 | 版本建議 | 說明 |
|------|------|---------|------|
| **認證** | Keycloak | 24.0+ | OIDC broker，與 lab SSO 整合 |
| **前端** | Next.js | 14.x | App Router，TypeScript，SSR |
| **後端** | NestJS / FastAPI | NestJS 10.x / FastAPI 0.104+ | 微服務友善，可選 |
| **DB** | PostgreSQL | 15.x+ | 關聯式資料，ORM 使用 TypeORM (NestJS) 或 SQLAlchemy (FastAPI) |
| **快取** | Redis | 7.x | Session、quota lock、temp data |
| **K8s** | Kubernetes | 1.28+ | 確保支援 MIG feature discovery |
| **GPU Op** | NVIDIA GPU Operator | 24.3+ | 自動部署驅動、device plugin、MIG manager |
| **Observability** | Prom + Grafana + DCGM | 最新 | GPU 監控 |
| **反向代理** | Traefik / nginx-ingress | 最新 | OIDC 中介、TLS、路由 |
| **容器運行** | Docker / containerd | 最新 | Container runtime |
| **IaC / Deploy** | Helm + Kustomize | 最新 | 聲明式配置 |

### 5.2 架構決策紀錄 (ADR)

**ADR-01: 為何不用 Kueue 作為 Reservation Engine？**
- Kueue 專注於「何時可以開始工作」的准入控制與公平共享
- 我們需要「某個人在特定時段的預約」，這是 calendar/availability 問題
- 決策：平台自訂 reservation engine，K8s/Kueue 為執行層

**ADR-02: MIG 配置為何只開放管理員？**
- MIG profile 變更會影響使用中的 GPU instances
- 一般使用者若任意切，會造成運行中的工作負載異常終止
- 決策：只有管理員可變更 MIG profile；使用者選擇「可用的 slice 類型」

**ADR-03: 為何不自動強制關閉過期預約？**
- 長時間訓練（超過 24h）很常見
- 硬砍會導致數日訓練丟失
- 決策：到期前發提醒，到期後若後續有人排隊則高頻提醒，管理員可手動介入

---

## 6. 系統流程

### 6.1 使用者申請 GPU 預約流程

```
┌─ 使用者訪問 Web UI ─────────────────────────────┐
│                                                │
├─ Step 1: 登入                                 │
│  ├─ 重定向至 Keycloak OIDC                    │
│  ├─ 驗證成功後取得 token                      │
│  └─ 存入 session / httpOnly cookie            │
│                                                │
├─ Step 2: 瀏覽節點與 GPU 狀態                  │
│  ├─ 前端呼叫 GET /api/v1/nodes                │
│  ├─ 後端查詢 nodes, gpus, gpu_instances 表   │
│  └─ 即時顯示每張 GPU 的可用狀態              │
│                                                │
├─ Step 3: 填寫預約表單                        │
│  ├─ 選擇資源（CPU/RAM/GPU/MIG）              │
│  ├─ 選擇時間（開始─結束）                    │
│  ├─ 選擇節點偏好或「自動」                   │
│  ├─ 選擇 base image / PVC / 其他選項        │
│  └─ 後端實時驗證容量（顯示「可用」或「滿」） │
│                                                │
├─ Step 4: 提交申請                            │
│  ├─ 前端 POST /api/v1/reservations           │
│  ├─ 後端檯查                                 │
│  │  ├─ 使用者有效性與群組身份檢查            │
│  │  ├─ quota 檢查                           │
│  │  ├─ 時間衝突檢查                          │
│  │  └─ 節點容量驗證                          │
│  │                                            │
│  ├─ 通過驗證後                               │
│  │  ├─ 建立 reservation 記錄                 │
│  │  ├─ 指派具體 GPU / MIG instance          │
│  │  ├─ 建立 container（狀態=PENDING）       │
│  │  └─ 發送確認郵件                          │
│  │                                            │
│  └─ 返回 reservation ID & 預約詳情           │
│                                                │
└─ Step 5: 使用者預留時間並等候 ────────────────────┘
   ├─ 預約時間到達時，UI 顯示「就緒」與「啟動」按鈕
   ├─ 使用者點擊啟動 → container 轉態變為 RUNNING
   ├─ 若啟動失敗（如 image pull 超時），記錄錯誤
   └─ 使用者可透過 code-server / Jupyter / SSH 連接
```

### 6.2 平台後台 - 定期預約檢查 (Reconciliation Loop)

```
每隔 30 秒執行：

1. 掃描所有 ACTIVE 預約
   ├─ 檢查目前時間是否已超出預約結束時間
   └─ 記錄 overdue_reservations

2. 對於 overdue，檢查後續排隊
   ├─ 查詢同一 GPU/node 的後續預約
   │  └─ 若存在，每 5 分鐘發送提醒通知
   ├─ 記錄衝突事件於 audit_logs
   └─ 管理員 UI 顯示「即將發生衝突」警示

3. 對於即將到期（< 1 小時）
   ├─ 發送「預留即將結束」郵件
   └─ UI 顯示倒數計時

4. 清理已完成預約
   ├─ 若預約完成且容器已停止 3 天以上
   └─ 移至歷史表以便稽核
```

---

## 7. 附錄：技術棧快速參考

```yaml
Frontend:
  - Framework: Next.js 14 (App Router)
  - Language: TypeScript
  - UI: shadcn/ui + Tailwind CSS
  - State: TanStack Query / React Hook Form
  - Charts: Recharts / Plotly

Backend:
  - Framework: NestJS 10 (或 FastAPI 0.104+)
  - Language: TypeScript (NestJS) / Python (FastAPI)
  - ORM: TypeORM (NestJS) / SQLAlchemy (FastAPI)
  - Queue: bull (NestJS) / Celery (FastAPI)
  - Validation: class-validator (NestJS) / Pydantic (FastAPI)

Database:
  - Primary: PostgreSQL 15.x
  - Schema: migrations via Typeorm/Alembic
  - Cache: Redis 7.x

Kubernetes:
  - Version: 1.28+
  - Container Runtime: containerd
  - GPU Plugin: NVIDIA GPU Operator 24.3+
  - Admission: Kueue (for quota, optional for MVP)
  - Package Manager: Helm 3.12+

Observability:
  - Metrics: Prometheus (scrape interval 15s)
  - Visualization: Grafana 10+
  - GPU Metrics: NVIDIA DCGM Exporter
  - Logs: ELK / Loki (可選)
  - Tracing: Jaeger (可選，phase 2)

Security:
  - OIDC Provider: Keycloak 24.0+
  - TLS: Let's Encrypt / corporate CA
  - Authorization: RBAC + 自訂群組模型
  - Secret Management: Kubernetes secrets / Sealed Secrets

IaC & CI/CD:
  - Infrastructure: Terraform (可選) / Helm
  - CI: GitHub Actions / GitLab CI
  - Scanning: Trivy (image), SonarQube (code)
  - GitOps: ArgoCD (可選)
```

---

**下一份文件**：`02_DATA_MODEL.md` - 詳細的資料庫設計

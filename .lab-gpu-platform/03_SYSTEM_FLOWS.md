# Lab GPU 資源管理平台 — 系統流程圖與序列圖

**版本**: 1.0

---

## 1. 使用者預約流程

```mermaid
sequenceDiagram
    participant User as 使用者 (瀏覽器)
    participant Frontend as 前端 (Next.js)
    participant Gateway as API Gateway<br/>(Ingress + OIDC)
    participant Backend as 後端 API<br/>(NestJS)
    participant DB as PostgreSQL
    participant K8s as Kubernetes<br/>API
    participant Email as 郵件服務

    User->>Frontend: 1. 訪問首頁
    Frontend->>Gateway: 2. 檢查 token
    alt Token 失效
        Gateway->>Frontend: 3a. 重定向至 Keycloak OIDC
        User->>Gateway: 3b. 登入並授權
        Gateway->>Frontend: 3c. 返回新 token
    else Token 有效
        Gateway->>Frontend: 3d. 驗證通過
    end

    Frontend->>Backend: 4. GET /api/v1/nodes
    Backend->>DB: 5. 查詢 nodes, gpus, gpu_instances
    DB-->>Backend: 6. 返回節點清冊
    Backend-->>Frontend: 7. JSON: 節點列表 + GPU 狀態

    Frontend->>Frontend: 8. 渲染節點與 GPU 拓撲圖

    User->>Frontend: 9. 填寫預約表單<br/>(CPU/RAM/GPU/時間)

    Frontend->>Frontend: 10. 客戶端驗證表單

    Frontend->>Backend: 11. POST /api/v1/reservations<br/>{...申請參數...}

    Backend->>Backend: 12. 驗證使用者身份與群組
    Backend->>DB: 13. 檢查群組 quota
    DB-->>Backend: 14. 配額使用情況

    alt 配額超限
        Backend-->>Frontend: 15a. HTTP 400: 配額不足
        Frontend->>User: 15b. 顯示錯誤訊息
    else 配額充足
        Backend->>DB: 16. 檢查時間衝突與節點容量
        DB-->>Backend: 17. 衝突檢查結果

        alt 有衝突
            Backend-->>Frontend: 18a. HTTP 409: 資源衝突
            Frontend->>User: 18b. 顯示衝突詳情與替代方案
        else 無衝突/容量足夠
            Backend->>DB: 19. 建立 reservation 記錄
            Backend->>DB: 20. 建立 reservation_resources 記錄
            Backend->>DB: 21. 建立 container 記錄 (status=PENDING)
            Backend->>DB: 22. 記錄稽核日誌

            Backend->>Email: 23. 發送確認郵件
            Email-->>User: 24. 郵件傳達（非同步）

            Backend-->>Frontend: 25. HTTP 201: 預約成功
            Frontend->>User: 26. 顯示預約詳情與倒數
        end
    end
```

---

## 2. 容器啟動流程

```mermaid
sequenceDiagram
    participant User as 使用者
    participant Frontend as 前端
    participant Backend as 後端 API
    participant DB as 資料庫
    participant K8s as Kubernetes
    participant Container as 容器<br/>(Pod)
    participant Jupyter as Jupyter<br/>Server

    User->>Frontend: 1. 點擊「啟動容器」
    Frontend->>Backend: 2. POST /api/v1/containers/{id}/start

    Backend->>DB: 3. 查詢 container 與 reservation
    DB-->>Backend: 4. 容器配置 + 預約詳情

    alt 不在預約時間內
        Backend-->>Frontend: 5a. HTTP 403: 預約時間未開始或已完束
        Frontend->>User: 5b. 顯示警告
    else 在預約時間內
        Backend->>DB: 6. 檢查容器是否已執行

        alt 已在執行
            Backend-->>Frontend: 7a. HTTP 409: 容器已執行
        else 容器未執行
            Backend->>K8s: 8. 檢查 K8s API 連線
            K8s-->>Backend: 9. 連線正常

            Backend->>K8s: 10. Apply Deployment YAML<br/>(image, resource, PVC mount)
            K8s->>K8s: 11. scheduler 調度 Pod
            K8s->>K8s: 12. kubelet pull image
            K8s->>Container: 13. 啟動 Pod
            Container->>Jupyter: 14. 啟動 Jupyter server

            K8s->>K8s: 15. 等待 Pod Ready (最多 5 分鐘)

            alt 啟動失敗
                K8s-->>Backend: 16a. Pod 失敗（如 image pull timeout）
                Backend->>DB: 16b. 更新 container status = FAILED
                Backend->>Email: 16c. 發送失敗通知
                Backend-->>Frontend: 16d. HTTP 500: 啟動失敗
            else 啟動成功
                K8s-->>Backend: 17a. Pod Running
                Backend->>DB: 17b. 更新 container status = RUNNING
                Backend->>DB: 17c. 建立 container_service (jupyter)
                Backend->>DB: 17d. 生成訪問 token

                Backend-->>Frontend: 18. HTTP 200: 容器已啟動
                Frontend->>User: 19. 顯示「開啟 Jupyter」按鈕

                User->>Frontend: 20. 點擊「開啟 Jupyter」
                Frontend->>Backend: 21. GET /proxy/container/{id}/jupyter/lab?token=...
                Backend->>Backend: 22. 驗證 token 與 session
                Backend->>Jupyter: 23. 反向代理連線
                Jupyter-->>User: 24. 返回 Jupyter Web UI
            end
        end
    end
```

---

## 3. 後台調協流程（Reservation Reconciliation Loop）

```mermaid
flowchart TD
    Start["⏲️ 每 30 秒執行一次"] --> FetchActive["1️⃣ 查詢所有 ACTIVE 預約"]

    FetchActive --> CheckExpiry{"2️⃣ 檢查是否已超<br/>預約結束時間"}

    CheckExpired --"是"--> FetchNext["3️⃣ 查詢後續預約<br/>(同一 GPU)"]
    CheckExpired --"否"--> CheckSoon{"已完成全部<br/>檢查？"}

    FetchNext --> CheckExists{"後續有人<br/>排隊中？"}

    CheckExists --"有"--> RecordConflict["4️⃣ 記錄衝突<br/>+ 發送提醒"]
    CheckExists --"否"--> MarkCompleted["5️⃣ 標記為已完成"]

    RecordConflict --> NotifyUser["6️⃣ 發送郵件提醒<br/>『請釋放資源』"]
    MarkCompleted --> UpdateAudit["記錄稽核日誌"]
    NotifyUser --> CheckSoon
    UpdateAudit --> CheckSoon

    CheckSoon --"是"--> CheckSoon2{"檢查即將<br/>到期？"}
    CheckSoon --"否"--> Sleep["⏸️ 等待 30 秒"]

    CheckSoon2 --"< 1 小時"--> Remind["7️⃣ 發送『即將到期』郵件"]
    CheckSoon2 --">= 1 小時"--> Skip["跳過"]

    Remind --> Sleep
    Skip --> Sleep
    Sleep --> Start

    style Start fill:#e1f5ff
    style RecordConflict fill:#ffccbc
    style Remind fill:#fff9c4
    style MarkCompleted fill:#c8e6c9
```

---

## 4. MIG 配置流程（管理員）

```mermaid
sequenceDiagram
    participant Admin as 管理員
    participant AdminUI as 管理後台
    participant Backend as 後端 API
    participant DB as 資料庫
    participant GPUOp as GPU Operator<br/>(MIG Manager)
    participant GPU as 物理 GPU

    Admin->>AdminUI: 1. 進入「GPU 管理」頁面
    AdminUI->>Backend: 2. GET /api/v1/admin/gpus
    Backend->>DB: 3. 查詢所有 GPU
    DB-->>Backend: 4. GPU 清冊 + 當前 MIG 配置
    Backend-->>AdminUI: 5. JSON 返回

    AdminUI->>Admin: 6. 顯示 GPU 拓撲與現有 MIG profile

    Admin->>AdminUI: 7. 選擇某張 GPU，點擊「變更 MIG 配置」
    AdminUI->>AdminUI: 8. 彈出模態框：<br/>選擇新 profile (e.g., mig-2g.10gb)

    Admin->>AdminUI: 9. 確認變更
    AdminUI->>Backend: 10. PATCH /api/v1/admin/gpus/{id}/mig-profile<br/>{profile: "mig-2g.10gb"}

    Backend->>DB: 11. 查詢該 GPU 的使用情況
    DB-->>Backend: 12. 當前 instance 清冊

    alt GPU 正在被使用
        Backend-->>AdminUI: 13a. HTTP 409: GPU 被使用中<br/>『至少 N 個容器在使用此 GPU』
        AdminUI->>Admin: 13b. 顯示衝突，建議：<br/>等待用戶釋放/強制停止容器
    else GPU 未被使用
        Backend->>GPUOp: 14. 呼叫 GPU Operator MIG Manager<br/>執行 MIG profile 變更
        GPUOp->>GPU: 15. 下達 nvidia-smi 指令
        GPU->>GPU: 16. 重新切割 GPU instance
        GPU-->>GPUOp: 17. MIG instances 重新初始化
        GPUOp-->>Backend: 18. 成功回應

        Backend->>DB: 19. 清空舊 gpu_instances
        Backend->>DB: 20. 為新 profile 建立 gpu_instances 記錄
        Backend->>DB: 21. 記錄稽核日誌

        Backend-->>AdminUI: 22. HTTP 200: MIG 配置已更新
        AdminUI->>Admin: 23. 即時刷新 GPU 狀態
    end
```

---

## 5. SSO 登入流程

```mermaid
flowchart LR
    User["👤 使用者"] --> Browser["🌐 瀏覽器<br/>(localhost:3000)"]
    Browser -->|無 token| Platform["🔐 Lab GPU Platform<br/>(前端)"]

    Platform -->|重定向至| OIDC["🔑 Keycloak OIDC<br/>authorize 端點"]

    OIDC -->|跳轉至| IdP["🏢 Lab SSO<br/>(LDAP/AD/自訂)"]

    IdP -->|帳號/密碼驗證| User
    User -->|驗收| IdP

    IdP -->|回伯 token| OIDC
    OIDC -->|附帶 code| Platform

    Platform -->|呼叫 callback API| Backend["API Server<br/>(NestJS)"]

    Backend -->|驗證 code| OIDC
    OIDC -->|返回 ID token<br/>+ Access token| Backend

    Backend -->|檢查/建立 user| DB[("📊 PostgreSQL<br/>users 表")]

    Backend -->|返回 session<br/>+ httpOnly cookie| Platform

    Platform -->|重定向至| Dashboard["📊 Dashboard<br/>(已驗證)"]

    style User fill:#fff9c4
    style Backend fill:#c8e6c9
    style DB fill:#bbdefb
    style Dashboard fill:#c8e6c9
```

---

## 6. GPU 資源可用性時間軸圖

```
Node: A100-node-01 | GPU 0 (VRAM: 80GB)

時間軸:
┌─────────────────────────────────────────────────────────┐
│ Week 18 (Apr 19-25)                                    │
├─────────────────────────────────────────────────────────┤
│                                                         │
│ Sat Apr 19 ─────────────────────────────────────────── │
│ □□□□□□□□ AVAILABLE                                     │
│                                                         │
│ Sun Apr 20 ─────────────────────────────────────────── │
│ ■■■■□□□□ USER_A (09:00-17:00)                         │
│           ▲─ Reservation ID: res-001                   │
│                                                         │
│ Mon Apr 21 ─────────────────────────────────────────── │
│ ■■■■■■■■ USER_B (08:00-22:00)                         │
│ ░░░░     ▲─ Pending: USER_C (22:00-06:00 next day)   │
│           [conflict: need extension]                   │
│                                                         │
│ Tue Apr 22 ─────────────────────────────────────────── │
│ ░░░░■■■■ USER_C (00:00-16:00)                         │
│     ▲                                                  │
│     Extended from USER_B                              │
│                                                         │
│ Wed Apr 23 ─────────────────────────────────────────── │
│ □□□□□□□□ AVAILABLE                                     │
│                                                         │
│ 圖例：                                                 │
│  ■ = 已預約 (active)                                   │
│  ░ = 待確認/衝突中                                     │
│  □ = 可用                                              │
│  ▲ = 有特殊標記                                        │
└─────────────────────────────────────────────────────────┘
```

---

## 7. 系統整體狀態圖

```mermaid
stateDiagram-v2
    [*] --> Cluster_Init: 部署完成

    Cluster_Init --> Monitoring: 啟動監控
    Monitoring --> Ready: 所有系統 Ready
    Ready --> Running: 接收申請

    Running --> Processing_Reservation: 使用者申請
    Processing_Reservation --> Conflict_Check: 檢查資源衝突

    Conflict_Check --> Queue_Pending: 衝突 → 排隊等待
    Conflict_Check --> Reservation_Active: 無衝突 → 預約有效

    Queue_Pending --> Reservation_Active: 前序釋放

    Reservation_Active --> Container_Running: 使用者啟動
    Container_Running --> Container_Using: 工作執行中

    Container_Using --> Overdue_Check: 定期檢查
    Overdue_Check --> Overdue_Grace_Period: 已過期<br/>有後續排隊
    Overdue_Grace_Period --> Force_Stop: 管理員介入

    Overdue_Check --> Container_Stop: 時間內停止
    Container_Using --> Container_Stop: 使用者停止
    Container_Stop --> Container_Cleanup: 清理資源
    Container_Cleanup --> Reservation_Completed: 預約完成

    Force_Stop --> Reservation_Completed

    Reservation_Completed --> Running: 其他預約進行中

    Running --> Maintenance: 執行維護
    Maintenance --> Running: 維護結束

    Running --> Degraded: 部分故障
    Degraded --> Running: 故障恢復
    Degraded --> Shutdown: 無法恢復

    Shutdown --> [*]

    style Ready fill:#c8e6c9
    style Running fill:#fff9c4
    style Overdue_Grace_Period fill:#ffccbc
    style Degraded fill:#ffcdd2
```

---

## 8. 微服務調用拓撲

```mermaid
graph TB
    subgraph K8s["Kubernetes Cluster"]
        subgraph system["lab-gpu-system namespace"]
            API["🟢 API Server<br/>(NestJS 3x replicas)"]
            Frontend["🟢 Frontend<br/>(Next.js 2x replicas)"]
            Scheduler["🔵 Scheduler/Reconciler<br/>(singleton)"]
            Notifier["🟡 Notification Worker<br/>(2x replicas)"]
            ReverseProxy["🟣 Reverse Proxy<br/>(Traefik 2x)"]
        end

        subgraph workload["lab-gpu-workspaces namespace"]
            UserContainer["🐳 User Containers<br/>(Deployment/StatefulSet)"]
            ImageBuilder["🐳 Image Builder<br/>(Job)"]
        end

        subgraph infra["系統元件"]
            GPUOp["🔧 GPU Operator"]
            Kueue["⚙️ Kueue<br/>(admission)"]
            Ingress["🚀 Ingress Controller"]
            Etcd["💾 etcd<br/>(K8s state)"]
        end
    end

    subgraph external["外部系統"]
        Postgres["🗄️ PostgreSQL<br/>主資料庫"]
        Redis["⚡ Redis<br/>快取/queue"]
        Keycloak["🔐 Keycloak<br/>OIDC 服務"]
        PromeMetrics["📊 Prometheus<br/>監控"]
        DCGM["📡 DCGM Exporter<br/>(GPU metrics)"]
        MailServer["📮 Mail Server<br/>(SMTP)"]
    end

    API -->|查詢 user/node/reservation| Postgres
    API -->|cache/lock| Redis
    API -->|驗證 token| Keycloak
    API -->|發送事件| Notifier
    API -->|apply K8s manifest| Kueue
    API -->|查詢容器狀態| Etcd

    Frontend -->|REST API| API
    ReverseProxy -->|轉發 jupyter/code-server| UserContainer
    ReverseProxy -->|轉發 auth| Keycloak

    Scheduler -->|watch reservations| Postgres
    Scheduler -->|check container lifecycle| Etcd
    Scheduler -->|update K8s objects| Kueue
    Scheduler -->|publish events| Redis

    Notifier -->|consume events| Redis
    Notifier -->|send emails| MailServer
    Notifier -->|log notification| Postgres

    GPUOp -->|manage GPU| UserContainer
    Kueue -->|quota control| K8s
    Ingress -->|route traffic| ReverseProxy
    Ingress -->|OIDC middleware| Keycloak

    DCGM -->|export metrics| PromeMetrics
    PromeMetrics -->|scrape API| API

    Inbound["🌐 Internet/Users"] -->|HTTPS| Ingress

    style API fill:#a5d6a7
    style Scheduler fill:#64b5f6
    style Notifier fill:#ffb74d
    style ReverseProxy fill:#ba68c8
    style Postgres fill:#4db8ff
    style Redis fill:#ffad42
    style Keycloak fill:#ff7043
```

---

## 9. 災難復原流程

```mermaid
flowchart TD
    Detection["🚨 故障偵測<br/>- Pod crash<br/>- Node unreachable<br/>- DB connection timeout"]

    Detection --> Alert["⚠️ 發送告警<br/>(Prometheus AlertManager)"]

    Alert --> AdminNotified["📮 管理員通知<br/>(郵件 + Slack)"]

    AdminNotified --> Assess["🔍 故障評估"]

    Assess --> Type{"故障類型？"}

    Type -->|前端故障| FE["1️⃣ 檢查 Pod 狀態<br/>kubectl get pods -n lab-gpu-system<br/>重啟 Pod (rollout restart)"]

    Type -->|API 故障| API_Recovery["2️⃣ 檢查日誌<br/>kubectl logs -f deployment/backend<br/>若是資源耗盡，scale up<br/>若是版本 bug，rollback"]

    Type -->|DB 故障| DB_Recovery["3️⃣ PostgreSQL 恢復<br/>- 檢查磁碟空間<br/>- 啟動 standby (HA)<br/>- 從 S3 備份恢復<br/>- 驗證資料完整性"]

    Type -->|K8s 故障| K8S_Recovery["4️⃣ Kubernetes 恢復<br/>- 檢查 control plane<br/>- 隔離故障 node<br/>- 更換 node<br/>- 重啟容器"]

    Type -->|網路故障| Network_Recovery["5️⃣ 網路檢查<br/>- 檢查 Ingress<br/>- 檢查 DNS<br/>- 檢查防火牆<br/>- 驗證 TLS 憑證"]

    FE --> Validation["✅ 驗證恢復"]
    API_Recovery --> Validation
    DB_Recovery --> Validation
    K8S_Recovery --> Validation
    Network_Recovery --> Validation

    Validation --> Tests{"所有<br/>檢查<br/>通過？"}

    Tests -->|否| Manual["🤔 手動介入<br/>聯絡開發團隊"]
    Tests -->|是| Verified["✔️ 恢復確認<br/>- 檢查所有 Pod running<br/>- 驗證 API 響應<br/>- 檢查監控指標"]

    Manual --> PostIncident["📝 事後分析<br/>RCA"]
    Verified --> PostIncident

    PostIncident --> Resolution["🔧 實施改進<br/>- 更新監控告警<br/>- 改進部署配置<br/>- 增強備份策略"]

    style Detection fill:#ffcdd2
    style Alert fill:#ffb74d
    style Validation fill:#fff9c4
    style Verified fill:#c8e6c9
    style PostIncident fill:#bbdefb
    style Manual fill:#ffccbc
```

---

**下一份文件**：`04_DEPLOYMENT_AND_TEAM.md` - 部署指南與團隊分工

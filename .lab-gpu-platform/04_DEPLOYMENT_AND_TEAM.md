# Lab GPU 資源管理平台 — 部署指南與分工方案

**版本**: 1.0
**目標受眾**: 開發團隊與部署工程師

---

## 1. 部署架構

### 1.1 環境分層

```
┌─────────────────────────────────────────────────────┐
│  Production (prod)                                  │
│  ├─ Multi-node Kubernetes cluster                  │
│  ├─ PostgreSQL with HA (Primary + Standby)         │
│  ├─ Redis Cluster (3 nodes)                        │
│  ├─ S3 / MinIO for backups                         │
│  └─ Team: Operations + QA                          │
└─────────────────────────────────────────────────────┘
           ↓
┌─────────────────────────────────────────────────────┐
│  Staging (staging)                                  │
│  ├─ Single Kubernetes cluster (3-5 nodes)          │
│  ├─ PostgreSQL (replicable)                        │
│  ├─ Redis (single + monitoring)                    │
│  └─ Team: 整合測試 + 預發佈驗證                      │
└─────────────────────────────────────────────────────┘
           ↓
┌─────────────────────────────────────────────────────┐
│  Development (dev)                                  │
│  ├─ Docker Compose (local or shared VM)            │
│  ├─ Single container PostgreSQL                    │
│  ├─ Single container Redis                        │
│  └─ Team: 本地開發 (Developers)                    │
└─────────────────────────────────────────────────────┘
```

### 1.2 部署工具鏈

```yaml
Infrastructure as Code (IaC):
  - Terraform: K8s cluster 基礎設施
  - Helm: 應用程式套件
  - Kustomize: 環境特定配置 (overlay)
  - Kubectl: 直接 API 操作（緊急用）

CI/CD Pipeline:
  - GitHub Actions / GitLab CI
  - Stages:
    1. Build: 編譯 & 單元測試
    2. Security Scan: Trivy image scan, SonarQube Code scan
    3. Package: Docker image push to registry
    4. Deploy Staging: auto-deploy to staging on PR merge
    5. Manual Deploy Production: 需要 approval

Monitoring & Observability:
  - Prometheus: metrics collection
  - Grafana: visualization
  - ELK / Loki: log aggregation (可選)
  - Jaeger: distributed tracing (phase 2)

Backup & DR:
  - pg_dump + S3 backup for PostgreSQL
  - Velero: Kubernetes cluster backup
  - Retention policy: 30 days rolling
```

---

## 2. 本地開發環境快速啟動

### 2.1 先決條件

```bash
# 系統版本檢查
docker --version       # Docker 20.10+
docker-compose --version  # Docker Compose 2.0+
git --version          # Git 2.35+
python3 --version      # Python 3.10+
node --version         # Node.js 18.x+
pnpm --version         # pnpm 8.x+ (or use npm)
```

### 2.2 一鍵啟動（開發用）

```bash
# 1. Clone repository
git clone https://github.com/your-lab/gpu-platform.git
cd gpu-platform

# 2. 初始化環境
cp .env.example .env.dev
# 編輯 .env.dev: 設定 SSO provider, mail server 等

# 3. 啟動 dev stack (Docker Compose)
docker-compose -f docker-compose.dev.yml up -d

# 4. 初始化資料庫
docker-compose exec backend npm run migrate:dev

# 5. 建立初始 admin 帳號
docker-compose exec backend npm run seed:dev

# 6. 訪問應用
# 前端：http://localhost:3000
# API：http://localhost:8080
# Keycloak：http://localhost:7000 (admin/admin)
# pgAdmin：http://localhost:5050 (admin@example.com/admin)

# 7. 查看日誌
docker-compose logs -f backend
docker-compose logs -f frontend
```

### 2.3 開發工作流

```bash
# 後端開發迴圈
cd backend
npm install
npm run dev  # watch mode

# 前端開發迴圈
cd ../frontend
pnpm install
pnpm dev     # Next.js dev server with hot reload

# 資料庫遷移
npm run migration:create --name add_user_preferences
npm run migration:run
npm run migration:revert  # rollback

# 測試
npm run test           # 單元測試
npm run test:e2e      # E2E 測試
npm run test:cov      # 覆蓋率報告

# Linting & formatting
npm run lint
npm run lint:fix
npm run format
```

---

## 3. Kubernetes 部署流程

### 3.1 先決條件檢查

```bash
# 檢查 Kubernetes 版本
kubectl version --short

# 檢查 node 與 GPU
kubectl get nodes
kubectl describe node <node-name> | grep -A5 "Allocatable"
nvidia-smi  # on each worker node

# 檢查 GPU Operator 是否安裝
kubectl get pods -n nvidia-operator-system

# 若未安裝，執行 GPU Operator 部署
helm repo add nvidia https://nvidia.github.io/gpu-operator
helm install gpu-operator nvidia/gpu-operator -n nvidia-operator-system --create-namespace
```

### 3.2 命名空間 & 資源建立

```bash
# 建立命名空間
kubectl create namespace lab-gpu-system
kubectl create namespace lab-gpu-workspaces

# 標記命名空間（pod security policy）
kubectl label namespace lab-gpu-system pod-security.kubernetes.io/enforce=restricted

# 建立 ServiceAccount & RBAC
kubectl apply -f k8s/rbac.yaml

# 建立 Secret (for registry, SMTP, etc.)
kubectl create secret docker-registry regcred \
  --docker-server=registry.example.com \
  --docker-username=user \
  --docker-password=pass \
  -n lab-gpu-system

# Keycloak OIDC 密鑰
kubectl create secret generic keycloak-credentials \
  --from-literal=client-secret=<your-secret> \
  -n lab-gpu-system
```

### 3.3 Helm 部署（推薦方式）

```bash
# 添加 Helm repository
helm repo add lab-gpu-charts https://charts.your-lab.com
helm repo update

# 檢查 chart 版本
helm search repo lab-gpu-platform

# 為 staging 環境部署
helm install lab-gpu lab-gpu-charts/lab-gpu-platform \
  -f k8s/values/staging.yaml \
  -f k8s/values/secrets.yaml \
  -n lab-gpu-system \
  --create-namespace \
  --wait

# 檢查部署狀態
kubectl get all -n lab-gpu-system
kubectl logs deployment/backend -n lab-gpu-system

# 升級部署
helm upgrade lab-gpu lab-gpu-charts/lab-gpu-platform \
  -f k8s/values/staging.yaml \
  -n lab-gpu-system \
  --wait

# 回滾
helm rollback lab-gpu 1 -n lab-gpu-system
```

### 3.4 Kustomize 替代方案（若偏好）

```bash
# 部署結構
k8s/
├── base/
│   ├── api-deployment.yaml
│   ├── frontend-deployment.yaml
│   ├── postgres-statefulset.yaml
│   ├── redis-deployment.yaml
│   ├── kustomization.yaml
│   └── ...
└── overlays/
    ├── dev/
    │  ├── kustomization.yaml
    │  └── replicas.yaml
    ├── staging/
    └── prod/

# 部署
kubectl apply -k k8s/overlays/staging/

# 預覽
kubectl kustomize k8s/overlays/prod/ | less
```

### 3.5 部署驗證清單

```bash
# ✅ 所有 Pod 已就緒
kubectl wait --for=condition=ready pod \
  -l app=lab-gpu \
  -n lab-gpu-system \
  --timeout=300s

# ✅ API 健康檢查
kubectl exec -n lab-gpu-system deployment/backend \
  -- curl -s http://localhost:8080/health | jq '.'

# ✅ 資料庫連線驗證
kubectl exec -n lab-gpu-system deployment/backend \
  -- npm run migrate:status

# ✅ 前端靜態檔案已提供
kubectl exec -n lab-gpu-system deployment/frontend \
  -- ls -la /app/.next/standalone/

# ✅ Ingress 已配置
kubectl get ingress -n lab-gpu-system

# ✅ TLS 憑證有效
kubectl get certificate -n lab-gpu-system

# ✅ GPU 資源可見
kubectl describe nodes | grep -A2 "nvidia.com/gpu"
```

---

## 4. 團隊分工與職責表

### 4.1 團隊結構建議

```
┌─────────────────────────────────────────────────────────┐
│                    專案經理                              │
│              (Project Manager)                          │
│            ├─ 需求管理 & 優先排序                        │
│            ├─ 進度追蹤                                 │
│            └─ 跨團隊協調                                │
└────────────┬────────────────────────────────────────────┘
             │
      ┌──────┴──────┬────────────┬────────────┐
      │             │            │            │
      ▼             ▼            ▼            ▼
┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐
│ Backend  │  │ Frontend │  │ DevOps & │  │   QA     │
│   Team   │  │   Team   │  │ Platform │  │   Team   │
│          │  │          │  │  Eng.    │  │          │
│ (2-3)    │  │ (1-2)    │  │ (1-2)    │  │ (1-2)    │
└──────────┘  └──────────┘  └──────────┘  └──────────┘
```

### 4.2 各團隊職責細化

#### **4.2.1 後端團隊 (Backend Team) — 2-3 人**

| 職責 | 技術棧 | 交付物 | 優先順序 |
|------|--------|--------|---------|
| **Auth & User Service** | NestJS, Keycloak, PostgreSQL | OIDC 流程、RBAC | P0 |
| **Node & GPU Inventory API** | K8s API client, PostgreSQL | 節點清冊、GPU 狀態 API | P0 |
| **Reservation & Scheduler** | NestJS, Redis, Bull queue | 預約邏輯、衝突檢查、定時任務 | P0 |
| **Container Lifecycle** | K8s API, PostgreSQL | 容器 CRUD、狀態管理 | P1 |
| **PVC & Storage Service** | K8s API, PostgreSQL | PVC 管理 API | P1 |
| **Image Build Service** | Docker API, PostgreSQL | 映像構建隊列、日誌存儲 | P1 |
| **Notification Service** | Bull queue, SMTP, PostgreSQL | 郵件發送、應用內通知 | P2 |
| **Audit & Metrics** | PostgreSQL, Prometheus | 稽核日誌、使用量報表 | P2 |

**分工方案**：
- 人員 1: Auth + Inventory
- 人員 2: Reservation + Scheduler
- 人員 3 (可選): Container + PVC + 其他

**交付時程**：
- Week 1-2: API 架構設計、資料庫遷移
- Week 3-4: Auth & Inventory 實現
- Week 5-6: Reservation 邏輯實現
- Week 7-8: 整合測試與 bug fix

---

#### **4.2.2 前端團隊 (Frontend Team) — 1-2 人**

| 職責 | 技術棧 | 交付物 | 優先順序 |
|------|--------|--------|---------|
| **登入 & 身份驗證 UI** | Next.js, React, OIDC redirect | 登入頁面、session 管理 | P0 |
| **Dashboard & Node Overview** | React, Chart.js/Recharts | 節點 GPU 拓撲、即時狀態 | P0 |
| **Reservation Form & Calendar** | React Hook Form, date-picker | 表單驗證、日期選擇器、衝突提示 | P0 |
| **Container Management UI** | React components, real-time updates | 建立/編輯/刪除容器、狀態監控 | P1 |
| **PVC & Image Management** | React components | PVC 列表、Image builder 界面 | P1 |
| **Admin Panel** | React admin library (如 react-admin) | 管理員操作界面 | P1 |
| **Jupyter/Code-Server Proxy UI** | iframe embedding | 代理頁面、連線驗證 | P1 |
| **Responsive Design & A11y** | Tailwind CSS, shadcn/ui | 行動版、無障礙檢查 | P2 |

**分工方案**：
- 人員 1: Dashboard + Reservation + 核心頁面
- 人員 2 (可選): Admin panel + Jupyter proxy UI + 樣式優化

**交付時程**：
- Week 1: 專案架構與設計系統建立
- Week 2-3: Dashboard & 登入頁面
- Week 4-5: Reservation form & Calendar
- Week 6-7: Container 管理與其他模組 UI
- Week 8: 樣式精優與整合測試

---

#### **4.2.3 DevOps & Platform Engineering 團隊 — 1-2 人**

| 職責 | 技術棧 | 交付物 | 優先順序 |
|------|--------|--------|---------|
| **Kubernetes 部署** | Helm, Kustomize, kubectl | Helm charts, 部署文件 | P0 |
| **PostgreSQL & Redis 設置** | Docker, K8s operator, backup scripts | 高可用配置、備份策略 | P0 |
| **Keycloak 整合** | Keycloak, OIDC config | SSO 配置、realm setup | P0 |
| **Monitoring & Logging** | Prometheus, Grafana, (ELK/Loki) | Dashboards、告警規則 | P1 |
| **GPU Operator 部署** | NVIDIA GPU Operator, MIG config | GPU driver 自動化、MIG 配置 | P1 |
| **CI/CD Pipeline** | GitHub Actions/GitLab CI | build/test/deploy 流程 | P1 |
| **Infrastructure as Code** | Terraform (可選) | K8s cluster 定義、VPC/network | P1 |
| **Backup & DR** | Velero, pg_dump, S3 | 自動化備份、恢復測試 | P2 |
| **安全掃描** | Trivy, SonarQube, OWASP | 映像掃描、code quality 檢查 | P2 |

**分工方案**：
- 人員 1: K8s, Helm, PostgreSQL, Monitoring
- 人員 2 (可選): GPU Operator, CI/CD, IaC, DR

**交付時程**：
- Week 1: K8s cluster 準備、Helm 架構
- Week 2-3: 核心服務部署 (API, DB, Redis)
- Week 4: Keycloak 整合
- Week 5: Monitoring 與告警
- Week 6: GPU Operator 與 MIG 配置
- Week 7-8: CI/CD, Backup, 負載壓力測試

---

#### **4.2.4 QA 與測試團隊 — 1-2 人**

| 職責 | 技術棧 | 交付物 | 優先順序 |
|------|--------|--------|---------|
| **單元測試框架** | Jest (Node), Vitest (React) | 測試工具設置、示範 | P1 |
| **整合測試** | Supertest, Jest | API integration test | P1 |
| **E2E 測試** | Playwright, Cypress | 使用者流程測試 | P1 |
| **效能測試** | k6, Apache JMeter | 負載測試、瓶頸分析 | P2 |
| **安全測試** | OWASP ZAP, manual testing | SQL injection, XSS, 認證繞過檢查 | P2 |
| **手動測試計劃** | Test case 文件 | 跨瀏覽器、跨裝置測試 | P1 |
| **回歸測試** | Test suite 維護 | 每個 release 驗證 | P1 |

**分工方案**：
- 人員 1: 自動化測試架構、E2E 測試
- 人員 2 (可選): 手動測試、效能與安全測試

**交付時程**：
- Week 2-3: 測試框架建立
- Week 4-6: 跟隨開發進度，撰寫對應測試
- Week 7-8: 端到端測試 + 壓力測試 + 安全檢查

---

### 4.3 人員時間分配建議

```
假設：每個人 40 小時/周

後端開發: 3 人 × 30h = 90h/周
  └─ 30% 開發、50% 編碼、20% 會議 & review

前端開發: 2 人 × 30h = 60h/週
  └─ 20% 設計、60% 編碼、20% 會議 & review

DevOps:  2 人 × 30h = 60h/周
  └─ 40% 基建、40% 編碼 & 配置、20% 監控 & on-call

QA:      2 人 × 25h = 50h/周
  └─ 30% 測試規劃、70% 測試執行 & automation

PM/Scrum: 1 人 × 40h = 40h/周
  └─ 規劃、跟進、跨團隊協調

總計: ~300h/周 (5-6 人 full team)
```

---

## 5. 技術決策與 Review 流程

### 5.1 架構 Review 規則

所有下列變更須經過架構審核：

- [ ] 新增進程 / 微服務
- [ ] 資料庫 schema 大幅變更
- [ ] 新增外部依賴 (library, service)
- [ ] 安全性相關變更
- [ ] 性能優化（可能影響 API）

**Review 參與者**：
- Backend tech lead
- Frontend tech lead (若涉及 API 變更)
- DevOps lead (若涉及 infrastructure)

**流程**：
1. 開發人員提交設計文檔 (ADR format)
2. 發起 GitHub discussion 或內部會議
3. 至少 2 人贊成 + 無重大異議
4. 記錄決策於 `docs/ADRs/` 目錄

### 5.2 Code Review 標準

每個 PR 須滿足：

```
基本檢查 (自動):
  ✅ CI 通過 (build + test + lint)
  ✅ 代碼覆蓋率 > 70%（新增代碼）
  ✅ Trivy security scan 無 critical 漏洞

人工 Review (至少 2 人):
  ✅ 代碼邏輯正確性
  ✅ 遵循團隊編碼規範
  ✅ 無重複邏輯
  ✅ 不降低可讀性
  ✅ 性能考量（DB query, loop iterations）
  ✅ 安全考量（input validation, auth check）

提交簽核:
  ✅ PR 描述清晰
  ✅ 關聯 issue 或 ticket
  ✅ 若修改數據模型，需附遷移腳本
```

---

## 6. 發佈與版本管理

### 6.1 版本号方案

```
遵循 Semantic Versioning: X.Y.Z

X = Major (api breaking change)
Y = Minor (new feature, backward compatible)
Z = Patch (bug fix, no feature change)

範例：
  v1.0.0  - 首個正式版
  v1.1.0  - 新增 PVC 功能
  v1.1.1  - 修複登入 bug
  v2.0.0  - 推出 MIG 支援 & API 大幅重構
```

### 6.2 發佈流程

```bash
# 1. Development 分支開發 (feature/{name})
git checkout -b feature/reservation-scheduling

# 2. 定期合併至 main 分支
# - 每個完成的 feature/fix 通過 PR
# - 至少 2 reviewer 簽核

# 3. 發佈準備 (Release branch)
git checkout -b release/v1.1.0
# - 版本號更新
# - CHANGELOG 撰寫
# - Release notes

# 4. 合併至 main & 標籤
git checkout main && git merge --no-ff release/v1.1.0
git tag -a v1.1.0 -m "Release version 1.1.0"
git push origin main --tags

# 5. 自動化 CI/CD
# - 建置 Docker image
# - 推送至 registry
# - 自動測試
# - 手動 deploy approval

# 6. Production 部署
helm upgrade lab-gpu lab-gpu-charts/lab-gpu-platform \
  --set image.tag=v1.1.0 \
  -f k8s/values/prod.yaml
```

---

## 7. 溝通與會議節奏

### 7.1 定期會議

```
┌─ 每日 15 min Standup (9:30 am)
│  討論: What I did | What I'll do | Blockers
│
├─ 每周 60 min Tech Sync (Tuesday 2 pm)
│  參與: All engineers
│  議程: Architecture decisions, PRs review, tech challenges
│
├─ 每周 30 min PM/Backlog (Wednesday 3 pm)
│  參與: PM + Tech leads
│  議程: Sprint planning, 優先順序, 變更管理
│
├─ 每月 90 min Retrospective (last Friday)
│  參與: Entire team
│  議程: 什麼做得好、什麼需改進、改進方案
│
└─ 每月 60 min 利害關係人 Review (10th of month)
   參與: PM + 管理層 + key stakeholders
   議程: Demo new features, 進度報告, 下月重點
```

### 7.2 文件與知識庫

```
├── GitHub Wiki / Notion
│   ├── Architecture Overview
│   ├─ API Documentation (Swagger/OpenAPI)
│   ├─ Database Schema Diagram
│   ├─ Deployment Runbook
│   └─ Troubleshooting Guide
│
├── Decisions (ADR)
│   ├─ ADR-001: Why Reservation Engine vs Kueue
│   ├─ ADR-002: Admin-only MIG Configuration
│   └─ ...
│
└── Incident Reports
    ├─ post-mortems
    ├─ lessons learned
    └─ preventive actions
```

---

## 8. 初期快速啟動（first 8 weeks）

### 周計劃

```
Week 1: Project Kickoff & Setup
  ├─ Day 1-2: 需求澄清、架構審批
  ├─ Day 3-4: 開發環境建立、CI/CD 基礎
  └─ Day 5: First integration test pass

Week 2-3: Backend & Frontend Foundation
  ├─ Backend: Auth (Keycloak) + User API + DB schema
  ├─ Frontend: Login page + Layout + API client setup
  ├─ DevOps: K8s Helm chart draft, Docker images
  └─ QA: Test framework setup + initial test cases

Week 4: Node & GPU Inventory
  ├─ Backend: Get /nodes, /gpus APIs, metrics collection
  ├─ Frontend: Node overview dashboard, GPU visualization
  └─ DevOps: GPU Operator integration

Week 5: Reservation Engine
  ├─ Backend: POST /reservations, conflict detection, scheduler loop
  ├─ Frontend: Reservation form + calendar view
  └─ QA: Stress test for reservation logic

Week 6: Container Lifecycle
  ├─ Backend: Container CRUD, K8s manifest generation
  ├─ Frontend: Container list, start/stop controls
  └─ DevOps: workload namespace setup

Week 7: PVC & Image Management
  ├─ Backend: PVC APIs, image build service
  ├─ Frontend: Storage & image UI
  └─ Integration testing

Week 8: Polish & Staging Deployment
  ├─ Bug fixing, performance tuning
  ├─ Security scan & audit log review
  ├─ Full staging deployment validation
  └─ Documentation update, team training
```

---

## 9. 成功指標 (KPI)

### 9.1 功能完成度

- [ ] 登入/SSO: 99.5% 可用性
- [ ] 預約系統: 衝突檢測準確率 > 99.9%
- [ ] 容器管理: 啟動時間 < 3 分鐘
- [ ] 梯度灰度發佈無故障

### 9.2 效能指標

- API P95 延遲: < 500ms
- Frontend 首頁加載時間: < 2 秒
- DB 查詢（無索引遺失）
- 磁盤空間使用量 < 80%

### 9.3 質量指標

- Unit test coverage: > 80%
- E2E test coverage: > 70% user journeys
- Critical bugs / sprint: < 1
- Security scan: 0 critical vulnerabilities

---

## 10. 治理與風險管理

### 10.1 常見風險與對策

| 風險 | 影響 | 對策 |
|------|------|------|
| GPU Operator 與 K8s 版本不相容 | 無法驅動 GPU | 提前驗證版本兼容性，建立隔離測試環境 |
| MIG 配置變更導致運行工作異常停止 | 使用者訓練中斷 | 僅管理員能改 profile，提前通知 & 寬限期 |
| 預約與容器啟動時間不一致 | 資源浪費 | 實施 grace period + 定期協調流程 |
| PostgreSQL 磁碟空間爆滿 | 整個平台 down | 監控 disk 80% 告警，自動歸檔舊數據 |
| 密鑰泄露 (OIDC secret, DB password) | 安全漏洞 | 使用 Sealed Secrets + Vault，定期輪轉 |

### 10.2 變更管理

任何改動進入 production 需：
1. Write ADR (if architectural)
2. Code review (at least 2 approvals)
3. Deploy to staging + 24h validation
4. Engineering lead sign-off
5. Create release notes
6. Deploy with canary (10% → 50% → 100%)
7. 10 分鐘內無告警，視為成功

---

**相關文件**：
- `01_ARCHITECTURE.md` - 系統設計
- `02_DATA_MODEL.md` - 資料庫設計
- `03_SYSTEM_FLOWS.md` - 流程图与序列図

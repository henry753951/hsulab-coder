# Coder 2.0+ 核心架構探索指南

## 簡介

Coder 是一個自我託管的雲開發環境（CDE）平台，使用 Terraform 定義基礎設施，通過 Wireguard 隧道連接工作區，並自動關閉空閒資源以節省成本。

---

## 📁 1. 模組分層架構

### 1.1 整體結構

```text
Coder 2.0+
├── Frontend (TypeScript/React)     [site/]
├── Backend API (Go)                 [coderd/]
├── Workspace Agent (Go)             [agent/]
├── Provisioner (Terraform)          [provisioner/, provisionerd/]
├── Networking (Wireguard)           [tailnet/]
├── Database (PostgreSQL)            [coderd/database/]
└── Infrastructure as Code (Helm)    [helm/]
```

### 1.2 核心模組職責邊界

#### **Frontend 層** `site/`

- **路徑**: [site/](site/)
- **關鍵目錄**:
  - [site/src/components](site/src/components) - React UI 組件庫
  - [site/src/pages](site/src/pages) - 頁面路由與視圖
  - [site/src/api](site/src/api) - API 客戶端與 SDK 集成
  - [site/src/hooks](site/src/hooks) - React 自定義鉤子
  - [site/src/i18n](site/src/i18n) - 國際化配置
- **技術棧**: React, TypeScript, Vite, Storybook
- **責任**:
  - 用戶界面與交互
  - 工作區管理視圖
  - 模板與參數管理
  - 實時連接狀態顯示

#### **后端 API 層** `coderd/`

- **路徑**: [coderd/](coderd/)
- **核心入口**: [coderd/coderd.go](coderd/coderd.go) - API 服務器初始化
- **主要職責**:
  - REST API 提供（Chi 路由器）
  - gRPC 接口（Agent & Provisioner 通信）
  - 用戶與組織管理
  - 工作區生命週期管理
  - 認證與授權（RBAC）
  - 數據庫操作協調

#### **Agent 層** `agent/`

- **路徑**: [agent/](agent/)
- **核心入口**: [agent/agent.go](agent/agent.go) - Agent 初始化與管理
- **子模組**:
  - [agent/agentssh/](agent/agentssh/) - SSH 服務器實現（支持 SFTP, 端口轉發）
  - [agent/agentproc/](agent/agentproc/) - 進程管理與監控
  - [agent/agentfiles/](agent/agentfiles/) - 文件事件跟踪
  - [agent/agentgit/](agent/agentgit/) - Git 集成
  - [agent/reconnectingpty/](agent/reconnectingpty/) - 重連接 PTY
  - [agent/agentcontainers/](agent/agentcontainers/) - DevContainer 支持
- **責任**:
  - SSH 連接與命令執行
  - 終端會話與 PTY 管理
  - 資源監控（CPU, 內存, 磁盤）
  - 文件變更跟踪
  - 應用程序健康檢查
  - Tailnet 連接維護

#### **Provisioner 層** `provisioner/`, `provisionerd/`

- **路徑**: [provisioner/](provisioner/), [provisionerd/](provisionerd/)
- **核心入口**: [provisionerd/provisionerd.go](provisionerd/provisionerd.go) - Provisioner 守護進程
- **子模組**:
  - [provisioner/terraform/](provisioner/terraform/) - Terraform 執行器
  - [provisionerd/runner/](provisionerd/runner/) - 任務執行引擎
- **責任**:
  - Terraform 解析與驗證
  - 基礎設施配置執行
  - 工作區資源創建與銷毀
  - 任務隊列管理
  - 日誌流與進度報告

#### **Networking 層** `tailnet/`

- **路徑**: [tailnet/](tailnet/)
- **核心組件**: [tailnet/service.go](tailnet/service.go) - Tailnet 協調服務
- **主要職責**:
  - Wireguard 密鑰管理
  - DERP 服務器協調
  - 客戶端與 Agent 間的安全隧道
  - NAT 穿透與直連優化
  - 網絡遙測收集

#### **數據庫層** `coderd/database/`

- **路徑**: [coderd/database/](coderd/database/)
- **核心組件**:
  - [coderd/database/queries/](coderd/database/queries/) - SQL 查詢定義（SQLC）
  - [coderd/database/migrations/](coderd/database/migrations/) - 數據庫遷移腳本
  - [coderd/database/dbauthz/](coderd/database/dbauthz/) - 數據庫授權層
  - [coderd/database/pubsub/](coderd/database/pubsub/) - 發布訂閱系統
- **責任**:
  - 數據持久化
  - 交易管理
  - 訪問控制（dbauthz 包裝）
  - 實時事件通知

---

## 🔐 2. SSH & 網絡層實現

### 2.1 SSH 連接流程

```text
User SSH Client
    ↓
Tailnet Coordinator (Wireguard)
    ↓
Agent SSH Server (agentssh)
    ↓
系統命令執行 / PTY 會話 / SFTP / 端口轉發
```

**關鍵文件**:

- [agent/agentssh/agentssh.go](agent/agentssh/agentssh.go) - SSH 服務器主實現
- [agent/agentssh/forward.go](agent/agentssh/forward.go) - 端口轉發
- [agent/agentssh/x11.go](agent/agentssh/x11.go) - X11 轉發
- [agent/reconnectingpty/reconnectingpty.go](agent/reconnectingpty/reconnectingpty.go) - 重連接終端

**核心特性**:

- 支持 SFTP 文件傳輸
- SSH 密鑰認證（通過 Agent Token）
- 鍵盤交互認證
- 終端尺寸動態調整
- X11 與 JetBrains IDE 支持
- 進程監控與診斷

### 2.2 Tailnet & DERP 網絡架構

```text
┌─────────────────────────────────────────┐
│         Coder Control Plane             │
├─────────────────────────────────────────┤
│  Built-in DERP Server                  │
│  (或 Tailscale 全球基礎設施)             │
└─────────────────────────────────────────┘
    ↓ Wireguard 加密隧道
┌─────────────────────────────────────────┐
│    Workspace Agent (Headscale API)      │
├─────────────────────────────────────────┤
│  - 定期同步 DERP 映射                    │
│  - 維護 Tailnet 對等連接                 │
│  - 協商 NAT 穿透 (STUN/ICE)             │
└─────────────────────────────────────────┘
    ↓ 直接 UDP 連接或 DERP 中繼
┌─────────────────────────────────────────┐
│         用戶客戶端                       │
└─────────────────────────────────────────┘
```

**關鍵文件**:

- [tailnet/service.go](tailnet/service.go) - 協調服務
- [tailnet/coordinator.go](tailnet/coordinator.go) - Tailnet 協調邏輯
- [tailnet/client.go](tailnet/client.go) - 客戶端實現
- [coderd/tailnet.go](coderd/tailnet.go) - Control Plane 集成

**DERP 配置**:

- 內置 DERP: `CODER_DERP_SERVER_ENABLE=true`
- 自定義 DERP: [coderd/derp.go](coderd/derp.go) 中的 DERP 映射管理
- 多區域部署: Workspace Proxies ([enterprise/wsproxy/](enterprise/wsproxy/))

---

## 🏢 3. 工作區與資源管理

### 3.1 工作區生命週期

```text
創建 → 構建 → 就緒 → 停止 → 啟動 → 刪除
```

**關鍵文件與端點**:

- [coderd/workspaces.go](coderd/workspaces.go) - 工作區 CRUD 與狀態管理
- [coderd/workspacebuilds.go](coderd/workspacebuilds.go) - 工作區構建協調
- [coderd/workspaceagents.go](coderd/workspaceagents.go) - Agent 註冊與管理

**API 路由示例**:

```text
GET/POST  /workspaces                    - 列表/創建
GET/PUT   /workspaces/{workspace}        - 詳情/更新
POST      /workspaces/{workspace}/builds - 構建工作區
GET       /workspaceagents/{agent}       - Agent 詳情
```

### 3.2 資源綁定與 Provisioner

**工作區資源模型**:

```text
Workspace
├── WorkspaceBuild
│   └── ProvisionerJob
│       ├── JobLogs (進度與輸出)
│       └── Resources (vm, disk, k8s pod 等)
├── WorkspaceAgent (Agent 實例)
│   ├── Stats (CPU, 內存, 磁盤)
│   ├── Scripts (啟動/關閉腳本)
│   └── Apps (Web 應用)
└── WorkspaceResources
    └── Metadata (成本, 實例類型等)
```

**關鍵文件**:

- [coderd/provisionerjobs.go](coderd/provisionerjobs.go) - 任務隊列與調度
- [coderd/database/queries/workspacebuilds.sql](coderd/database/queries/workspacebuilds.sql) - 構建查詢
- [coderd/database/queries/workspaceresources.sql](coderd/database/queries/workspaceresources.sql) - 資源查詢
- [coderd/wsbuilder/](coderd/wsbuilder/) - 構建協調邏輯

### 3.3 Provisioner 任務隊列

```text
1. 用戶創建工作區
   ↓
2. API 創建 ProvisionerJob 記錄 (status=pending)
   ↓
3. Provisioner Daemon 執行 AcquireJob RPC
   ↓
4. 執行 Terraform apply
   ↓
5. 發送日誌、進度與資源元數據回 Control Plane
   ↓
6. 更新 Job 狀態 (success/failed)
```

**關鍵函數**:

- `api.AcquireJob()` - Provisioner 獲取待執行任務
- `api.ProvisionerJobLogs()` - 流式傳輸日誌
- `api.UpdateJobStatus()` - 更新任務狀態

---

## 🔑 4. 認證與授權

### 4.1 認證方式

| 方式              | 實現位置                                           | 說明                   |
|-------------------|----------------------------------------------------|----------------------|
| **Coder 原生**    | [coderd/userauth.go](coderd/userauth.go)           | 用戶名/密碼 + 帳戶密鑰 |
| **OIDC/OAuth2**   | [coderd/externalauth/](coderd/externalauth/)       | 企業 SSO 支持          |
| **GitHub OAuth2** | [coderd/httpmw/httpmw.go](coderd/httpmw/httpmw.go) | GitHub App 集成        |
| **JWT 驗證**      | [coderd/jwtutils/](coderd/jwtutils/)               | Token 簽名與驗證       |
| **OAuth2 提供者** | [coderd/oauth2provider/](coderd/oauth2provider/)   | Coder 作為 OAuth2 服務 |

**會話管理**:

- Session Token: Cookie (安全 HTTP 只讀)
- API Key: Bearer Token (允許特定作用域)
- SSH Key: Agent Token (工作區內訪問)

### 4.2 RBAC (基於角色的訪問控制)

**關鍵文件**:

- [coderd/rbac/](coderd/rbac/) - RBAC 引擎
- [coderd/rbac/policy/policy.go](coderd/rbac/policy/policy.go) - 政策定義
- [coderd/rbac/policy/policy.rego](coderd/rbac/policy/policy.rego) - Rego 規則（OPA）

**角色層次**:

```text
系統級角色
├── admin         - 系統管理員（所有權限）
├── user          - 普通用戶
├── member (org)  - 組織成員
└── owner (org)   - 組織擁有者

資源級角色
├── workspace.owner
├── workspace.developer
├── template.admin
└── ... (更多)
```

**權限檢查流程**:

```text
HTTP Request
    ↓
middleware 提取用戶/API Key
    ↓
授權上下文 (dbauthz)
    ↓
RBAC.Authorize() 或 Filter()
    ↓
允許/拒絕 → 執行/403
```

**關鍵文件**:

- [coderd/authorize.go](coderd/authorize.go) - 授權檢查邏輯
- [coderd/rbac/authz.go](coderd/rbac/authz.go) - RBAC 授權者實現
- [coderd/database/dbauthz/](coderd/database/dbauthz/) - 數據庫查詢層授權

### 4.3 數據庫授權 (dbauthz)

**設計模式**: 在所有數據庫查詢前進行權限檢查

```go
// 系統受限上下文（跳過授權）
ctx := dbauthz.AsSystemRestricted(ctx)

// 用戶上下文（執行授權檢查）
user := httpmw.UserAuthorization(r.Context())
// Database 中的查詢自動檢查用戶權限
```

**關鍵實現**:

- [coderd/database/dbauthz/asserter.go](coderd/database/dbauthz/) - 權限斷言
- 包裹所有 Store 方法以強制授權

---

## 📊 5. 數據庫 Schema 概要

### 5.1 核心表組織

**用戶與組織**:

- `users` - 用戶帳戶
- `user_links` - 外部身份綁定
- `organizations` - 組織
- `organization_members` - 組織成員關係
- `groups` - 用戶組
- `group_members` - 組 + 用戶關聯

**模板與版本**:

- `templates` - 工作區模板
- `template_versions` - 模板版本
- `template_version_parameters` - 模板變數定義
- `template_version_variables` - 工作區變數化值

**工作區**:

- `workspaces` - 工作區實例
- `workspace_builds` - 工作區構建記錄
- `workspace_build_parameters` - 構建參數值
- `workspace_resources` - 資源清單 (vm/disk/k8s pod)
- `workspace_agents` - Agent 實例
- `workspace_agent_stats` - Agent 統計 (CPU, 內存等)
- `workspace_apps` - Web 應用配置

**Provisioner 與配置**:

- `provisioner_daemons` - Provisioner 實例
- `provisioner_jobs` - 工作隊列項
- `provisioner_job_logs` - 構建日誌
- `provisioner_keys` - Provisioner 認證

**認證與授權**:

- `api_keys` - API 密鑰
- `api_key_scopes` - API 密鑰作用域
- `oauth2_provider_apps` - OAuth2 應用
- `oauth2_provider_app_codes` - OAuth2 授權碼
- `roles` - 自定義角色 (Enterprise)

**審計**:

- `audit_logs` - 所有操作審計記錄

### 5.2 遷移管理

**遷移位置**: [coderd/database/migrations/](coderd/database/migrations/)

**命名規範**: `{序號}_{描述}.{up|down}.sql`

**關鍵遷移示例**:

- `000001_base.up.sql` - 初始 schema
- `000003_workspaces.up.sql` - 工作區表
- `000041_tailnet.up.sql` - Tailnet 表
- `000182_oauth2_provider.up.sql` - OAuth2 支持

**遷移流程**:

```text
開發 → 創建遷移 → 本地測試 → CI 驗證 → 部署
```

**創建遷移**:

```bash
# 創建新遷移文件對
./coderd/database/migrations/create_migration.sh "add_new_feature"

# 運行本地遷移
make gen  # 使用 SQLC 解析 schema
```

### 5.3 關鍵查詢示例

**查詢位置**: [coderd/database/queries/](coderd/database/queries/)

| 文件                | 主要查詢                                                 | 說明         |
|---------------------|----------------------------------------------------------|------------|
| workspaces.sql      | GetWorkspaceByID, GetWorkspacesByUserID                  | 工作區查詢   |
| workspacebuilds.sql | GetLatestWorkspaceBuild, GetWorkspaceBuildsByWorkspaceID | 構建歷史     |
| workspaceagents.sql | GetWorkspaceAgentByID, GetWorkspaceAgentsByResourceID    | Agent 查詢   |
| provisionerjobs.sql | GetProvisionerJobByID, AcquireProvisionerJob             | 任務隊列     |
| users.sql           | GetUserByEmail, GetUsers                                 | 用戶管理     |
| apikeys.sql         | GetAPIKeyByID, ValidateAPIKey                            | API 密鑰驗證 |

**查詢示例**:

```sql
-- Get user's workspaces
SELECT id, name, owner_id, created_at FROM workspaces
WHERE owner_id = $1 AND deleted_at IS NULL
ORDER BY created_at DESC;
```

---

## 🚀 6. DevOps / 部署支持

### 6.1 部署方式

#### **Docker Compose**

- **配置**: [compose.yaml](compose.yaml)
- **用途**: 本地開發與演示
- **包含**: Coder + PostgreSQL 服務

```yaml
services:
  coder:
    image: ghcr.io/coder/coder:latest
    environment:
      CODER_PG_CONNECTION_URL: postgresql://...
      CODER_ACCESS_URL: http://localhost:7080
    ports:
      - "7080:7080"
  database:
    image: postgres:13
    volumes:
      - postgres_data:/var/lib/postgresql/data
```

#### **Helm Chart**

- **位置**: [helm/coder/](helm/coder/)
- **目的**: Kubernetes 部署
- **主要資源**:
  - [helm/coder/Chart.yaml](helm/coder/Chart.yaml) - Chart 元數據
  - [helm/coder/values.yaml](helm/coder/values.yaml) - 默認配置
  - [helm/coder/templates/](helm/coder/templates/) - K8s 資源模板

**核心 K8s 資源**:

```yaml
Deployment:
  - coder (Control Plane)

StatefulSet:
  - postgres (若啟用)

Service:
  - coder (ClusterIP / LoadBalancer)

ConfigMap/Secret:
  - 配置 & 密鑰
```

**部署示例**:

```bash
# 使用 Helm 部署
helm install coder ./helm/coder \
  --set coder.image.tag=latest \
  --set postgresql.enabled=true \
  --set coder.accessUrl=https://coder.example.com
```

### 6.2 環境配置

**關鍵環境變數**:

| 變數                       | 用途            | 示例                                             |
|----------------------------|---------------|--------------------------------------------------|
| `CODER_PG_CONNECTION_URL`  | PostgreSQL 連接 | `postgresql://user:pass@host/db?sslmode=disable` |
| `CODER_ACCESS_URL`         | 外部訪問 URL    | `https://coder.example.com`                      |
| `CODER_HTTP_ADDRESS`       | HTTP 監聽地址   | `0.0.0.0:7080`                                   |
| `CODER_TLS_ENABLE`         | 啟用 TLS        | `true`                                           |
| `CODER_TLS_CERT_FILE`      | TLS 證書        | `/etc/certs/cad.crt`                             |
| `CODER_DERP_SERVER_ENABLE` | 內置 DERP       | `true`                                           |
| `CODER_EXPERIMENTS`        | 實驗功能        | `feature-name`                                   |

**企業配置**:

```bash
CODER_LICENSE                    # JWT License
CODER_OIDC_ISSUER_URL           # OIDC Provider
CODER_OIDC_CLIENT_ID            # OIDC Client
CODER_OIDC_CLIENT_SECRET        # OIDC Secret
```

### 6.3 高可用部署

**架構**:

```text
                     ┌──────────────────┐
                     │   Load Balancer  │
                     └──────────────────┘
                            ↓↓↓
        ┌──────────┬──────────┬──────────┐
        ↓          ↓          ↓          ↓
    Replica1   Replica2   Replica3   Replica...
    (Coder)    (Coder)    (Coder)
        ↓          ↓          ↓
     ┌──────────────────────────────┐
     │   PostgreSQL (HA)            │
     │  (Primary + Replicas)        │
     └──────────────────────────────┘
        ↓
    Workspace Proxies (Enterprise)
        ↓
    Provisioner Daemons
```

**Enterprise 功能**:

- **Workspace Proxies**: [enterprise/wsproxy/](enterprise/wsproxy/) - 區域中继
- **HA 協調**: [coderd/database/ha.go](coderd/database/ha.go) - 多副本協調
- **自動故障轉移**: PostgreSQL 級別

**部署配置**:

```yaml
# Helm values
replicaCount: 3

postgresql:
  enabled: true
  ha:
    enabled: true
    replicas: 3

workspaceProxies:
  - enabled: true
    region: us-west
    address: proxy1.example.com
```

### 6.4 Terraform Provisioner

**支持的 Provider**:

- AWS (EC2, ECS)
- Azure (VM, AKS)
- Google Cloud (Compute, GKE)
- Kubernetes (Pods)
- Docker (容器)
- 自定義資源

**工作流**:

```text
1. 用戶上傳 Terraform 模組
   ↓
2. Coder 解析、驗證變數
   ↓
3. 生成 terraform.tfvars
   ↓
4. Provisioner 執行 terraform apply
   ↓
5. 解析資源元數據
   ↓
6. 創建 WorkspaceAgent (coder/coder 鏡像)
```

**Agent 配置注入**:

```terraform
resource "docker_container" "workspace" {
  image = "codercom/enterprise-base:latest"
  env = [
    "CODER_AGENT_TOKEN=${coder_agent.main.token}",
    "CODER_AGENT_URL=${coder_agent.main.access_url}",
  ]
}

resource "coder_agent" "main" {
  os   = "linux"
  arch = "amd64"
}
```

---

## 📂 關鍵文件映射

### API 層

| 功能       | 文件路徑                                                     | 關鍵函數/類型                            |
|----------|--------------------------------------------------------------|------------------------------------------|
| API 初始化 | [coderd/coderd.go](coderd/coderd.go)                         | `func New(options *Options) *API`        |
| 工作區端點 | [coderd/workspaces.go](coderd/workspaces.go)                 | `(api *API) workspace()`, `workspaces()` |
| Agent 端點 | [coderd/workspaceagents.go](coderd/workspaceagents.go)       | `(api *API) workspaceAgent()`            |
| 構建端點   | [coderd/workspacebuilds.go](coderd/workspacebuilds.go)       | `(api *API) workspaceBuilds()`           |
| 任務隊列   | [coderd/provisionerjobs.go](coderd/provisionerjobs.go)       | `(api *API) provisionerJobs()`           |
| 模板管理   | [coderd/templates.go](coderd/templates.go)                   | `(api *API) templates()`                 |
| 群組管理   | [coderd/rbac/rolestore/rolestore.go](coderd/rbac/rolestore/) | RBAC 角色管理                            |

### Agent 層

| 功能         | 文件路徑                                                           | 關鍵類型             |
|------------|--------------------------------------------------------------------|----------------------|
| Agent 初始化 | [agent/agent.go](agent/agent.go)                                   | `type Agent struct`  |
| SSH 服務器   | [agent/agentssh/agentssh.go](agent/agentssh/agentssh.go)           | `type Server struct` |
| SSH 會話     | [agent/agentssh/agentssh.go](agent/agentssh/agentssh.go)           | Session 處理         |
| 端口轉發     | [agent/agentssh/forward.go](agent/agentssh/forward.go)             | TCP/UDP 轉發         |
| PTY 重連     | [agent/reconnectingpty/reconnectingpty.go](agent/reconnectingpty/) | 會話復原             |
| 進程監控     | [agent/agentproc/agentproc.go](agent/agentproc/)                   | 進程管理             |
| 資源監控     | [agent/stats.go](agent/stats.go)                                   | CPU/Mem/Disk 統計    |

### 網絡層

| 功能         | 文件路徑                                         | 關鍵類型                    |
|------------|--------------------------------------------------|-----------------------------|
| Tailnet 協調 | [tailnet/coordinator.go](tailnet/coordinator.go) | `type Coordinator struct`   |
| DRPC 服務    | [tailnet/service.go](tailnet/service.go)         | `type ClientService struct` |
| 客戶端連接   | [tailnet/client.go](tailnet/client.go)           | `type Client struct`        |
| DERP 管理    | [tailnet/derp.go](tailnet/derp.go)               | DERP 映射與配置             |
| Tunnel 連接  | [tailnet/tunnel.go](tailnet/tunnel.go)           | 底層隧道                    |

### 數據庫層

| 層級       | 文件路徑                                                        | 說明                   |
|------------|-----------------------------------------------------------------|------------------------|
| Store 接口 | [coderd/database/database.go](coderd/database/database.go)      | `type Store interface` |
| SQL 查詢   | [coderd/database/queries/*.sql](coderd/database/queries/)       | SQLC 生成的查詢        |
| 遷移       | [coderd/database/migrations/](coderd/database/migrations/)      | 版本控制的 Schema 變更 |
| 授權覆蓋   | [coderd/database/dbauthz/asserter.go](coderd/database/dbauthz/) | 權限檢查層             |
| Pub/Sub    | [coderd/database/pubsub/pubsub.go](coderd/database/pubsub/)     | 實時事件通知           |

### 前端層

| 功能       | 文件路徑                                        | 技術             |
|----------|-------------------------------------------------|----------------|
| 主應用     | [site/src/App.tsx](site/src/App.tsx)            | React 主組件     |
| 路由       | [site/src/router.tsx](site/src/router.tsx)      | 頁面路由定義     |
| API 客戶端 | [site/src/api/](site/src/api/)                  | SDK 集成、Hooks   |
| 工作區頁面 | [site/src/pages/WorkspacePage](site/src/pages/) | 工作區視圖       |
| 組件庫     | [site/src/components/](site/src/components/)    | React UI 組件    |
| 主題/樣式  | [site/src/theme/](site/src/theme/)              | Material-UI 主題 |

---

## 🔄 數據流示例

### 創建工作區

```text
1. Frontend → API
   POST /workspaces
   {name, templateID, parameters}

2. API → Database
   INSERT INTO workspaces (...)
   INSERT INTO workspace_builds (...)
   INSERT INTO provisioner_jobs (status=pending)

3. Provisioner Daemon
   → AcquireJob RPC
   ← 獲取 Job, Terraform Module, 變數

4. Provisioner
   → Terraform apply
   → 創建基礎設施資源

5. Provisioner → Coderd
   SendLog(), UpdateJobStatus(), CreateResource()

6. Agent (工作區內)
   → 啟動時連接到 Tailnet
   → 向 Coderd 報告自己已就緒
   → 開始監聽 SSH 連接

7. Frontend
   → 輪詢 Job 狀態
   → 工作區轉為 "Ready" 狀態
   → 用戶可連接
```

### SSH 連接流程

```text
1. 用戶執行
   ssh user@workspace.coder.local

2. SSH 客戶端
   → 連接到 Tailnet 協調器 (Coder API)
   → 獲取 Agent 位置信息
   → 建立 Wireguard 隧道或直連

3. Agent SSH 服務器
   → 驗證 SSH 密鑰 (Agent Token)
   → 創建 PTY 會話
   → 執行 shell 命令

4. 命令執行
   → agentproc 创建进程
   → agentssh 处理 I/O
   → metrics 收集数据

5. 返回
   → SSH 客戶端顯示輸出
   → 會話關閉或斷開
```

---

## 🛠️ 開發快速參考

### 啟動開發環境

```bash
# 依賴
postgresql 13+
go 1.21+
node 18+
pnpm

# 腳本
./scripts/develop.sh          # 全棧開發服務器

# 或手動啟動
make build                     # 編譯
coder server                   # 啟動 Control Plane
```

### 常見任務

| 任務      | 命令                                                      | 說明              |
|-----------|-----------------------------------------------------------|-------------------|
| 運行測試  | `make test`                                               | 完整測試套件      |
| 檢查代碼  | `make lint`                                               | golangci-lint     |
| 生成代碼  | `make gen`                                                | SQLC, Proto, 其他 |
| 創建遷移  | `./coderd/database/migrations/create_migration.sh "name"` | 新增 DB 變更      |
| 格式化    | `make fmt`                                                | 代碼格式          |
| Storybook | `pnpm run storybook`                                      | 組件視覺化        |

### 添加新 API 端點

1. **定義 SQL 查詢**

   ```sql
   -- coderd/database/queries/myfeature.sql
   -- name: GetMyFeature :one
   SELECT * FROM my_table WHERE id = $1;
   ```

2. **運行代碼生成**

   ```bash
   make gen
   ```

3. **實現 HTTP 處理器**

   ```go
   // coderd/myfeature.go
   func (api *API) myFeature(rw http.ResponseWriter, r *http.Request) {
       // 實現邏輯
       // 調用 api.Database.GetMyFeature()
   }
   ```

4. **註冊路由**

   ```go
   // 在 API 初始化代碼中
   r.Get("/myfeature", api.myFeature)
   ```

5. **添加 Swagger 文檔**

   ```go
   // @Summary Get my feature
   // @Router /myfeature [get]
   ```

---

## 📚 關鍵概念

### dbauthz (數據庫授權)

- **目的**: 在數據庫層強制權限檢查
- **使用**: `api.Database.GetWorkspace(ctx, id)` 自動檢查當前用戶是否有權限
- **優勢**: 無法繞過授權，即使 API 邏輯出錯

### RBAC (基於角色的訪問控制)

- **Rego 策略**: [coderd/rbac/policy/policy.rego](coderd/rbac/policy/policy.rego)
- **內置角色**: admin, member, owner, manager 等
- **自定義角色**: Enterprise 特性，支持細粒度權限

### Provisioner Job 隊列

- **存儲**: PostgreSQL `provisioner_jobs` 表
- **調度**: Provisioner Daemon 定時 poll (`AcquireJob` RPC)
- **狀態**: pending → running → succeeded/failed/canceled

### Workspace Agent

- **通信**: 通過 Tailnet DRPC
- **認證**: 部署時由 Provisioner 注入的 Token
- **責任**: SSH, 監控, 應用托管, 日誌收集

---

## 🔗 相關文檔

- [AGENTS.md](AGENTS.md) - 開發指南
- [.claude/docs/WORKFLOW.md](.claude/docs/WORKFLOW.md) - Git & 構建流程
- [.claude/docs/DATABASE.md](.claude/docs/DATABASE.md) - 數據庫開發
- [.claude/docs/GO.md](.claude/docs/GO.md) - Go 最佳實踐
- [coderd/database/](coderd/database/) - DB 工具與遷移

---

**此文檔最後更新**: 2026-04-19

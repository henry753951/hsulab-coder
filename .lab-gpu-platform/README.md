# Lab GPU 資源管理平台 — 快速參考與實施檢查清單

**版本**: 1.0
**用途**: 開發人員日常參考 + 項目管理檢查表

---

## Part 1: 快速命令參考

### 常系開發命令

```bash
# 環境初始化
git clone <repo>
cd lab-gpu-platform
cp .env.example .env.dev
docker-compose -f docker-compose.dev.yml up -d
docker-compose exec backend npm run migrate:dev

# 後端開發
cd backend
npm install
npm run dev                           # Hot reload
npm run test                          # Unit tests
npm run test:e2e                      # E2E tests
npm run lint && npm run format

# 前端開發
cd ../frontend
pnpm install
pnpm dev                              # Next.js dev server
pnpm test
pnpm format

# 資料庫操作
npm run migration:create --name <migration_name>
npm run migration:run
npm run migration:revert
npm run migration:status

# Kubernetes 部署
kubectl apply -f k8s/rbac.yaml
helm install lab-gpu ./helm-charts/lab-gpu-platform \
  -f k8s/values/staging.yaml

# 查看日誌
docker-compose logs -f backend         # 本地開發
kubectl logs -f deployment/backend -n lab-gpu-system   # K8s 部署

# 健康檢查
curl http://localhost:8080/health     # 本地
curl https://lab-gpu-platform.example.com/health       # 生產

# 清理
docker-compose down -v
kubectl delete all -n lab-gpu-system
```

---

## Part 2: API 端點速查表

### 認證 & 用戶

```
POST   /auth/oidc/authorize              # OIDC 授權重定向
GET    /auth/oidc/callback               # OIDC 回調
POST   /auth/logout                      # 登出
GET    /api/v1/users/me                  # 獲取當前用戶
PATCH  /api/v1/users/me/preferences      # 更新用戶偏好
```

### 節點 & GPU

```
GET    /api/v1/nodes                     # 列出nodes
GET    /api/v1/nodes/{id}                # 節點詳情
GET    /api/v1/nodes/{id}/metrics        # 節點監控指標
GET    /api/v1/gpus                      # 列出 GPU
GET    /api/v1/gpus/{id}                 # GPU 詳情
GET    /api/v1/gpus/{id}/instances       # MIG instances
```

### 預約

```
POST   /api/v1/reservations              # 新建預約
GET    /api/v1/reservations              # 列表（含篩選）
GET    /api/v1/reservations/{id}         # 預約詳情
PATCH  /api/v1/reservations/{id}         # 更新預約
DELETE /api/v1/reservations/{id}         # 取消預約
POST   /api/v1/reservations/{id}/extend  # 延期
```

### 容器

```
POST   /api/v1/containers                # 建立容器
GET    /api/v1/containers                # 我的容器列表
GET    /api/v1/containers/{id}           # 容器詳情
POST   /api/v1/containers/{id}/start     # 啟動
POST   /api/v1/containers/{id}/stop      # 停止
PATCH  /api/v1/containers/{id}           # 編輯配置
DELETE /api/v1/containers/{id}           # 刪除
```

### PVC & 存儲

```
POST   /api/v1/pvcs                      # 新建 PVC
GET    /api/v1/pvcs                      # PVC 列表
GET    /api/v1/pvcs/{id}/usage           # PVC 使用量
DELETE /api/v1/pvcs/{id}                 # 刪除 PVC
GET    /api/v1/datasets/shared           # 共享數據集列表
```

### 映像

```
POST   /api/v1/images/build              # 啟動映像構建
GET    /api/v1/images/{id}               # 映像詳情
GET    /api/v1/images/{id}/build-log     # 構建日誌
GET    /api/v1/images/templates          # 系統模板列表
DELETE /api/v1/images/{id}               # 刪除映像
```

### 通知

```
GET    /api/v1/notifications             # 通知列表
PATCH  /api/v1/notifications/{id}        # 標記為已讀
DELETE /api/v1/notifications/{id}        # 刪除通知
```

### 管理員

```
GET    /api/v1/admin/users               # 用戶管理
GET    /api/v1/admin/groups              # 群組管理
PATCH  /api/v1/admin/gpus/{id}/mig       # MIG 配置（管理員）
GET    /api/v1/admin/audit-logs          # 稽核日誌
GET    /api/v1/admin/metrics/dashboard   # 管理員儀表板數據
```

---

## Part 3: 數據庫表速查

```
核心表：
  users                    - 使用者
  groups / group_members   - 群組
  group_quotas             - 群組配額
  nodes / gpus / gpu_instances  - GPU 清冊
  reservations             - 預約
  containers               - 容器
  container_services       - 容器微服務(Jupyter...)
  pvc_claims               - PVC
  shared_datasets          - 共享數據集
  images / image_builds    - 映像

監控表：
  node_metrics_snapshots
  gpu_metrics_snapshots
  gpu_usage_records
  quota_tracking

稽核表：
  audit_logs
  notifications
  reservation_conflicts
  container_events
```

---

## Part 4: 環境變數配置

```yaml
# .env.dev (開發環境)
DATABASE_URL=postgresql://user:password@localhost:5432/lab_gpu
REDIS_URL=redis://localhost:6379
KEYCLOAK_URL=http://localhost:7000
KEYCLOAK_REALM=lab-gpu
KEYCLOAK_CLIENT_ID=api-server
KEYCLOAK_CLIENT_SECRET=xxx
SMTP_HOST=mail.example.com
SMTP_PORT=587
API_PORT=8080
FRONTEND_PORT=3000
K8S_KUBECONFIG=/home/user/.kube/config
```

---

## Part 5: 故障排除快速指南

### API 無法啟動

```bash
# 1. 檢查依賴
docker-compose ps

# 2. 查看日誌
docker-compose logs backend

# 3. 常見原因
# - 資料庫未初始化 → npm run migrate:dev
# - 端口被佔用 → lsof -i :8080
# - 環境變數缺失 → cat .env.dev

# 4. 強制重啟
docker-compose restart backend
```

### 前端無法連到後端

```bash
# 1. 檢查 API 連線
curl http://localhost:8080/health

# 2. 檢查前端環境變數
echo $NEXT_PUBLIC_API_URL

# 3. 檢查網絡
docker-compose exec frontend ping backend

# 4. 清快取重啟
rm -rf frontend/.next
pnpm dev
```

### Kubernetes Pod 無法啟動

```bash
# 1. 檢查狀態
kubectl describe pod <pod-name> -n lab-gpu-system

# 2. 查看日誌
kubectl logs <pod-name> -n lab-gpu-system
kubectl logs <pod-name> -n lab-gpu-system -c <container-name>

# 3. 檢查資源配額
kubectl describe node <node-name>

# 4. 檢查 PVC
kubectl get pvc -n lab-gpu-system
```

### GPU 無法辨識

```bash
# 1. 檢查硬體
nvidia-smi

# 2. 檢查驅動
lspci | grep NVIDIA
modprobe nvidia

# 3. 檢查 GPU Operator
kubectl get pods -n nvidia-operator-system

# 4. 檢查 K8s 資源
kubectl describe node <gpu-node> | grep nvidia
```

### 登入失敗

```bash
# 1. 檢查 Keycloak
curl http://localhost:7000/auth/admin/realms/lab-gpu

# 2. 檢查 OIDC 設定
# - client_id / secret 是否正確
# - redirect_uri 是否配對
# - realm 是否存在

# 3. 檢查後端日誌
docker-compose logs backend | grep -i oidc
```

---

## Part 6: 性能調優檢查清單

- [ ] PostgreSQL 索引已建立（檢查慢查詢日誌）
- [ ] Redis 連線池配置妥當（最大 100 連線）
- [ ] Kubernetes resource requests/limits 已設定
- [ ] 前端 Next.js image optimization 已啟用
- [ ] API 查詢有分頁（限制 100 項/頁）
- [ ] 靜態資源已 CDN 快取
- [ ] 監控告警已配置（CPU >80%, RAM >85%)
- [ ] 日誌留存策略已制定（滾動保留 30 天）

---

## Part 7: 安全檢查清單

- [ ] 所有密鑰已於 Kubernetes Secrets 存儲（非 git）
- [ ] API 所有端點均有 OIDC 驗證
- [ ] 敏感操作已記錄稽核日誌
- [ ] SQL injection 防護（ORM + parameterized queries）
- [ ] CORS 已限制（僅允許前端域名）
- [ ] TLS 1.2+ 強制
- [ ] 密碼最少 12 個字符（若允許本地帳號）
- [ ] image registires 已掃描漏洞（Trivy）
- [ ] 代碼靜態分析已自動化（SonarQube）
- [ ] 定期進行滲透測試（每季度）

---

## Part 8: 發佈檢查清單

發佈前必須驗證：

- [ ] 所有單元測試通過 (`npm run test`)
- [ ] 所有集成測試通過 (`npm run test:e2e`)
- [ ] 覆蓋率報告 > 70%
- [ ] 無 ESLint 錯誤 (`npm run lint`)
- [ ] 無 TypeScript 編譯錯誤 (`npm run check`)
- [ ] 無 critical security scan 漏洞 (`trivy image`)
- [ ] 變更日誌已更新 (`CHANGELOG.md`)
- [ ] 版本號已更新 (`package.json`, `Chart.yaml`)
- [ ] API 文件已同步更新 (Swagger/OpenAPI)
- [ ] staging 環境已驗證 24h 無異常告警
- [ ] 得到兩位審核者批准
- [ ] 發佈經理簽核通過

---

## Part 9: 監控儀表板KPI

即時監控台應涵蓋：

```
系統層：
  ✓ API 可用性 (up/down)
  ✓ API P95/P99 延遲
  ✓ 資料庫連線池使用率
  ✓ Redis 命中率
  ✓ Pod CPU/Memory 使用

業務層：
  ✓ 活躍預約數
  ✓ 未釋放預約（逾期）數
  ✓ GPU 平均利用率
  ✓ 群組 quota 使用比例
  ✓ 容器啟動失敗率

安全層：
  ✓ 失敗登入嘗試
  ✓ 稽核日誌新增速率
  ✓ 無授權存取嘗試
  ✓ 映像掃描結果
```

---

## Part 10: 常見問答

**Q: 預約時間太短會怎樣？**
A: 系統允許最短 1 小時預約，可於預約詳情頁面延期（若後續無衝突）。

**Q: GPU 支援時間切割 (time-slicing) 嗎？**
A: 目前不支援。系統設計為整張 GPU 或 MIG slice。若要時間切割需重新配置 GPU Operator。

**Q: 如何備份個人 PVC？**
A: 使用 `kubectl cp` 或 K8s Velero snapshot。管理員會定期執行 backup。

**Q: 映像構建失敗怎麼辦？**
A: 檢查 Dockerfile，查看 `GET /api/v1/images/{id}/build-log`，修正後重新啟動構建。

**Q: 可以手動刪除別人的預約嗎？**
A: 僅平台管理員可操作，會記錄於稽核日誌。

**Q: MIG 配置變更會影響現有工作負載嗎？**
A: 會。變更前必須確保該 GPU 未被使用，系統會自動檢查並阻止。

---

## 相關資源

- **架構文檔**: `01_ARCHITECTURE.md`
- **數據模型**: `02_DATA_MODEL.md`
- **系統流程圖**: `03_SYSTEM_FLOWS.md`
- **部署指南**: `04_DEPLOYMENT_AND_TEAM.md`
- **API Swagger**: `/api/v1/docs` (部署後)
- **Runbook**: `docs/runbooks/` 目錄
- **故障樹**: `docs/troubleshooting-guide.md`

---

**最後更新**: 2026-04-19

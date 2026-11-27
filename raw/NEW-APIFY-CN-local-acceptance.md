# NEW-APIFY-CN 本地工程验收记录

生成时间：2026-11-27T01:31:35.661904+00:00

写入仅发生在 Actors #14–#20 与 apify_cn_mcp_server 八个授权目录。受保护的 #01–#13 与 actors_manifest.json 共 144 个文件哈希一致。未执行 apify push、真实 Actor run、发布或外网计费 API。全局看板、tracker、共享记忆均在写入边界外，因此未修改；本文件在授权目录内保存本次耐久结论。

## 已修复问题

1. **#14 SSRF 与资源泄漏**：逐跳校验 host/协议/端口及所有 DNS 地址；连接固定已验证公网 IP，TLS 保留原 hostname；阻断私网字面地址及 DNS rebinding；媒体/JSON/音频大小与请求时限受控。下载原子落盘，失败删除分片；ffmpeg 限本地格式和 file 协议；临时目录在下载、转换、ASR 出错时仍清理。保留自定义公网 HTTPS Whisper 端点、公网 HTTP CONNECT 代理。缺失模型不再伪装成功字幕。
2. **#15/#16 异常响应、输入与分页**：补齐超时与瞬态指数重试；永久 4xx、坏 JSON/XML 和普通连接错误不重复请求。严格解析 URL/ID/嵌套字段，去重并终止停滞分页；修复自定义代理忽略。Bilibili 所有来源失败时返回清晰错误，不再混同合法空列表。
3. **#17–#20 BYOK 错误**：缺失、无效、过期、权限不足和余额/额度不足均给出 dashboard、top up、粘贴 justOneApiToken、重跑指引；覆盖 HTTP 401/402/403 与 HTTP 200 内业务错误。SDK 固定 justoneapi==3.0.129，并为 SDK 状态漏检安装响应钩子。运行错误使用清晰失败状态；不暴露 token/原始异常 URL。
4. **错误计费**：保持 PPE event 名称和费率；成功存储后才请求结果事件；空数据、坏记录和重复页无结果事件。#17/#18 对商品/工厂/评论分别验证结构，混合坏页在该页任何记录落库/计费前失败，避免空商品计费。启动事件仍由平台管理，失败运行可能产生启动或独立提供商费用。
5. **#19/#20 超时重入**：外层期限触发但线程仍未退出时不启动重叠重试，避免重复上游请求；已完成的真实 timeout/429/5xx 才按预算退避重试。
6. **Schema 与 README**：35 个 Actor JSON 严格解析，检查所用 JSON Schema 约束和 Apify UI/输出/存储/文件引用/PPE 合约；每个输入属性有英文 title/description 与 editor/prefill。七份英文 README 含完整输入、实际字段结构的合成输出、四类接入、所有本地配置事件费用表、BYOK 入门与 FAQ。无虚构实测速度、竞品价格或线上成功案例。
7. **MCP**：原生 Node22/fetch、零运行依赖、八个真实 manifest slug、stdio JSON-RPC 初始化/工具/心跳；支持四个已列明版本。请求严格校验、递归脱敏（含引号/反斜杠）、响应大小限制、每进程最多四个调用、默认每次 Apify 上限 1 美元；启动 POST 不自动重试，避免超时重计费。已配置 package bin、MIT、Smithery 描述、Dockerfile 与离线 CI。

## 亲自执行的最终验证

```sh
python3 /Users/kris/搞钱/output/overseas/apify_cn_mcp_server/run_all_actor_tests.py
node /Users/kris/搞钱/output/overseas/apify_cn_mcp_server/tests/test_mcp_server.mjs
```

两条命令均退出 0。Python 3.11.0；Node v22.23.2。

| Actor | 离线测试数 | 结果 |
|---|---:|---|
| #14 | 46 | PASS |
| #15 | 50 | PASS |
| #16 | 62 | PASS |
| #17 | 42 | PASS |
| #18 | 43 | PASS |
| #19 | 45 | PASS |
| #20 | 41 | PASS |
| 合计 | 329 | PASS |

MCP：27 项 PASS，0 fail、0 skipped；额外 Schema 校验器回归：5 项 PASS。MCP 测试启动真实服务端子进程，测试专属 preload 通过 IPC 模拟 HTTP Response，不需要监听端口或外网。生产代码无 mock 开关。Actor 汇总测试阻断真实 socket 连接。

证据：[Actor 日志](../actor-test-results.txt)、[MCP 日志](../mcp-test-results.txt)、[发布与引流步骤](../README.md)。每个 Actor 的 AUDIT.md 另记录初始和复审 RED/GREEN 证据及具体限制。旧工作日志与可重建缓存已清理；本次汇总阶段另清理字节码 0 字节，npm dry-run 缓存 20,991 字节；#19/#20 原有字节码另清理 50,500 字节。

`npm pack --dry-run --json --ignore-scripts` 已退出 0：发布白名单含 8 个文件，bin 可执行，无运行依赖；最后同步后的实际包大小由发布前再次 dry-run 核对。本地 manifest 的 #17–#20 状态仍为 ppe_active_ready_to_publish，未改写为已发布。

## 开源引流交接

1. 总控统一 apify push，核实 Store 可见性、实际 PPE 价格、SDK/容器与小样本真实运行；再修改 README 的上线状态。
2. 将 MCP 目录单独建 GitHub MIT 仓，填写真实 repository URL，确认 npm 名称所有权/可用性并审核 npm pack 内容后发布。发布前使用 README 的直接 node 配置；发布后可用 npx apify-cn-data-mcp@1.0.0。
3. 按 Smithery 当前支持的本地服务/Bundle 流程提交，随后向 Awesome MCP Servers 提交真实仓库链接、八个工具、付费/BYOK说明。保留 README 工具到 Apify Store 的链接，以英文可复现实例引导；安装量、Actor 运行、成交分别统计。

## 验收边界

未构建 Docker/下载模型/安装 SDK，也未测试真实平台可达性、ASR 质量/延迟/峰值内存、已部署 PPE 计费、GUI 客户端、npm/Smithery 上架或线上 Apify Quality Score。离线通过不等于线上满分或发布成功。自定义 HTTPS 代理因未实现 TLS-in-TLS 会清晰拒绝；公网 HTTP CONNECT 代理可配置但未实测。Schema 校验器覆盖本项目使用的关键字和 Apify 方言，不宣称通用完整 JSON Schema 标准实现。

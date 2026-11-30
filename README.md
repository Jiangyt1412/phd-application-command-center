# PhD Application Command Center

[打开博士申请工作台](https://jiangyt1412.github.io/phd-application-command-center/)

1. 首次打开会看到 **DEMO DATA**。点击 **Use my workspace**，进入自己的申请工作区。
2. 在左侧选 **Applications**，点击 **Add opportunity**，录入第一条申请。保存后，可在 **Deadline calendar** 查看已填写的截止日期。
3. 申请记录保存在当前浏览器。换电脑或换浏览器前，在 **Data & settings** 里点击 **Export full JSON backup**。在新设备上进入 **My workspace**，用 **Restore a JSON backup** 恢复个人备份。

已有文件名含 `workspace-demo` 的演示备份时，先切换到 **DEMO DATA**，再在 **Data & settings** 中选择 **Restore a JSON backup**。确认后会替换当前演示记录。

A calm, local-first workspace for the 2026–27 fully funded PhD application cycle. 原生 HTML、CSS 和 JavaScript ES modules；零 npm 依赖、零 API key、零付费服务、无需后端数据库。

**1 November 2026 是申请基础设施准备完成的里程碑，并不要求当天提交所有申请。** 正式 programme、scholarship、referee 和 outreach deadlines 独立管理，系统在 11 月后继续工作。

## 本地运行

需要 Node.js 20 或更新版本；本项目已在 Node.js 24 下验证。不需要运行 npm install。

```bash
cd /path/to/phd-application-command-center # 进入下载并解压后的项目目录
npm start # 启动只监听本机的静态服务器
```

打开 **http://127.0.0.1:4173/**。请不要双击 dist/index.html 使用 file://；浏览器可能禁止 ES modules 和本地文件存储。Ctrl+C 停止服务器。重启后使用相同的协议、主机名、端口和浏览器，可继续读取已保存的数据。

```bash
npm run check # 检查主要 JavaScript 模块语法
npm test # 运行 Node 内置测试，覆盖数据、日期、筛选和导入导出规则
```

本地服务器另提供 **http://127.0.0.1:4173/__qa__/browser.html**，运行浏览器 API 测试：压缩 XLSX 多工作表、列映射、CSV 往返、IndexedDB Blob 和 JSON 附件恢复。测试使用 qa: 附件前缀，不修改个人或演示记录。该测试页面不在 dist 中，不会部署到 Pages。

## 开始使用

首次打开显示 **DEMO DATA**。其中机会、导师、推荐人及非 HKPFS 日期均为虚构示例，不能作为申请依据。点击右上角 **My workspace**，进入独立的个人数据空间。个人空间包含准备任务、13 项材料清单、4 个 RP 管理模板及已核验的 HKPFS 初步申请截止日期，不预置真实招生机会。

- **Overview / Today**：倒计时、总体准备度、8 个分项进度、今日／逾期任务、Top 3、次要任务、等待事项及阻塞任务。任务支持编辑、完成、延期、删除和子任务。
- **Applications**：所有需求字段均可编辑；可按大学、地区、导师、研究方向、资助确定性、状态、优先级和最晚截止日期检索。点击列标题排序。实际资助金额和 QS 排名留空，等待自行核验。
- **Supervisors**：7 阶段看板，可拖拽卡片；手机或键盘用户可用阶段下拉菜单。另有列表视图。状态变化不会自动声称已经发送邮件。
- **Research proposals**：4 个预设研究方向，管理 master、2-page、1-page、university-specific 和 supervisor-specific versions。支持状态、版本号、附件、外链及编辑日期；不生成 RP 正文。
- **Documents / References**：材料状态、附件、外部链接、推荐人许可及推荐信截止日期。Ready 是用户判断，可以先标记 Ready 再附文件；不会伪称已上传。
- **Scholarships**：与 programme application 独立管理。分别记录学费覆盖、津贴、额外申请和提名要求。
- **Deadline calendar**：月历和时间线自动汇总机会、奖学金、导师联系／跟进、推荐人和入学日期；可另外添加面试等事件。各记录支持独立时区和精确时间。
- **Readiness sprint**：完整 24 Oct–1 Nov 清单，允许移动整天或编辑单项日期。审查可为尚未完成的准备领域创建 P0 阻塞任务。
- **Data & settings**：准备日期、时区、深色模式、导入导出、备份恢复和单独重置工作区。

## 准备度计算

进度来自实际记录，不是装饰性数值：每项 sprint task 是一个检查；CV 额外检查 Academic CV 状态；RP 额外检查每个研究方向的 master version；Documents 检查需要的 supporting documents；References 额外要求至少一名推荐人，且所列推荐人全部 Confirmed 或 Submitted。

Not Required 的 supporting document 不计入分母。总体进度 = 已完成检查数 / 全部检查数。Submitted programme 数量不会影响基础准备度。推荐信人数和具体要求需要按真实项目核对；默认检查不代替项目资格审查。

P0 = 阻塞近期申请；P1 = 准备里程碑前必须完成；P2 = 11 月的重要事项；P3 = 后续事项。优先级需要用户判断，系统不声称自行评估了真实录取风险。

## 日期、时区与已确认来源

默认 workspace timezone 为 Asia/Shanghai；可修改。日期按日历日计算，≤7 天为 Urgent，≤30 天为 Soon，>30 天为 Later。精确截止时刻使用记录的 IANA timezone，已过期时间显示 Overdue。未填写精确时间时，内部排序／逾期判断使用所选时区的 23:59；这只是默认展示规则，并非核验过的官方时间，请补充真实时间。

**已核验事实**：HKPFS 2027/28 **初步申请**截止于 **1 December 2026, 12:00 noon, Asia/Hong_Kong**，即 UTC 04:00。之后必须按所选大学的各自截止日期提交 full applications；初步申请和 university full application 是不同流程。

来源：[Research Grants Council · HKPFS 2027/28 Guidance Note](https://cerg1.ugc.edu.hk/hkpfs/Explanatory/Explanatory_Init_App.jsp)，核验日期 24 October 2026。学费是否全部覆盖、实际津贴、个人资格及其他项目信息未预先认定，相关字段保留 To verify。没有查证的招生机会未写入个人工作区。

## 数据模型与本地存储

| Collection | 主要内容 |
| --- | --- |
| settings | 目标日期、时区、名称、主题、上次备份；demo 可使用可选参考日期 |
| tasks | 标题、类别、dueDate、P0–P3、状态、备注、sprint、mustDo、subtasks |
| applications | 大学、国家、QS、部门、programme、研究方向、导师、资助及确定性、津贴／结余、日期、状态、RP／CV 版本、推荐信、优先级、官方 URL、备注 |
| supervisors | 导师／机构、主题、匹配度、邮箱、主页、联系／回复／跟进日期、邮件版本、所发附件、阶段和备注 |
| proposals | 研究方向和多个 versions；各 version 有独立类型、版本号、对象、状态和 fileId |
| documents | 清单名称、Ready / Needs Update / Missing / Not Required、fileId、外链和备注 |
| referees | 推荐人、机构、联系方式、关系、许可／提交状态和 deadline |
| scholarships | 资助、机构、学费、津贴、提名／单独申请要求、日期、来源和核验日期 |
| events | 额外 standalone deadlines／interviews；其他日期由原始记录派生 |

文本记录保存在 localStorage：phd-command-center:v1:demo 与 phd-command-center:v1:personal。上次选择保存在 phd-command-center:v1:active。

附件保存在 IndexedDB：phd-command-center-files-v1 / files。每份附件有独立 id、workspace、name、type、createdAt 和 Blob。单文件上限 15 MB，整体容量受浏览器配额限制。删除记录及附件、重置、恢复均需界面确认；普通编辑立即本地保存。持久化失败会显示错误，损坏的已保存 JSON 会保留原文供恢复下载。

数据按浏览器 origin（协议、主机、端口）保存；不同设备、不同浏览器及 localhost 与 GitHub Pages 之间不会自动同步。相同 GitHub Pages 用户域下的不同仓库通常共享 origin；本应用使用独立命名空间避免键名冲突，但浏览器 origin 并不提供仓库路径级的安全隔离。若将敏感材料用于个人工作流，优先使用本地独立 origin。

## 备份与恢复

1. 在 Data & settings 点击 **Export full JSON backup**。它包含当前工作区全部文本记录、设置和实际附加文件（base64）。
2. 将下载文件保存到你控制的位置；该 JSON 包含附件原文，请按原始材料的敏感程度保存。
3. 在目标浏览器／地址打开同一类型工作区：demo backup 只恢复到 demo，personal backup 只恢复到 personal。
4. 点击 **Restore a JSON backup**，选择文件，核对数量，再确认替换。恢复会替换当前工作区，另一工作区独立保留。
5. 恢复后抽查一条申请、一项任务和一个附件。迁移前后的地址应使用同一完整备份验证。

外部文件 URL 只备份链接，不会下载链接目标。**Recovery JSON** 只保全文本存储，不含附件，主要用于排查损坏记录。浏览器清理、隐私模式或卸载浏览器可能丢失本地数据；本地存储不是云备份。

## CSV / XLSX 导入导出

导入按钮接受 .csv、.tsv 和 .xlsx，最大 10 MB。XLSX 支持标准 OOXML、多个工作表选择、shared strings、inline strings、常用压缩及已有单元格值；不计算 Excel 公式，不运行宏，不支持 .xls、加密工作簿或 1904 日期系统。遇到不兼容的格式时导出 CSV 再导入。

导入会展示字段映射和预览；至少需要 University。日期使用 YYYY-MM-DD（也接受 YYYY/MM/DD 和常见 Excel 日期序列），不猜测 01/12/2026 这样的歧义日期。未知状态或错误日期会显示错误。导入是追加而非覆盖，可能的大学／项目重复项会提示。CSV 可导出当前筛选结果或全部申请，包含完整申请字段；以公式字符开头的文本会加前置单引号，降低在 spreadsheet 中执行公式的风险。

## GitHub Pages

dist 是可直接部署的静态目录，使用相对资源 URL 和 hash navigation，兼容 https://USERNAME.github.io/REPOSITORY/ 子路径。仓库包含 .github/workflows/pages.yml：main push → 语法检查 → 自动测试 → 上传 dist → GitHub Pages。

在 GitHub repository Settings → Pages → Build and deployment 中将 Source 设为 **GitHub Actions**。首次启用后，使用 Actions 页面手动运行工作流，或推送 main。仓库不需要 secrets，不包含私人申请记录和上传文件。GitHub Free 的 Pages 通常使用 public repository；private repository 的可用性依赖 GitHub plan。

部署配置依据 [GitHub 官方 custom workflow 文档](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)。网站成功部署后，仍须在实际网址检查页面和资源是否正常返回；工作流文件本身不代表部署已经完成。

## 文件结构与维护

dist/index.html 是入口；styles.css 管理响应式和主题；js/model.js 提供纯数据规则；js/storage.js 负责存储；js/io.js 处理 CSV、XLSX 和备份附件编码；js/views.js 生成页面；js/app.js 管理交互和对话框；js/icons.js 是本地图标。sw.js 尝试缓存应用文件，不上传申请记录。当前内嵌浏览器在服务器停止后的离线重载测试未通过；本地使用请保持 npm start 运行，不依赖 service worker 缓存。其他浏览器的离线行为尚未实测。

修改数据结构时需提升 schemaVersion 并添加迁移逻辑；不要直接清空现有浏览器存储。更新静态资源后刷新页面，service worker 使用 network-first 策略；长期缓存策略发生变化时提升缓存版本号。

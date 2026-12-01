# Verification record

Original application checks performed on 24 October 2026 (Asia/Shanghai).

## Automated checks

- All application modules, service worker and local server pass JavaScript syntax checks.
- **37 Node regression tests pass** using the built-in Node test runner. They cover workspaces, corruption preservation, quota failures, readiness calculations, calendar boundaries, DST, exact HKPFS noon, cross-timezone deadline ordering, filters, sorting, CSV escaping, header mapping, ambiguous-date rejection and binary encoding.
- **9 browser regression checks pass** in the available in-app browser. These cover a real deflated two-sheet XLSX, worksheet values and mapping, CSV round trip, IndexedDB Blob persistence, base64 JSON attachment restoration, workspace-schema validation, the HKPFS instant and QA-file cleanup.

Run the Node checks with npm run check and npm test. Start the static server and open /__qa__/browser.html to run the browser checks. All test fixtures are explicitly fictional.

## UI checks actually performed

| Workflow | Observed result |
| --- | --- |
| Create a task with a subtask, then reload | Parent task, priority and child task retained |
| Postpone a task | Due date changed and task left today's due list |
| Edit an opportunity's deadline and CV version, then reload | Saved deadline retained; filters and table show the changed date |
| Search by supervisor and filter by region | Expected 1-record and 2-record result sets |
| Sort by deadline | Earlier deadline appears first |
| Change a CRM stage and reload | Stage retained |
| Drag a supervisor card between columns | Card moved to Contacted and column counts updated |
| Attach a local file to a document, then reload | Attachment name retained in document row |
| Export a full JSON backup through the UI | Actual download completed; exported attachment bytes exactly matched the input file |
| Switch to My workspace | 0 real opportunities and no demo opportunity records |
| Delete the QA-created task | Confirmation dialog shown, task removed after confirmation |
| Remove the QA attachment | Record retained, test attachment removed |
| Phone-size dashboard, opportunities and calendar | A 390 px iframe (375 px content width with browser scrollbar) showed equal document and viewport widths; no whole-page horizontal overflow |
| Console after UI checks | No application errors observed |

The iframe uses the real application styles and routes. A physical iOS or Android device was not used. UI tests were sampled; they are not a claim that every possible field combination and every browser has been tested.

## Limits and deployment status

- **Server-stopped offline reload did not pass in the available in-app browser.** Keep npm start running for reliable local use. The optional service worker is not an offline guarantee. Offline behavior in other browsers remains unverified.
- Spreadsheet parsing, field mapping and import/export round trips were tested. A complete manual XLSX import through every mapping control, a full restore through the final confirmation UI, and cross-browser migration were not all exercised end to end. Their underlying parsing, validation and attachment restoration paths were tested separately.
- On 30 November 2026, the project repository existed under the verified GitHub account Jiangyt1412, and its Pages settings showed **GitHub Actions** saved as the publishing source. [GitHub repository](https://github.com/Jiangyt1412/phd-application-command-center)

## 简体中文版验证

2026 年 12 月 2 日，语法检查、42 项 Node 测试和 9 项浏览器检查通过。测试覆盖全部 11 个页面的中文标题、枚举值兼容、截止时间、中文表头识别及附件读写。

在同一测试网址，先使用英文版保存一条自定义申请，再用中文版重新打开。「Shortlisted」显示为「已列入候选」，原有项目名和中英文备注在编辑框里完整保留，中文筛选能找到这条记录。手机宽度的总览页面实际内容宽度与 375 像素视口相同。

## Facts versus sample data

The HKPFS 2027/28 initial deadline is sourced from the [RGC Guidance Note](https://cerg1.ugc.edu.hk/hkpfs/Explanatory/Explanatory_Init_App.jsp): 1 December 2026, 12:00 noon Hong Kong time. Every seeded opportunity/contact/referee and non-HKPFS demo deadline is fictional and clearly separated from My workspace. No programme's funding, stipend, rank, admission availability or user eligibility was invented as a verified fact.

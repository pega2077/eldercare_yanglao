# 工程规范

功能规则以 `docs/设计/功能模块设计.md` 为准，表结构以 `database/schema.prisma` 和 `docs/设计/数据库设计.md` 为准，开发顺序以 `docs/开发方案.md` 为准。

- TypeScript `strict`，禁止 `any`。
- 后端分层为 Controller、Service、Repository。Controller 只接收请求、调用校验和返回结果。业务在 Service。Prisma 只出现在 Repository（`apps/admin-api/src/repositories` 与 `packages/prisma`）。
- 入参用 zod 校验，禁止在 Controller 里手写判断。
- 接口统一返回 `ApiResponse<T>`。成功时 `code` 为 0。参数错误 400，未登录 401，无权限 403，冲突（乐观锁、重复提交）409。
- 配置经 zod 解析后使用，禁止业务代码直接读 `process.env`。
- 新增枚举、DTO、接口类型放入 `packages/shared`，前后端不各写一份。
- 每个功能模块一个页面文件。同一模块的列表和编辑可以放在同一文件。
- 主键在 JSON 中序列化为字符串。
- 改表顺序：先改 `database/schema.prisma`，再生成迁移，最后同步 `docs/设计/数据库设计.md`。
- 业务代码不手写 SQL。视图由迁移末尾的 `database/views.sql` 创建。聚合视图含 `row_id`（分组列 md5），供 Prisma `view` 模型标识行。若 Prisma 移除 `views` 预览特性，Repository 改为 `$queryRaw` 读取这些视图，且这是唯一允许的 SQL 例外。
- 提交说明使用 `feat:`、`fix:`、`refactor:`、`docs:`、`test:`、`chore:`。
- 管理端面向中文用户。状态和字典编码显示 `packages/shared` 里的中文标签，不直接显示英文编码。
- 表单里的日期、时间、月份使用 Ant Design 的 `DatePicker` 或 `TimePicker`，不让用户手填日期字符串。
- 列表和详情里还没填写的时间显示 `-`。不要用当前时间或 1970 年这类默认日期占位。
- 主数据可以编辑。编码、房号、床号只在新增时填写。更新带 `version`，冲突返回 409。
- 删除主数据时把 `deleted` 设为 true，不物理删除。列表只返回未删除行。已被引用时返回 400，并说明只能停用或不可删除。集团节点、用户、员工、单据号、病历、流水和操作日志不提供删除。
- 修改菜品营养或量表题目时，旧行标为 `deleted` 后再写入新行。

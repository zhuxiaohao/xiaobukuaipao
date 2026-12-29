# xiaobukuaipao 项目规则

## 收尾打包规则
- 每次任务执行完成后，在项目根目录（`d:\Code\xiaobukuaipao`）自动执行以下命令生成/更新源码压缩包：
  ```powershell
  Compress-Archive -Path frontend/src,frontend/admin/src,backend/server,shared,package.json -DestinationPath src.zip -Force
  ```
- `src.zip` 已被 `.gitignore` 中的 `*.zip` 规则忽略，禁止提交到 git 仓库。

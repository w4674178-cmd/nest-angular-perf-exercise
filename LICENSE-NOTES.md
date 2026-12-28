# 来源与授权说明

## 原创声明

本交付物全部代码（initial/、solution/、verifier/、文档）为原创编写，
数据集为代码内确定性生成的模拟数据，不含任何第三方题包、客户代码或
受版权保护的文本。原创部分以 MIT 许可证授权使用。

## 第三方依赖（MIT / Apache-2.0，见表）

后端（initial/backend、solution/backend）：

| 依赖 | 版本范围 | 许可证 |
|---|---|---|
| @nestjs/common | ^11.0.0 | MIT |
| @nestjs/core | ^11.0.0 | MIT |
| @nestjs/platform-express | ^11.0.0 | MIT |
| reflect-metadata | ^0.2.2 | Apache-2.0 |
| rxjs | ^7.8.1 | Apache-2.0 |
| typescript（dev） | ~5.7.0 | Apache-2.0 |
| @types/node（dev） | ^22.0.0 | MIT |

前端（initial/frontend、solution/frontend）：

| 依赖 | 版本范围 | 许可证 |
|---|---|---|
| @angular/common | ^19.0.0 | MIT |
| @angular/core | ^19.0.0 | MIT |
| @angular/platform-browser | ^19.0.0 | MIT |
| rxjs | ^7.8.1 | Apache-2.0 |
| typescript（dev） | ~5.7.0 | Apache-2.0 |
| zone.js | ~0.15.0 | MIT |
| @angular/build（dev） | ^19.0.0 | MIT |
| @angular/cli（dev） | ^19.0.0 | MIT |
| @angular/compiler-cli（dev） | ^19.0.0 | MIT |

verifier/verify.js 零第三方依赖，仅用 Node.js 标准库。

依赖通过 npm 在安装时获取，本仓库不包含 node_modules。

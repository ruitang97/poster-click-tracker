# 海报下载页

## 启动

```bash
npm start
```

默认地址：

```text
http://localhost:3000
```

如果要给统计接口加密码，可以这样启动：

```bash
ADMIN_TOKEN=你的密码 npm start
```

## 统计规则

- 用户访问首页 `/` 时，服务端会记录一次链接点击。
- 用户访问 `/download` 时，服务端仍会记录一次下载，作为辅助数据。
- 统计数据保存在 `data/download-stats.json`。
- 查看统计可访问 `/api/stats`。如果设置了 `ADMIN_TOKEN`，则使用 `/api/stats?token=你的密码`。
- 健康检查地址是 `/health`。

## 注意

现在主统计口径是“进入网页的点击次数”，这更适合衡量被试是否愿意点进来看。下载次数会作为附加行为单独保留。

## 上线建议

- 不要用纯静态托管，因为它不能稳定记录点击次数。
- 需要使用支持 Node.js 的平台，并且给 `data` 目录挂载持久化存储，否则重启或重新部署后统计可能丢失。

## 我最推荐的省事方案

我更推荐用 Railway。

原因：

- 这个项目就是一个很小的 Node.js 服务，Railway 直接识别并运行即可。
- Railway 官方文档说明，Volume 可以给服务提供持久化存储，并且挂载点会作为一个可读写目录出现在服务里。
- Railway 文档还说明，挂载 Volume 后服务会获得可写目录，并且支持备份。

上线时你只需要保证两件事：

- 把项目部署成一个 Web Service。
- 给它挂一个 Volume，并让程序把统计文件写进这个挂载目录。

## Railway 上线步骤

1. 把这个文件夹传到 GitHub 仓库。
2. 在 Railway 新建项目并从 GitHub 导入仓库。
3. Railway 会自动识别这是 Node.js 项目，启动命令用 `npm start` 即可。
4. 在服务里新增一个 Volume。
5. 把 Volume 挂载到 `/data`。
6. 在 Variables 里设置 `STATS_DIR=/data`。
7. 在 Variables 里设置 `ADMIN_TOKEN`，比如一串你自己知道的随机字符。
8. 部署成功后，用 Railway 给你的公网域名作为问卷里的链接，例如 `https://xxx.up.railway.app/`。
9. 查看统计时访问 `https://你的域名/api/stats?token=你的密码`。

## 为什么不建议只传 `index.html`

如果你只是把 [index.html](/Users/ruitang/Downloads/网页制作/index.html) 放到静态网页空间，页面能打开，但服务端不会执行：

- 无法记录点击次数
- 无法记录下载次数
- 无法提供 `/api/stats`

## 相关官方文档

- Railway Volumes: <https://docs.railway.com/develop/volumes>
- Railway Data & Storage: <https://docs.railway.com/data-storage>
- Render Persistent Disks: <https://render.com/docs/disks>

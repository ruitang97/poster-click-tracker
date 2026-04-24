const http = require("http");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");

const PORT = Number(process.env.PORT || 3000);
const ROOT = __dirname;
const DEFAULT_DATA_DIR = path.join(ROOT, "data");
const DATA_DIR = process.env.STATS_DIR || DEFAULT_DATA_DIR;
const STATS_FILE = process.env.STATS_FILE || path.join(DATA_DIR, "download-stats.json");
const POSTER_NAME = "英语阅读课程海报.pdf";
const POSTER_PATH = path.join(ROOT, POSTER_NAME);
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || "";

function ensureStatsFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (!fs.existsSync(STATS_FILE)) {
    const initial = {
      totalLinkClicks: 0,
      linkClicks: [],
      totalDownloads: 0,
      downloads: [],
    };
    fs.writeFileSync(STATS_FILE, JSON.stringify(initial, null, 2), "utf8");
  }
}

function readStats() {
  ensureStatsFile();
  const raw = JSON.parse(fs.readFileSync(STATS_FILE, "utf8"));
  return {
    totalLinkClicks: raw.totalLinkClicks || 0,
    linkClicks: Array.isArray(raw.linkClicks) ? raw.linkClicks : [],
    totalDownloads: raw.totalDownloads || 0,
    downloads: Array.isArray(raw.downloads) ? raw.downloads : [],
  };
}

function writeStats(stats) {
  fs.writeFileSync(STATS_FILE, JSON.stringify(stats, null, 2), "utf8");
}

function sendFile(res, filePath, contentType) {
  const stream = fs.createReadStream(filePath);
  res.writeHead(200, { "Content-Type": contentType });
  stream.pipe(res);
  stream.on("error", () => {
    res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("文件读取失败。");
  });
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload, null, 2));
}

function isAuthorized(url, req) {
  if (!ADMIN_TOKEN) {
    return true;
  }

  const tokenFromQuery = url.searchParams.get("token");
  const tokenFromHeader = req.headers["x-admin-token"];
  return tokenFromQuery === ADMIN_TOKEN || tokenFromHeader === ADMIN_TOKEN;
}

function getClientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  return req.socket.remoteAddress || "unknown";
}

function recordDownload(req) {
  const stats = readStats();
  stats.totalDownloads += 1;
  stats.downloads.push({
    time: new Date().toISOString(),
    ip: getClientIp(req),
    userAgent: req.headers["user-agent"] || "unknown",
    referer: req.headers.referer || "",
  });
  writeStats(stats);
  return stats;
}

function recordLinkClick(req) {
  const stats = readStats();
  stats.totalLinkClicks += 1;
  stats.linkClicks.push({
    time: new Date().toISOString(),
    ip: getClientIp(req),
    userAgent: req.headers["user-agent"] || "unknown",
    referer: req.headers.referer || "",
  });
  writeStats(stats);
  return stats;
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (!fs.existsSync(POSTER_PATH)) {
    sendJson(res, 500, { error: `未找到文件：${POSTER_NAME}` });
    return;
  }

  if (url.pathname === "/") {
    if (req.method === "GET") {
      recordLinkClick(req);
    }
    sendFile(res, path.join(ROOT, "index.html"), "text/html; charset=utf-8");
    return;
  }

  if (url.pathname === "/styles.css") {
    sendFile(res, path.join(ROOT, "styles.css"), "text/css; charset=utf-8");
    return;
  }

  if (url.pathname === "/poster") {
    sendFile(res, POSTER_PATH, "application/pdf");
    return;
  }

  if (url.pathname === "/health") {
    sendJson(res, 200, {
      ok: true,
      time: new Date().toISOString(),
    });
    return;
  }

  if (url.pathname === "/download") {
    if (req.method === "HEAD") {
      const stats = readStats();
      res.writeHead(200, {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(POSTER_NAME)}`,
        "X-Download-Count": String(stats.totalDownloads),
      });
      res.end();
      return;
    }

    if (req.method !== "GET") {
      sendJson(res, 405, { error: "只支持 GET 下载。" });
      return;
    }

    const stats = recordDownload(req);
    res.writeHead(200, {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(POSTER_NAME)}`,
      "X-Download-Count": String(stats.totalDownloads),
    });
    fs.createReadStream(POSTER_PATH).pipe(res);
    return;
  }

  if (url.pathname === "/api/stats") {
    if (!isAuthorized(url, req)) {
      sendJson(res, 401, { error: "未授权访问统计接口。" });
      return;
    }

    const stats = readStats();
    sendJson(res, 200, {
      totalLinkClicks: stats.totalLinkClicks,
      recentLinkClicks: stats.linkClicks.slice(-20).reverse(),
      totalDownloads: stats.totalDownloads,
      recentDownloads: stats.downloads.slice(-20).reverse(),
    });
    return;
  }

  sendJson(res, 404, { error: "页面不存在。" });
});

server.listen(PORT, () => {
  ensureStatsFile();
  console.log(`Server running at http://localhost:${PORT}`);
});

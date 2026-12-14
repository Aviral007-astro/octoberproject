import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import stream from "node:stream";
import url from "node:url";
import { createServer as createViteServer } from "vite";
import { type AppEnv, resolveRuntimeEnv } from "./src/env_types";
import { resolveWorldLiveFeeds } from "./src/live_feeds";
import { validateMinigameRequest, type MinigameMoveRequest } from "./src/minigame_ai";
import { MultiplayerHub } from "./src/multiplayer_hub";
import {
  buildSecurityHeaders,
  readBoundedJsonBody,
  resolveVisitorIdentity,
  safeLogError,
  sanitizePlainText,
  verifyMutationSecurity,
} from "./src/security";
import type { TrafficIncidentReason } from "./src/types";
import { WorldStore } from "./src/world_store";

function pickLocalTacticalMove(req: MinigameMoveRequest, validMoves: number[]): {
  move: number;
  quip: string;
} {
  if (req.game === "tic_tac_toe" && req.board) {
    const b = req.board;
    const lines = [
      [0, 1, 2], [3, 4, 5], [6, 7, 8],
      [0, 3, 6], [1, 4, 7], [2, 5, 8],
      [0, 4, 8], [2, 4, 6],
    ];
    for (const player of [2, 1]) {
      for (const line of lines) {
        const vals = line.map((idx) => b[idx]);
        if (vals.filter((v) => v === player).length === 2 && vals.includes(0)) {
          const target = line[vals.indexOf(0)];
          if (validMoves.includes(target)) {
            return { move: target, quip: player === 2 ? "Autumn checkmate." : "Nice try!" };
          }
        }
      }
    }
    for (const pref of [4, 0, 2, 6, 8, 1, 3, 5, 7]) {
      if (validMoves.includes(pref)) return { move: pref, quip: "Your turn by the bonfire." };
    }
  }

  if (req.game === "connect_four" && req.grid) {
    const g = req.grid;
    const hasFour = (col: number, row: number, player: number) => {
      const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
      for (const [dc, dr] of dirs) {
        let count = 1;
        for (const sign of [-1, 1]) {
          for (let step = 1; step < 4; step++) {
            const c = col + dc * step * sign;
            const r = row + dr * step * sign;
            if (c < 0 || c >= 7 || r < 0 || r >= 6 || g[c][r] !== player) break;
            count++;
          }
        }
        if (count >= 4) return true;
      }
      return false;
    };
    for (const player of [2, 1]) {
      for (const col of validMoves) {
        const row = g[col].indexOf(0);
        if (row !== -1 && hasFour(col, row, player)) {
          return { move: col, quip: player === 2 ? "Four in a row!" : "Blocked that lane." };
        }
      }
    }
    const centerOrder = [3, 2, 4, 1, 5, 0, 6];
    for (const col of centerOrder) {
      if (validMoves.includes(col)) return { move: col, quip: "Dropping into the square." };
    }
  }

  return { move: validMoves[0], quip: "Good move!" };
}

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";

type NodeIncomingReq = {
  method?: string;
  url?: string;
  headers: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
};

type NodeServerRes = {
  statusCode: number;
  headersSent?: boolean;
  setHeader(name: string, value: string | string[]): void;
  end(chunk?: unknown): void;
};

type NodeUpgradeSocket = {
  write(chunk: string | Uint8Array): boolean;
  destroy(): void;
};

const minigameBuckets = new Map<string, { windowStart: number; count: number }>();
function allowMinigameMove(ipHash: string): boolean {
  const now = Date.now();
  if (minigameBuckets.size > 1024) {
    for (const [k, b] of minigameBuckets.entries()) {
      if (now - b.windowStart > 60_000) minigameBuckets.delete(k);
    }
  }
  const cur = minigameBuckets.get(ipHash);
  if (!cur || now - cur.windowStart > 60_000) {
    minigameBuckets.set(ipHash, { windowStart: now, count: 1 });
    return true;
  }
  if (cur.count >= 90) return false;
  cur.count++;
  return true;
}

const incidentBuckets = new Map<string, { windowStart: number; count: number }>();
function allowTrafficIncidentReport(ipHash: string): boolean {
  const now = Date.now();
  if (incidentBuckets.size > 1024) {
    for (const [k, b] of incidentBuckets.entries()) {
      if (now - b.windowStart > 60_000) incidentBuckets.delete(k);
    }
  }
  const cur = incidentBuckets.get(ipHash);
  if (!cur || now - cur.windowStart > 60_000) {
    incidentBuckets.set(ipHash, { windowStart: now, count: 1 });
    return true;
  }
  if (cur.count >= 24) return false;
  cur.count++;
  return true;
}

function jsonResponse(
  request: Request,
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
): Response {
  const isHttps =
    new URL(request.url).protocol === "https:" ||
    request.headers.get("x-forwarded-proto") === "https";
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...buildSecurityHeaders(isHttps),
      ...(extraHeaders ?? {}),
    },
  });
}

function toWebRequest(req: NodeIncomingReq): Request {
  const proto =
    (typeof req.headers["x-forwarded-proto"] === "string" &&
      req.headers["x-forwarded-proto"].split(",")[0].trim()) ||
    "http";
  const host =
    (typeof req.headers["x-forwarded-host"] === "string" &&
      req.headers["x-forwarded-host"].split(",")[0].trim()) ||
    req.headers.host ||
    `localhost:${PORT}`;
  const fullUrl = `${proto}://${host}${req.url || "/"}`;

  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (typeof v === "string") {
      headers.set(k, v);
    } else if (Array.isArray(v)) {
      headers.set(k, v.join(", "));
    }
  }

  const method = (req.method || "GET").toUpperCase();
  const hasBody = method !== "GET" && method !== "HEAD";
  const init: RequestInit & { duplex?: "half" } = {
    method,
    headers,
  };
  if (hasBody) {
    init.body = stream.Readable.toWeb(
      req as unknown as Parameters<typeof stream.Readable.toWeb>[0],
    ) as unknown as ReadableStream<Uint8Array>;
    init.duplex = "half";
  }
  return new Request(fullUrl, init);
}

async function sendWebResponse(res: NodeServerRes, webRes: Response): Promise<void> {
  res.statusCode = webRes.status;
  webRes.headers.forEach((value, key) => {
    res.setHeader(key, value);
  });
  const setCookies = (webRes.headers as Headers & { getSetCookie?: () => string[] }).getSetCookie?.();
  if (setCookies && setCookies.length > 0) {
    res.setHeader("set-cookie", setCookies);
  }
  if (!webRes.body) {
    res.end();
    return;
  }
  const buf = Buffer.from(await webRes.arrayBuffer());
  res.end(buf);
}

const MIME_BY_EXT: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

function tryServeStaticFile(req: NodeIncomingReq, res: NodeServerRes, rootDir: string): boolean {
  if (req.method !== "GET" && req.method !== "HEAD") return false;
  let urlPath: string;
  try {
    urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
  } catch {
    return false;
  }
  if (urlPath.includes("\0")) return false;
  const cleanRel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  const resolvedRoot = path.resolve(rootDir);
  const resolved = path.resolve(resolvedRoot, cleanRel);
  if (resolved !== resolvedRoot && !resolved.startsWith(resolvedRoot + path.sep)) {
    return false;
  }
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
    return false;
  }
  const ext = path.extname(resolved).toLowerCase();
  res.statusCode = 200;
  res.setHeader("content-type", MIME_BY_EXT[ext] || "application/octet-stream");
  res.setHeader("x-content-type-options", "nosniff");
  if (ext === ".svg") {
    res.setHeader("content-security-policy", "default-src 'none'; sandbox; style-src 'unsafe-inline'");
  }
  if (ext === ".png" || ext === ".jpg" || ext === ".ico") {
    res.setHeader("cache-control", "public, max-age=3600");
  }
  if (req.method === "HEAD") {
    res.end();
    return true;
  }
  fs.createReadStream(resolved).pipe(res as unknown as NodeJS.WritableStream);
  return true;
}

export async function startServer(
  customPort?: number,
  options?: { mounted?: boolean; basePath?: string },
) {
  const mounted = Boolean(options?.mounted);
  const basePath = (options?.basePath || "").replace(/\/+$/, "");
  const mpHub = new MultiplayerHub();

  const worldStore = new WorldStore({
    getEnv: () => resolveRuntimeEnv(),
    onBroadcast: (payload) => {
      mpHub.broadcastWorldEvent(payload);
    },
  });

  async function handleApiRequest(
    request: Request,
    env: AppEnv,
    remoteAddress?: string,
  ): Promise<Response> {
    const url = new URL(request.url);

    try {
      if (url.pathname === "/api/mp") {
        if (request.method !== "POST") {
          return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
        }
        const csrfErr = verifyMutationSecurity(request);
        if (csrfErr) {
          return jsonResponse(request, { ok: false, error: csrfErr }, 403);
        }
        const parsed = await readBoundedJsonBody(request, 32_768);
        if (!parsed.ok) {
          return jsonResponse(request, { ok: false, error: parsed.error }, parsed.status);
        }
        const syncRes = mpHub.handleHttpSync(parsed.data);
        return jsonResponse(request, syncRes, syncRes.ok ? 200 : 429, syncRes.ok ? undefined : { 'Retry-After': '60' });
      }

      if (url.pathname === "/api/world") {
        if (request.method !== "GET") {
          return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
        }
        const id = await resolveVisitorIdentity(request, env, remoteAddress);
        const snapshot = worldStore.getWorldSnapshot(id.cookieId, id.dayKey);
        return jsonResponse(
          request,
          {
            ...snapshot,
            visitorToken: id.visitorToken,
          },
          200,
          id.setCookieHeader ? { "Set-Cookie": id.setCookieHeader } : undefined,
        );
      }

      if (url.pathname === "/api/job") {
        if (request.method !== "GET") {
          return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
        }
        const id = await resolveVisitorIdentity(request, env, remoteAddress);
        const jobId = sanitizePlainText(url.searchParams.get("id") ?? "", 64, true);
        const statusRes = worldStore.getBuildJobStatus(jobId || null, id.cookieId, id.dayKey);
        const feeds = statusRes.world
          ? await resolveWorldLiveFeeds(statusRes.world.creations)
          : undefined;
        return jsonResponse(
          request,
          {
            ok: true,
            job: statusRes.job,
            visitorToken: id.visitorToken,
            ...(statusRes.world ? { world: statusRes.world } : {}),
            ...(feeds ? { feeds } : {}),
          },
          200,
          id.setCookieHeader ? { "Set-Cookie": id.setCookieHeader } : undefined,
        );
      }

      if (url.pathname === "/api/feeds") {
        if (request.method !== "GET") {
          return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
        }
        const snapshot = worldStore.getWorldSnapshot("", "");
        const feeds = await resolveWorldLiveFeeds(snapshot.creations);
        return jsonResponse(request, { ok: true, feeds }, 200, {
          "cache-control": "public, max-age=20",
        });
      }

      if (url.pathname === "/api/audit") {
        if (request.method !== "GET") {
          return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
        }
        const report = worldStore.getWorldAuditReport();
        return jsonResponse(request, report, 200, {
          "cache-control": "public, max-age=10",
        });
      }

      if (url.pathname === "/api/eta") {
        if (request.method !== "GET") {
          return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
        }
        const telemetry = worldStore.getBuildEtaTelemetry();
        const diagnostics = worldStore.getBuildDiagnostics();
        return jsonResponse(
          request,
          { ok: true, telemetry, diagnostics },
          200,
          { "cache-control": "public, max-age=5" },
        );
      }

      if (url.pathname === "/api/traffic-incident") {
        if (request.method !== "POST") {
          return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
        }
        const csrfErr = verifyMutationSecurity(request);
        if (csrfErr) {
          return jsonResponse(request, { ok: false, error: csrfErr }, 403);
        }
        const id = await resolveVisitorIdentity(request, env, remoteAddress);
        if (!allowTrafficIncidentReport(id.ipHash)) {
          return jsonResponse(request, { ok: false, error: "Rate limited." }, 429);
        }
        const parsedBody = await readBoundedJsonBody(request, 4_096);
        if (!parsedBody.ok) {
          return jsonResponse(request, { ok: false, error: parsedBody.error }, parsedBody.status);
        }
        const raw = parsedBody.data;
        const vehicleId = sanitizePlainText(raw.vehicleId, 64, true);
        const peerVehicleId = raw.peerVehicleId
          ? sanitizePlainText(raw.peerVehicleId, 64, true)
          : null;
        const allowedReasons = new Set<TrafficIncidentReason>([
          "clash_gridlock",
          "turnaround_blocked",
          "building_obstruction",
          "self_restored",
        ]);
        const rawReason = sanitizePlainText(raw.reason, 32, true) as TrafficIncidentReason;
        const reason: TrafficIncidentReason = allowedReasons.has(rawReason)
          ? rawReason
          : "self_restored";
        const x = typeof raw.x === "number" && Number.isFinite(raw.x) ? raw.x : 0;
        const z = typeof raw.z === "number" && Number.isFinite(raw.z) ? raw.z : 0;
        if (!vehicleId) {
          return jsonResponse(request, { ok: false, error: "vehicleId required." }, 400);
        }
        const result = worldStore.reportTrafficIncident({
          vehicleId,
          peerVehicleId,
          x,
          z,
          reason,
        });
        return jsonResponse(request, result, result.ok ? 200 : 404);
      }

      if (url.pathname === "/api/minigame-move") {
        if (request.method !== "POST") {
          return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
        }
        const csrfErr = verifyMutationSecurity(request);
        if (csrfErr) {
          return jsonResponse(request, { ok: false, error: csrfErr }, 403);
        }
        const id = await resolveVisitorIdentity(request, env, remoteAddress);
        if (!allowMinigameMove(id.ipHash)) {
          return jsonResponse(
            request,
            { ok: false, error: "Too many rapid moves — pause a moment." },
            429,
          );
        }
        const parsedBody = await readBoundedJsonBody(request, 8_192);
        if (!parsedBody.ok) {
          return jsonResponse(request, { ok: false, error: parsedBody.error }, parsedBody.status);
        }
        const validated = validateMinigameRequest(parsedBody.data);
        if (!validated.ok) {
          return jsonResponse(request, { ok: false, error: validated.error }, 400);
        }
        const picked = pickLocalTacticalMove(validated.req, validated.validMoves);
        return jsonResponse(
          request,
          {
            ok: true,
            move: picked.move,
            quip: picked.quip,
            modelUsed: "local-tactical",
            latencyMs: 1,
          },
          200,
        );
      }

      if (url.pathname === "/api/build") {
        return jsonResponse(
          request,
          {
            ok: false,
            code: "FEATURE_DISABLED",
            error: "AI sculpture generation is disabled on October Island.",
          },
          410,
        );
      }

      return jsonResponse(request, { ok: false, error: "Not found." }, 404);
    } catch (err) {
      safeLogError("api_unhandled", err, [env.GEMINI_API_KEY, env.CREATOR_HMAC_SECRET]);
      return jsonResponse(request, { ok: false, error: "Internal server error." }, 500);
    }
  }

  const builtDistDir = path.resolve(__dirname, "../dist/october-island");
  const distDir = fs.existsSync(path.join(builtDistDir, "index.html"))
    ? builtDistDir
    : path.join(__dirname, "dist");
  const publicDir = path.join(__dirname, "public");
  const hasBuiltDist = fs.existsSync(path.join(distDir, "index.html"));

  const httpServer = http.createServer();

  let viteServer: Awaited<ReturnType<typeof createViteServer>> | null = null;
  let viteMiddleware: ((req: NodeIncomingReq, res: NodeServerRes, next: () => void) => void) | null =
    null;

  // Serve prebuilt dist/october-island whenever available so we never spin up a redundant
  // second Vite dev server inside the main October Node process.
  if (!hasBuiltDist) {
    const vite = await createViteServer({
      root: __dirname,
      base: basePath ? `${basePath}/` : "/",
      cacheDir: path.resolve(__dirname, "../node_modules/.vite-island"),
      server: {
        middlewareMode: true,
        hmr: false,
        allowedHosts: true,
      },
      appType: "spa",
    });
    viteServer = vite;
    viteMiddleware = vite.middlewares as unknown as (
      req: NodeIncomingReq,
      res: NodeServerRes,
      next: () => void,
    ) => void;
  }

  const stripBase = (rawUrl: string): string => {
    if (!basePath) return rawUrl || "/";
    if (rawUrl === basePath) return "/";
    if (rawUrl.startsWith(`${basePath}/`)) {
      return rawUrl.slice(basePath.length) || "/";
    }
    return rawUrl || "/";
  };

  const serveHydratedIndexHtml = (res: NodeServerRes, indexPath: string, method?: string): boolean => {
    if (!fs.existsSync(indexPath)) return false;
    const rawHtml = fs.readFileSync(indexPath, "utf-8");
    const seedSnapshot = worldStore.getWorldSnapshot("", "");
    const safeSeedJson = JSON.stringify(seedSnapshot)
      .replace(/</g, "\\u003c")
      .replace(/>/g, "\\u003e")
      .replace(/&/g, "\\u0026")
      .replace(/\u2028/g, "\\u2028")
      .replace(/\u2029/g, "\\u2029");
    const injectedScript = `<script>window.__OCTOBER_ISLAND_SEED__=${safeSeedJson};</script>`;
    const html = rawHtml.includes("</head>")
      ? rawHtml.replace("</head>", `${injectedScript}\n  </head>`)
      : `${injectedScript}\n${rawHtml}`;
    res.statusCode = 200;
    res.setHeader("content-type", "text/html; charset=utf-8");
    res.setHeader("cache-control", "no-store");
    res.setHeader("x-content-type-options", "nosniff");
    if (method === "HEAD") {
      res.end();
      return true;
    }
    res.end(html);
    return true;
  };

  httpServer.on("request", async (req: NodeIncomingReq, res: NodeServerRes) => {
    try {
      const rawUrl = req.url || "/";
      const strippedUrl = stripBase(rawUrl);
      const strippedPath = strippedUrl.split("?")[0];

      if (strippedPath.startsWith("/api/")) {
        const env = resolveRuntimeEnv();
        req.url = strippedUrl;
        const webReq = toWebRequest(req);
        const webRes = await handleApiRequest(webReq, env, req.socket?.remoteAddress);
        await sendWebResponse(res, webRes);
        return;
      }

      if (viteMiddleware && viteServer) {
        if (strippedPath === "/" || strippedPath === "/index.html") {
          try {
            const devIndexPath = path.join(__dirname, "index.html");
            if (fs.existsSync(devIndexPath)) {
              const rawHtml = fs.readFileSync(devIndexPath, "utf-8");
              const transformed = await viteServer.transformIndexHtml(rawUrl, rawHtml);
              const seedSnapshot = worldStore.getWorldSnapshot("", "");
              const safeSeedJson = JSON.stringify(seedSnapshot)
                .replace(/</g, "\\u003c")
                .replace(/>/g, "\\u003e")
                .replace(/&/g, "\\u0026")
                .replace(/\u2028/g, "\\u2028")
                .replace(/\u2029/g, "\\u2029");
              const injectedScript = `<script>window.__OCTOBER_ISLAND_SEED__=${safeSeedJson};</script>`;
              const hydrated = transformed.includes("</head>")
                ? transformed.replace("</head>", `${injectedScript}\n  </head>`)
                : `${injectedScript}\n${transformed}`;
              res.statusCode = 200;
              res.setHeader("content-type", "text/html; charset=utf-8");
              res.setHeader("cache-control", "no-store");
              res.setHeader("x-content-type-options", "nosniff");
              if (req.method === "HEAD") {
                res.end();
                return;
              }
              res.end(hydrated);
              return;
            }
          } catch {
            // fall through to Vite middleware
          }
        }
        if (strippedPath === "/@vite/client") {
          try {
            const result = await viteServer.transformRequest("/@vite/client");
            if (result) {
              const safeClient = result.code
                .replace(
                  "let isConnected = !invokeableTransport.connect;",
                  "let isConnected = true;",
                )
                .replace(
                  "transport.connect(createHMRHandler(handleMessage));",
                  "/* HMR WebSocket disabled */",
                )
                .replace(
                  /send\(data\)\s*\{\s*ws\.send\(JSON\.stringify\(data\)\);\s*\}/,
                  "send() {}",
                );
              res.statusCode = 200;
              res.setHeader("content-type", "application/javascript; charset=utf-8");
              res.setHeader("cache-control", "no-cache");
              res.end(safeClient);
              return;
            }
          } catch {
            // fall through to Vite middleware
          }
        }
        viteMiddleware(req, res, () => {
          if (!res.headersSent) {
            res.statusCode = 404;
            res.end("Not Found");
          }
        });
        return;
      }

      req.url = strippedUrl;
      if (strippedPath === "/" || strippedPath === "/index.html") {
        if (serveHydratedIndexHtml(res, path.join(distDir, "index.html"), req.method)) return;
      }
      if (tryServeStaticFile(req, res, distDir)) return;
      if (tryServeStaticFile(req, res, publicDir)) return;
      if (serveHydratedIndexHtml(res, path.join(distDir, "index.html"), req.method)) return;

      res.statusCode = 404;
      res.end("Not Found");
    } catch (err) {
      safeLogError("island_request_error", err);
      if (!res.headersSent) {
        res.statusCode = 500;
        res.setHeader("content-type", "text/plain; charset=utf-8");
        res.end("Internal Server Error");
      }
    }
  });

  httpServer.on("upgrade", (req: NodeIncomingReq, socket: NodeUpgradeSocket, head: Uint8Array) => {
    req.url = stripBase(req.url || "/");
    const handled = mpHub.handleUpgrade(req, socket, head);
    if (!handled) {
      socket.destroy();
    }
  });

  if (!mounted) {
    const listenPort = customPort ?? PORT;
    await new Promise<void>((resolve) => {
      httpServer.listen(listenPort, HOST, () => {
        console.log(`OctoberProject server listening on http://${HOST}:${listenPort}`);
        resolve();
      });
    });
  }

  return {
    httpServer,
    worldStore,
    mpHub,
    close: () =>
      new Promise<void>((resolve) => {
        mpHub.dispose();
        if (mounted) {
          resolve();
          return;
        }
        httpServer.close(() => resolve());
      }),
  };
}

const isMainModule =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(url.fileURLToPath(import.meta.url));

if (isMainModule) {
  void startServer();
}

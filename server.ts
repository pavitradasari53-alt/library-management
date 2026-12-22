import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const PYTHON_API_HOST = '127.0.0.1';
const PYTHON_API_PORT = Number(process.env.PYTHON_API_PORT || 5055);
const IS_PROD = process.env.NODE_ENV === 'production';

let pythonProc: ChildProcess | null = null;
let shuttingDown = false;

function waitForPython(timeoutMs = 10000): Promise<void> {
  const startedAt = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const req = http.get(
        { host: PYTHON_API_HOST, port: PYTHON_API_PORT, path: '/api/health', timeout: 800 },
        (res) => {
          res.resume();
          if (res.statusCode && res.statusCode < 500) {
            resolve();
          } else if (Date.now() - startedAt < timeoutMs) {
            setTimeout(attempt, 120);
          } else {
            reject(new Error(`Python backend returned status ${res.statusCode}`));
          }
        },
      );
      req.on('error', () => {
        if (Date.now() - startedAt < timeoutMs) {
          setTimeout(attempt, 120);
        } else {
          reject(new Error('Timed out waiting for Python library backend to start.'));
        }
      });
    };
    attempt();
  });
}

function startPythonBackend(): ChildProcess {
  const scriptPath = path.join(__dirname, 'backend', 'server.py');
  const child = spawn('python3', [scriptPath], {
    env: {
      ...process.env,
      PYTHON_API_HOST,
      PYTHON_API_PORT: String(PYTHON_API_PORT),
      PYTHONUNBUFFERED: '1',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  child.stdout?.on('data', (chunk: Buffer) => {
    const text = chunk.toString().trim();
    if (text) console.log(`[python] ${text}`);
  });
  child.stderr?.on('data', (chunk: Buffer) => {
    const text = chunk.toString().trim();
    if (text) console.error(`[python] ${text}`);
  });

  child.on('exit', (code, signal) => {
    if (!shuttingDown) {
      console.error(`[python] exited unexpectedly (code=${code}, signal=${signal})`);
    }
  });

  return child;
}

function proxyToPython(req: Request, res: Response): void {
  const targetPath = req.originalUrl;
  const headers: http.OutgoingHttpHeaders = {};
  if (req.headers['content-type']) {
    headers['content-type'] = req.headers['content-type'];
  }
  if (req.headers['content-length']) {
    headers['content-length'] = req.headers['content-length'];
  }
  if (req.headers.accept) {
    headers.accept = req.headers.accept;
  }

  const proxyReq = http.request(
    {
      host: PYTHON_API_HOST,
      port: PYTHON_API_PORT,
      method: req.method,
      path: targetPath,
      headers,
    },
    (proxyRes) => {
      const status = proxyRes.statusCode || 502;
      const forwardHeaders: Record<string, string | string[]> = {};
      for (const key of ['content-type', 'content-disposition', 'cache-control', 'content-length']) {
        const val = proxyRes.headers[key];
        if (val !== undefined) forwardHeaders[key] = val;
      }
      res.writeHead(status, forwardHeaders);
      proxyRes.pipe(res);
    },
  );

  proxyReq.on('error', (err) => {
    console.error('[proxy] failed to reach Python API:', err.message);
    if (!res.headersSent) {
      res.status(502).json({ error: 'Library Python backend is unavailable.' });
    }
  });

  req.pipe(proxyReq);
}

async function createServer() {
  pythonProc = startPythonBackend();
  await waitForPython();

  const app = express();
  app.disable('x-powered-by');

  // Forward all /api/* routes directly to the Python HTTP/SQLite service
  app.all('/api/*', proxyToPython);

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Alderbrook Library server ready at http://localhost:${PORT}`);
  });

  const cleanup = () => {
    if (shuttingDown) return;
    shuttingDown = true;
    server.close();
    if (pythonProc && !pythonProc.killed) {
      pythonProc.kill('SIGTERM');
    }
    process.exit(0);
  };

  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);
  process.on('exit', () => {
    if (pythonProc && !pythonProc.killed) {
      pythonProc.kill('SIGTERM');
    }
  });
}

createServer().catch((err) => {
  console.error('Failed to start Alderbrook Library server:', err);
  if (pythonProc && !pythonProc.killed) {
    pythonProc.kill('SIGTERM');
  }
  process.exit(1);
});

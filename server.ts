import {spawn} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function createApkProjectZip(rootDir: string, outPath: string): Promise<void> {
  const pyScript = `
import os, sys, zipfile

root = os.path.abspath(sys.argv[1])
out_zip = sys.argv[2]

skip_dirs = {
    'node_modules', 'dist', '.git', '.gradle', 'build',
    'capacitor-cordova-android-plugins', '__pycache__'
}
skip_prefixes = (
    os.path.join('public', 'assets', 'aistudio'),
    os.path.join('android', '.gradle'),
    os.path.join('android', 'build'),
    os.path.join('android', 'app', 'build'),
    os.path.join('android', 'app', 'src', 'main', 'assets', 'public'),
)

with zipfile.ZipFile(out_zip, 'w', zipfile.ZIP_DEFLATED) as zf:
    for dirpath, dirnames, filenames in os.walk(root):
        rel_dir = os.path.relpath(dirpath, root)
        if rel_dir == '.':
            rel_dir = ''
        dirnames[:] = [
            d for d in dirnames
            if d not in skip_dirs and not any(
                (os.path.join(rel_dir, d) if rel_dir else d).startswith(p)
                for p in skip_prefixes
            )
        ]
        for fname in filenames:
            if fname.endswith('.apk') or fname == 'bun.lock':
                continue
            full_path = os.path.join(dirpath, fname)
            rel_path = os.path.join(rel_dir, fname) if rel_dir else fname
            if any(rel_path.startswith(p) for p in skip_prefixes):
                continue
            zf.write(full_path, rel_path)
`;

  await new Promise<void>((resolve, reject) => {
    const proc = spawn('python3', ['-c', pyScript, rootDir, outPath], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stderr = '';
    proc.stderr.on('data', (chunk) => {
      stderr += String(chunk);
    });
    proc.on('error', reject);
    proc.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(stderr || `Zip process exited with code ${code}`));
      }
    });
  });
}

async function startServer() {
  const app = express();

  app.head('/api/download-apk-source', (_req, res) => {
    res.status(200).end();
  });

  app.get('/api/download-apk-source', async (_req, res) => {
    const tmpFile = path.join(os.tmpdir(), `PassagePlanRoute-APK-Project-${Date.now()}.zip`);
    try {
      await createApkProjectZip(process.cwd(), tmpFile);
      res.download(tmpFile, 'PassagePlanRoute-APK-Project.zip', () => {
        fs.promises.unlink(tmpFile).catch(() => {});
      });
    } catch (err) {
      fs.promises.unlink(tmpFile).catch(() => {});
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to package project zip',
      });
    }
  });

  if (isProduction) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*all', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error(err);
  process.exit(1);
});

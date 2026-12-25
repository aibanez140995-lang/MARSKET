import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanUtf8Bom } from '../../tools/audit-integrity.mjs';
import {
    buildCurlDeployInvocation,
    isFtpTlsEnabled,
    filesToUpload
} from '../../tools/deploy-cdmon.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..');

test('Bloque 1 (BOM): scanUtf8Bom detecta BOM en texto y data/.htaccess, ignora binarios y directorios excluidos', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'marsket-bom-test-'));
    try {
        fs.mkdirSync(path.join(tmpDir, 'api'), { recursive: true });
        fs.mkdirSync(path.join(tmpDir, 'assets'), { recursive: true });
        fs.mkdirSync(path.join(tmpDir, 'node_modules', 'pkg'), { recursive: true });
        fs.mkdirSync(path.join(tmpDir, 'data'), { recursive: true });

        const bom = Buffer.from([0xEF, 0xBB, 0xBF]);
        fs.writeFileSync(path.join(tmpDir, 'api', 'bad.php'), Buffer.concat([bom, Buffer.from('<?php echo 1;')]));
        fs.writeFileSync(path.join(tmpDir, 'api', 'good.php'), '<?php echo 2;', 'utf8');
        fs.writeFileSync(path.join(tmpDir, '.htaccess'), Buffer.concat([bom, Buffer.from('Options -Indexes\n')]));
        // data/.htaccess SÍ debe inspeccionarse porque se despliega a Apache/CDMON
        fs.writeFileSync(path.join(tmpDir, 'data', '.htaccess'), Buffer.concat([bom, Buffer.from('Deny from all\n')]));
        // Resto de data/ (SQLite, dumps) NO se escanea
        fs.writeFileSync(path.join(tmpDir, 'data', 'ignored.json'), Buffer.concat([bom, Buffer.from('{}')]));
        // Binario con bytes EF BB BF iniciales NO debe marcarse
        fs.writeFileSync(path.join(tmpDir, 'logo.png'), Buffer.concat([bom, Buffer.from('PNGDATA')]));
        // Carpetas ignoradas NO deben escanearse
        fs.writeFileSync(path.join(tmpDir, 'assets', 'ignored.js'), Buffer.concat([bom, Buffer.from('var x=1;')]));
        fs.writeFileSync(path.join(tmpDir, 'node_modules', 'pkg', 'ignored.js'), Buffer.concat([bom, Buffer.from('var y=2;')]));

        const res = scanUtf8Bom(tmpDir);
        assert.equal(res.scannedFilesCount, 4);
        assert.deepEqual(res.filesWithBom, ['.htaccess', 'api/bad.php', 'data/.htaccess']);
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
});

test('Bloque 1 (BOM): todo el repositorio actual tiene 0 archivos de texto (incl. data/.htaccess) con UTF-8 BOM', () => {
    const res = scanUtf8Bom(ROOT_DIR);
    assert.ok(res.scannedFilesCount > 50, 'Debe escanear los archivos de texto del proyecto');
    assert.deepEqual(res.filesWithBom, [], `Archivos con UTF-8 BOM detectados: ${res.filesWithBom.join(', ')}`);
});

test('Bloque 1 (audit-integrity): no contiene rutas absolutas locales de desarrollador', () => {
    const auditSrc = fs.readFileSync(path.join(ROOT_DIR, 'tools', 'audit-integrity.mjs'), 'utf8');
    assert.doesNotMatch(auditSrc, /C:\/Users\/|C:\\Users\\/i);
});

test('Bloque 1 (deploy-cdmon): usa -K - + --globoff, valida host/user/relPath y soporta FTPS estricto sin -k', () => {
    const invStd = buildCurlDeployInvocation({
        relPath: 'api/index.php',
        ftpHost: 'ftp.example.com:21',
        ftpUser: 'user"name',
        ftpPass: 'pa\\ss"123:45$!',
        ftpTls: false
    });
    assert.ok(invStd.args.includes('-K'));
    assert.ok(invStd.args.includes('-'));
    assert.ok(invStd.args.includes('--globoff'));
    assert.ok(!invStd.args.includes('-u'), 'No debe pasar credenciales por -u en argv');
    assert.ok(!invStd.args.includes('--ssl-reqd'), 'Sin ftpTls no debe forzar --ssl-reqd');
    assert.ok(!invStd.args.includes('-k') && !invStd.args.includes('--insecure'), 'Prohibido deshabilitar validación TLS');
    assert.equal(invStd.stdinConfig, 'user = "user\\"name:pa\\\\ss\\"123:45$!"\n');
    assert.equal(invStd.remoteTarget, '/web/api/index.php');

    const invTls = buildCurlDeployInvocation({
        relPath: 'index.html',
        ftpHost: '185.42.104.199',
        ftpUser: 'deploy',
        ftpPass: 'secret',
        ftpTls: true
    });
    assert.ok(invTls.args.includes('--ssl-reqd'), 'Con ftpTls=true debe activar --ssl-reqd');
    assert.ok(!invTls.args.includes('-k') && !invTls.args.includes('--insecure'));

    assert.throws(() => buildCurlDeployInvocation({
        relPath: 'index.html',
        ftpHost: 'ftp.example.com',
        ftpUser: 'bad\nuser',
        ftpPass: 'secret'
    }), /caracteres de control/i);

    assert.throws(() => buildCurlDeployInvocation({
        relPath: 'index.html',
        ftpHost: 'ftp.example.com',
        ftpUser: 'user:colon',
        ftpPass: 'secret'
    }), /FTP_USER/i);

    assert.throws(() => buildCurlDeployInvocation({
        relPath: 'index.html',
        ftpHost: 'ftp.example.com/evil',
        ftpUser: 'u',
        ftpPass: 'p'
    }), /FTP_HOST/i);

    assert.throws(() => buildCurlDeployInvocation({
        relPath: 'index.html',
        ftpHost: 'ftp.example.com?q=1',
        ftpUser: 'u',
        ftpPass: 'p'
    }), /FTP_HOST/i);

    assert.throws(() => buildCurlDeployInvocation({
        relPath: '../secret.txt',
        ftpHost: 'ftp.example.com',
        ftpUser: 'u',
        ftpPass: 'p'
    }), /Ruta relativa/i);

    assert.throws(() => buildCurlDeployInvocation({
        relPath: '-',
        ftpHost: 'ftp.example.com',
        ftpUser: 'u',
        ftpPass: 'p'
    }), /Ruta relativa/i);

    assert.equal(isFtpTlsEnabled('1'), true);
    assert.equal(isFtpTlsEnabled('true'), true);
    assert.equal(isFtpTlsEnabled('0'), false);
    assert.equal(isFtpTlsEnabled(''), false);

    // index.html y sw.js siguen al final de la lista blanca
    assert.equal(filesToUpload[filesToUpload.length - 2], 'index.html');
    assert.equal(filesToUpload[filesToUpload.length - 1], 'sw.js');

    const deploySrc = fs.readFileSync(path.join(ROOT_DIR, 'tools', 'deploy-cdmon.mjs'), 'utf8');
    assert.match(deploySrc, /execFileSync\(/);
    assert.doesNotMatch(deploySrc, /\bexecSync\(/);
    assert.doesNotMatch(deploySrc, /--insecure|['"]-k['"]/);
});

test('Bloque 1 (GitHub Actions): deploy-cdmon.yml exige Node 24, TZ Europe/Madrid, permissions read y verify antes de deploy', () => {
    const yml = fs.readFileSync(path.join(ROOT_DIR, '.github', 'workflows', 'deploy-cdmon.yml'), 'utf8');
    assert.match(yml, /permissions:\s*\r?\n\s*contents:\s*read/);
    assert.match(yml, /concurrency:\s*\r?\n\s*group:\s*deploy-cdmon\s*\r?\n\s*cancel-in-progress:\s*false/);
    assert.match(yml, /jobs:\s*\r?\n\s*verify:/);
    assert.match(yml, /TZ:\s*Europe\/Madrid/);
    assert.match(yml, /node-version:\s*24/);
    assert.doesNotMatch(yml, /node-version:\s*20\b/);
    assert.match(yml, /shivammathur\/setup-php@v2/);
    assert.match(yml, /pdo_sqlite/);
    assert.match(yml, /php -l "\$f"/);
    assert.match(yml, /npm run test:all/);
    assert.match(yml, /deploy:\s*\r?\n[\s\S]*?needs:\s*verify/);
    assert.match(yml, /FTP_TLS:/);
    assert.doesNotMatch(yml, /--insecure/);
});

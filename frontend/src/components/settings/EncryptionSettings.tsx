import { useState, useRef } from 'react';
import { downloadEncryptedExport, generateAndDisplayRecoveryPassphrase } from '../../services/exportService';
import { importEntries, validateExportFile } from '../../services/importService';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Download, Upload, Key, AlertTriangle, CheckCircle2, XCircle, Loader2 } from 'lucide-react';

export function EncryptionSettings() {
  const [exportPassword, setExportPassword] = useState('');
  const [exportConfirmPassword, setExportConfirmPassword] = useState('');
  const [importPassword, setImportPassword] = useState('');
  const [importFile, setImportFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExport = async () => {
    if (!exportPassword) {
      setMessage({ type: 'error', text: 'Password is required' });
      return;
    }
    if (exportPassword !== exportConfirmPassword) {
      setMessage({ type: 'error', text: 'Passwords do not match' });
      return;
    }
    if (exportPassword.length < 12) {
      setMessage({ type: 'error', text: 'Password must be at least 12 characters' });
      return;
    }
    setLoading(true);
    setMessage(null);
    try {
      await downloadEncryptedExport(exportPassword);
      setMessage({ type: 'success', text: 'Export downloaded successfully' });
      setExportPassword('');
      setExportConfirmPassword('');
    } catch (err: unknown) {
      const error = err as Error;
      setMessage({ type: 'error', text: error.message || 'Export failed' });
    } finally {
      setLoading(false);
    }
  };

  const handleImport = async () => {
    if (!importFile) {
      setMessage({ type: 'error', text: 'Please select a file' });
      return;
    }
    if (!importPassword) {
      setMessage({ type: 'error', text: 'Password is required' });
      return;
    }
    const validation = validateExportFile(importFile);
    if (!validation.valid) {
      setMessage({ type: 'error', text: validation.error || 'Invalid file' });
      return;
    }
    setLoading(true);
    setMessage(null);
    try {
      const result = await importEntries(importFile, importPassword, { merge: true });
      setMessage({
        type: 'success',
        text: `Imported ${result.imported} entries${result.errors.length > 0 ? `. ${result.errors.length} errors occurred.` : ''}`,
      });
      setImportFile(null);
      setImportPassword('');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (err: unknown) {
      const error = err as Error;
      setMessage({ type: 'error', text: error.message || 'Import failed' });
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateRecoveryPassphrase = () => {
    const passphrase = generateAndDisplayRecoveryPassphrase();
    console.log('Recovery passphrase generated:', passphrase);
  };

  return (
    <div className="container mx-auto max-w-2xl p-4 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Encryption &amp; Backup</h1>
        <p className="text-muted-foreground mt-1">Manage your encrypted backups and recovery options.</p>
      </div>

      {/* Status message */}
      {message && (
        <div
          role="alert"
          className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${message.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-destructive/30 bg-destructive/10 text-destructive'
            }`}
        >
          {message.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 mt-0.5 flex-shrink-0" />
          ) : (
            <XCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
          )}
          {message.text}
        </div>
      )}

      {/* Export */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Download className="h-5 w-5" />
            Export Encrypted Backup
          </CardTitle>
          <CardDescription>
            Export all your entries as an encrypted backup file. You'll need the password to import it later.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="export-password">Export Password</Label>
            <Input
              id="export-password"
              type="password"
              value={exportPassword}
              onChange={(e) => setExportPassword(e.target.value)}
              placeholder="Minimum 12 characters"
              minLength={12}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="export-confirm-password">Confirm Password</Label>
            <Input
              id="export-confirm-password"
              type="password"
              value={exportConfirmPassword}
              onChange={(e) => setExportConfirmPassword(e.target.value)}
              placeholder="Repeat password"
              minLength={12}
            />
          </div>
          <Button onClick={handleExport} disabled={loading} className="w-full sm:w-auto gap-2">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            {loading ? 'Exporting…' : 'Export Backup'}
          </Button>
        </CardContent>
      </Card>

      {/* Import */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Upload className="h-5 w-5" />
            Import Encrypted Backup
          </CardTitle>
          <CardDescription>
            Import entries from an encrypted backup file. Existing entries will be merged.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="import-file">Backup File</Label>
            <input
              id="import-file"
              type="file"
              accept=".json"
              ref={fileInputRef}
              onChange={(e) => setImportFile(e.target.files?.[0] || null)}
              className="block w-full text-sm text-muted-foreground file:mr-4 file:rounded-md file:border file:border-border file:bg-muted file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-foreground hover:file:bg-muted/70 transition-colors cursor-pointer"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="import-password">Backup Password</Label>
            <Input
              id="import-password"
              type="password"
              value={importPassword}
              onChange={(e) => setImportPassword(e.target.value)}
              placeholder="Password used during export"
            />
          </div>
          <Button
            onClick={handleImport}
            disabled={loading || !importFile}
            variant="outline"
            className="w-full sm:w-auto gap-2"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {loading ? 'Importing…' : 'Import Backup'}
          </Button>
        </CardContent>
      </Card>

      {/* Recovery Passphrase */}
      <Card className="border-amber-300 dark:border-amber-800">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Key className="h-5 w-5" />
            Recovery Passphrase
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 dark:border-amber-800 dark:bg-amber-950/30">
            <AlertTriangle className="h-4 w-4 flex-shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <div className="space-y-1 text-sm text-amber-800 dark:text-amber-300">
              <p className="font-medium">Critical: Store this securely</p>
              <p>
                If you lose your encryption password, you will <strong>not</strong> be able to recover your data
                unless you have a recovery passphrase. Generate one and store it somewhere safe.
              </p>
            </div>
          </div>
          <Button
            onClick={handleGenerateRecoveryPassphrase}
            variant="outline"
            className="gap-2 border-amber-300 dark:border-amber-800"
          >
            <Key className="h-4 w-4" />
            Generate Recovery Passphrase
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

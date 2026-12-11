import { useMemo, useState, type FormEvent } from 'react';
import {
  Download,
  ExternalLink,
  FileUp,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useParams } from 'react-router-dom';
import { PageHeader } from '../../components/PageHeader';
import {
  Badge,
  Banner,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  DataTable,
  Dialog,
  Input,
  Select,
  useToast,
  type Column,
} from '../../components/ui';
import { useWorkspaceSync } from '../../hooks/useWorkspaceSync';
import { ApiError, documentsService } from '../../services';
import { useAuth } from '../../store/AuthContext';
import type { DocDto, IntegrityCheckDto } from '../../types/api';
import { caseLabel, formatTimestamp, sideOfCase } from '../../utils/caseHelpers';
import { DOC_TYPES } from '../../utils/constants';

export function DocumentsPage() {
  const { id } = useParams();
  const caseId = Number(id);
  const { user } = useAuth();
  const { showToast } = useToast();
  const { data, loading, error, reload } = useWorkspaceSync();

  const me = user?.id ?? 0;
  const c = useMemo(() => data.cases.find((item) => item.id === caseId), [data.cases, caseId]);
  const side = c ? sideOfCase(c, me) : null;
  const isSideLead = c && side ? (side === 'claimant' ? c.claimant_team[0] === me : c.respondent_team[0] === me) : false;

  const docs = useMemo(
    () =>
      c && side
        ? data.docs.filter((d) => d.case_id === c.id && (d.filed || d.side === side))
        : [],
    [c, side, data.docs],
  );

  const [docType, setDocType] = useState(DOC_TYPES[0]);
  const [pages, setPages] = useState('1');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<DocDto | null>(null);
  const [integrity, setIntegrity] = useState<IntegrityCheckDto | null>(null);
  const [checkingId, setCheckingId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const availableTypes = useMemo(
    () =>
      DOC_TYPES.filter((t) => {
        if (t === 'Plaint' && side !== 'claimant') return false;
        if (t === 'Written statement' && side !== 'respondent') return false;
        return true;
      }),
    [side],
  );

  async function handleUpload(e: FormEvent) {
    e.preventDefault();
    if (!c || uploading) return;
    if (!file) {
      showToast('Choose a PDF, JPG, or PNG file to upload.', 'error');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      showToast('File size must be 15 MB or less.', 'error');
      return;
    }

    setUploading(true);
    try {
      await documentsService.uploadFile(c.id, docType, file, Math.max(1, Number(pages) || 1));
      setFile(null);
      setPages('1');
      showToast('Document uploaded as draft.', 'success');
      await reload();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to upload document.', 'error');
    } finally {
      setUploading(false);
    }
  }

  async function handleFileToCourt(doc: DocDto) {
    setBusyId(doc.id);
    try {
      await documentsService.fileDoc(doc.id);
      showToast('Document filed to the court.', 'success');
      await reload();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to file document.', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteDoc() {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      await documentsService.remove(deleteTarget.id);
      setDeleteTarget(null);
      showToast('Draft document removed.', 'info');
      await reload();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to remove document.', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function handleCheckIntegrity(doc: DocDto) {
    setCheckingId(doc.id);
    try {
      const res = await documentsService.checkIntegrity(doc.id);
      setIntegrity(res);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to verify integrity.', 'error');
    } finally {
      setCheckingId(null);
    }
  }

  const columns: Column<DocDto>[] = [
    {
      key: 'name',
      header: 'Document',
      render: (d) => (
        <div>
          <p className="font-semibold text-ce-navy">{d.name}</p>
          <p className="text-xs text-ce-muted">
            {d.doc_type} · {d.pages} page{d.pages === 1 ? '' : 's'} · {formatTimestamp(d.created_at)}
          </p>
        </div>
      ),
    },
    {
      key: 'side',
      header: 'Side',
      render: (d) => (
        <Badge tone={d.side === 'claimant' ? 'mint' : 'navy'} className="capitalize">
          {d.side}
        </Badge>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (d) => (
        <Badge tone={d.filed ? 'mint' : 'amber'}>{d.filed ? 'Filed' : 'Draft'}</Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (d) => (
        <div className="inline-flex items-center gap-1.5">
          {d.has_file && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => documentsService.openContent(d.id)}
                leftIcon={<ExternalLink className="h-3.5 w-3.5" />}
              >
                View
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => documentsService.downloadContent(d.id, d.name)}
                aria-label="Download"
              >
                <Download className="h-3.5 w-3.5" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                loading={checkingId === d.id}
                onClick={() => handleCheckIntegrity(d)}
                aria-label="Verify integrity"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-ce-teal" />
              </Button>
            </>
          )}
          {!d.filed && d.side === side && isSideLead && (
            <Button
              size="sm"
              loading={busyId === d.id}
              leftIcon={<Send className="h-3.5 w-3.5" />}
              onClick={() => handleFileToCourt(d)}
            >
              File
            </Button>
          )}
          {!d.filed && d.uploaded_by === me && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setDeleteTarget(d)}
              aria-label="Delete draft"
            >
              <Trash2 className="h-3.5 w-3.5 text-ce-red" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Documents"
        title={c ? `${caseLabel(c)} · Documents` : 'Case Documents'}
        subtitle="Upload drafts, verify SHA-256 integrity, and file pleadings to the court."
        backTo={`/lawyer/cases/${caseId}`}
      />

      {error && <Banner variant="danger">{error}</Banner>}

      {c && c.status !== 'closed' && side && (
        <Card>
          <CardHeader title="Upload Document" subtitle="PDF, JPG, or PNG up to 15 MB" />
          <form onSubmit={handleUpload} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-3">
              <Select
                label="Document Type"
                value={availableTypes.includes(docType) ? docType : availableTypes[0]}
                onChange={(e) => setDocType(e.target.value)}
                options={availableTypes.map((t) => ({ label: t, value: t }))}
              />
            </div>
            <div className="md:col-span-2">
              <Input
                label="Pages"
                type="number"
                min={1}
                value={pages}
                onChange={(e) => setPages(e.target.value)}
              />
            </div>
            <div className="md:col-span-5">
              <label className="block text-sm font-semibold text-ce-navy mb-1.5">File</label>
              <label className="h-10 flex items-center gap-2 rounded-xl border border-dashed border-ce-border bg-ce-surface-subtle px-3.5 text-sm cursor-pointer hover:border-ce-teal truncate">
                <FileUp className="h-4 w-4 text-ce-teal shrink-0" />
                <span className={file ? 'font-medium text-ce-navy truncate' : 'text-ce-muted truncate'}>
                  {file ? file.name : 'Choose PDF or image...'}
                </span>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  className="sr-only"
                />
              </label>
            </div>
            <div className="md:col-span-2">
              <Button type="submit" fullWidth loading={uploading}>
                Upload
              </Button>
            </div>
          </form>
        </Card>
      )}

      <DataTable
        columns={columns}
        data={docs}
        rowKey={(d) => d.id}
        loading={loading}
        emptyTitle="No documents yet"
        emptyDescription="Upload a Plaint, Vakalatnama, Written Statement, or Evidence above."
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteDoc}
        title="Remove draft document?"
        message={`Remove "${deleteTarget?.name || ''}"? Only unfiled drafts can be deleted.`}
        confirmLabel="Remove"
        danger
        loading={busyId !== null}
      />

      <Dialog
        open={Boolean(integrity)}
        onClose={() => setIntegrity(null)}
        title="Document Integrity Check"
        subtitle="SHA-256 fingerprint verification"
        size="sm"
      >
        {integrity && (
          <div className="space-y-3 text-sm">
            <Badge
              tone={
                integrity.status === 'verified'
                  ? 'mint'
                  : integrity.status === 'mismatch' || integrity.status === 'missing'
                    ? 'red'
                    : 'amber'
              }
            >
              {integrity.status.toUpperCase()}
            </Badge>
            <p className="text-ce-navy">{integrity.message}</p>
            {integrity.code && (
              <div className="rounded-xl bg-ce-surface-subtle border border-ce-border p-3 font-mono text-xs break-all space-y-1">
                <p>
                  <span className="text-ce-muted">Code:</span> {integrity.code}
                </p>
                <p>
                  <span className="text-ce-muted">SHA-256:</span> {integrity.sha256}
                </p>
              </div>
            )}
          </div>
        )}
      </Dialog>
    </div>
  );
}

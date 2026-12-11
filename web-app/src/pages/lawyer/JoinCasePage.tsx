import { useState, type FormEvent } from 'react';
import { FileUp, KeyRound, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/PageHeader';
import { Banner, Button, Card, CardHeader, Input, useToast } from '../../components/ui';
import { ApiError, casesService } from '../../services';
import type { PreviewDto } from '../../types/api';

export function JoinCasePage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [code, setCode] = useState('');
  const [preview, setPreview] = useState<PreviewDto | null>(null);
  const [searching, setSearching] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState('1');
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  async function handleLookup(e: FormEvent) {
    e.preventDefault();
    const clean = code.trim().toUpperCase();
    if (!clean) {
      setLookupError('Enter the case code from the court notice');
      return;
    }
    setSearching(true);
    setLookupError(null);
    setPreview(null);
    try {
      const res = await casesService.previewByCode(clean);
      setPreview(res);
    } catch (err) {
      setLookupError(err instanceof ApiError ? err.message : 'No case found for this code.');
    } finally {
      setSearching(false);
    }
  }

  async function handleJoin(e: FormEvent) {
    e.preventDefault();
    if (!preview || joining) return;
    if (!file) {
      setJoinError('Select your Vakalatnama file (PDF, JPG, or PNG, max 15 MB).');
      return;
    }
    setJoining(true);
    setJoinError(null);
    try {
      const joined = await casesService.joinWithFile(
        code.trim().toUpperCase(),
        file,
        Math.max(1, Number(pages) || 1),
      );
      showToast('Appearance recorded for respondent.', 'success');
      navigate(`/lawyer/cases/${joined.id}`, { replace: true });
    } catch (err) {
      setJoinError(err instanceof ApiError ? err.message : 'Unable to join case.');
    } finally {
      setJoining(false);
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <PageHeader
        eyebrow="Respondent Appearance"
        title="Join a Case with Code"
        subtitle="Enter the CE-XXXXX code from the court notice and upload your Vakalatnama."
        backTo="/lawyer"
      />

      <Card>
        <CardHeader title="1. Find Case" subtitle="Look up the case using the notice code" />
        <form onSubmit={handleLookup} className="flex flex-col sm:flex-row gap-3 items-start">
          <div className="flex-1 w-full">
            <Input
              placeholder="e.g. CE-7K4M9"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase());
                setLookupError(null);
              }}
              leftIcon={<KeyRound className="h-4 w-4" />}
            />
          </div>
          <Button type="submit" loading={searching} leftIcon={<Search className="h-4 w-4" />}>
            Find case
          </Button>
        </form>
        {lookupError && <Banner variant="danger" className="mt-4">{lookupError}</Banner>}
      </Card>

      {preview && (
        <Card>
          <CardHeader
            title={preview.case_no || `Case #${preview.id}`}
            subtitle={preview.title}
          />
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm mb-5 pb-5 border-b border-ce-border">
            <div>
              <dt className="text-xs text-ce-muted">Type</dt>
              <dd className="font-medium text-ce-navy">{preview.case_type}</dd>
            </div>
            <div>
              <dt className="text-xs text-ce-muted">Court</dt>
              <dd className="font-medium text-ce-navy">{preview.court}</dd>
            </div>
            <div>
              <dt className="text-xs text-ce-muted">Claimant</dt>
              <dd className="font-medium text-ce-navy">{preview.claimant}</dd>
            </div>
            <div>
              <dt className="text-xs text-ce-muted">Respondent</dt>
              <dd className="font-medium text-ce-navy">{preview.respondent}</dd>
            </div>
            {preview.response_due && (
              <div>
                <dt className="text-xs text-ce-muted">Response Due</dt>
                <dd className="font-semibold text-ce-teal">{preview.response_due}</dd>
              </div>
            )}
          </dl>

          <form onSubmit={handleJoin} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-sm font-semibold text-ce-navy">
                2. Upload Vakalatnama (PDF, JPG, PNG · max 15 MB)
              </label>
              <label className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-ce-border bg-ce-surface-subtle px-4 py-3 cursor-pointer hover:border-ce-teal transition-colors">
                <div className="flex items-center gap-2.5 text-sm">
                  <FileUp className="h-4 w-4 text-ce-teal shrink-0" />
                  <span className={file ? 'font-semibold text-ce-navy' : 'text-ce-muted'}>
                    {file ? `${file.name} (${Math.ceil(file.size / 1024)} KB)` : 'Choose Vakalatnama file...'}
                  </span>
                </div>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => {
                    setFile(e.target.files?.[0] ?? null);
                    setJoinError(null);
                  }}
                  className="sr-only"
                />
              </label>
            </div>

            <Input
              label="Page count"
              type="number"
              min={1}
              value={pages}
              onChange={(e) => setPages(e.target.value)}
            />

            {joinError && <Banner variant="danger">{joinError}</Banner>}

            <div className="flex justify-end">
              <Button type="submit" loading={joining}>
                Appear for Respondent
              </Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
